import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PluginContext } from "@paperclipai/plugin-sdk";
import { handleUpdate } from "../src/worker.js";
import { onConversationActivity, splitMessage, toTelegramHtml, type DirectChatEnv } from "../src/direct-chat.js";
import { DEFAULT_CONFIG } from "../src/constants.js";

let CTO = "";
let AUDITOR = "";
const BOARD_SECRET = { type: "secret_ref", secretId: "22222222-2222-4222-8222-222222222222" };
let run = 0;

function setup(overrides: Record<string, unknown> = {}, options: { linked?: boolean; board?: boolean } = {}) {
  const id = ++run;
  CTO = `cto-${id}`;
  AUDITOR = `auditor-${id}`;
  const chatId = 5000 + id;
  const companyId = `company-${id}`;
  const state = new Map<string, any>();
  if (options.linked !== false) state.set(`chat_${chatId}`, { companyId });
  const sent: Array<{ text: string; chat_id: string }> = [];
  const requests: Array<{ method: string; path: string; body?: any; auth?: string }> = [];
  const conversations: Record<string, { state: string; comments: any[] }> = {
    [`chat-${CTO}`]: { state: "waiting", comments: [] },
    [`chat-${AUDITOR}`]: { state: "waiting", comments: [] },
  };
  let clock = 0;
  const comment = (conversationId: string, body: string, author: Record<string, unknown>) => {
    const entry = { id: `comment-${++clock}`, body, createdAt: new Date(1_000_000 + clock * 1000).toISOString(), ...author };
    conversations[conversationId]!.comments.push(entry);
    return entry;
  };

  // The Paperclip API is on loopback, so the plugin reaches it with global fetch.
  vi.stubGlobal("fetch", async (input: string, init: any = {}) => {
    const url = new URL(input);
    const path = url.pathname.replace("/api", "");
    const body = init.body ? JSON.parse(init.body) : undefined;
    requests.push({ method: init.method, path, body, auth: init.headers?.Authorization });
    const json = (value: unknown) => new Response(JSON.stringify(value));
    const chat = path.match(/^\/companies\/[^/]+\/chats\/(.+)$/);
    if (chat) return json({ id: `chat-${chat[1]}`, conversationUserId: "user-1" });
    const conversationId = path.split("/")[2]!;
    const conversation = conversations[conversationId]!;
    if (!path.endsWith("/comments")) return json({ id: conversationId, conversationState: conversation.state });
    if (init.method === "POST") {
      conversation.state = "active";
      return json(comment(conversationId, body.body, { authorUserId: "user-1" }));
    }
    return json([...conversation.comments].reverse().slice(0, Number(url.searchParams.get("limit"))));
  });

  let telegramId = 100;
  const createComment = vi.fn(async () => ({}));
  const ctx = {
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    metrics: { write: async () => {} },
    state: {
      get: async (key: any) => state.get(key.stateKey) ?? null,
      set: async (key: any, value: unknown) => { state.set(key.stateKey, value); },
    },
    secrets: { resolve: async () => "board-token" },
    agents: { get: async (agentId: string) => ({ id: agentId, name: agentId === AUDITOR ? "System Auditor" : "CTO" }) },
    issues: { createComment },
    http: {
      fetch: async (url: string, init: any) => {
        if (url.endsWith("/sendMessage")) sent.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ ok: true, result: { message_id: ++telegramId } }));
      },
    },
  } as unknown as PluginContext;
  const config = {
    ...DEFAULT_CONFIG,
    directChatAgentId: CTO,
    allowedTelegramUserIds: ["7"],
    paperclipBoardApiTokenRef: options.board === false ? "" : BOARD_SECRET,
    ...overrides,
  } as any;
  let update = 0;
  const receive = (text: string, extra: Record<string, unknown> = {}) =>
    handleUpdate(ctx, "bot", config, {
      update_id: ++update,
      message: { message_id: update, chat: { id: chatId, type: "private" }, from: { id: 7 }, text, ...extra },
    } as any, "http://localhost:3100");
  const env: DirectChatEnv = { token: "bot", baseUrl: "http://localhost:3100", companyId, agentId: CTO, resolveBoardToken: async () => "board-token" };
  const texts = () => sent.map((message) => message.text);
  const posted = () => requests.filter((request) => request.method === "POST" && request.path.endsWith("/comments"));
  return { chatId, companyId, ctx, env, state, sent, texts, requests, posted, conversations, comment, createComment, receive };
}

describe("private chat with an agent", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("posts as the board user and copies the reply once", async () => {
    const t = setup();
    await t.receive("ciao");
    expect(t.posted()).toHaveLength(1);
    expect(t.posted()[0]).toMatchObject({ path: `/issues/chat-${CTO}/comments`, body: { body: "ciao" }, auth: "Bearer board-token" });
    expect(t.posted()[0]!.body.clientRequestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(t.texts()).toEqual([]);
    t.comment(`chat-${CTO}`, "**Ciao** Stefano", { authorAgentId: CTO });
    t.conversations[`chat-${CTO}`]!.state = "waiting";
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.texts()).toEqual(["<b>Ciao</b> Stefano"]);
  });

  it("does not replay messages that were in the chat before", async () => {
    const t = setup();
    t.comment(`chat-${CTO}`, "old reply", { authorAgentId: CTO });
    await t.receive("hi");
    t.comment(`chat-${CTO}`, "new reply", { authorAgentId: CTO });
    t.conversations[`chat-${CTO}`]!.state = "waiting";
    await vi.advanceTimersByTimeAsync(30_000);
    expect(t.texts()).toEqual(["new reply"]);
  });

  it("does not repeat a reply when an event and the poll see it together", async () => {
    const t = setup();
    await t.receive("hi");
    const reply = t.comment(`chat-${CTO}`, "one", { authorAgentId: CTO });
    t.conversations[`chat-${CTO}`]!.state = "waiting";
    await Promise.all([
      onConversationActivity(t.ctx, t.env, { conversationId: `chat-${CTO}`, commentId: reply.id }),
      vi.advanceTimersByTimeAsync(30_000),
    ]);
    expect(t.texts()).toEqual(["one"]);
  });

  it("delivers an agent that writes first, and routes the Telegram reply back to it", async () => {
    const t = setup();
    await t.receive("hi");
    t.comment(`chat-${CTO}`, "ok", { authorAgentId: CTO });
    t.conversations[`chat-${CTO}`]!.state = "waiting";
    await vi.advanceTimersByTimeAsync(30_000);

    t.comment(`chat-${AUDITOR}`, "earlier", { authorAgentId: AUDITOR });
    const alert = t.comment(`chat-${AUDITOR}`, "Task PRI-9 is stuck", { authorAgentId: AUDITOR });
    await onConversationActivity(t.ctx, t.env, { conversationId: `chat-${AUDITOR}`, commentId: alert.id, conversationUserId: "user-1" });
    expect(t.texts()).toEqual(["ok", "<b>System Auditor</b>\nTask PRI-9 is stuck"]);

    const mapping = [...t.state.entries()].filter(([, value]) => value?.entityId === `chat-${AUDITOR}`).at(-1)!;
    const messageId = Number(mapping[0].split("_").at(-1));
    await t.receive("restart it", { reply_to_message: { message_id: messageId, from: { is_bot: true } } });
    expect(t.posted().at(-1)).toMatchObject({ path: `/issues/chat-${AUDITOR}/comments`, body: { body: "restart it" } });
    t.conversations[`chat-${AUDITOR}`]!.state = "waiting";
    await vi.advanceTimersByTimeAsync(30_000);
  });

  it("ignores other users' chats, ordinary tasks, and chats before the first message", async () => {
    const t = setup();
    const note = t.comment(`chat-${CTO}`, "x", { authorAgentId: CTO });
    await onConversationActivity(t.ctx, t.env, { conversationId: `chat-${CTO}`, commentId: note.id, conversationUserId: "user-1" });
    t.state.set(`direct_chat_${t.companyId}`, { chatId: String(t.chatId), userId: "user-1" });
    await onConversationActivity(t.ctx, t.env, { conversationId: `chat-${CTO}`, commentId: note.id, conversationUserId: "user-2" });
    await onConversationActivity(t.ctx, t.env, { conversationId: `chat-${CTO}`, commentId: note.id });
    expect(t.sent).toHaveLength(0);
    expect(t.requests).toHaveLength(0);
  });

  it("skips system notices and says when the agent stops without a reply", async () => {
    const t = setup();
    await t.receive("hi");
    t.comment(`chat-${CTO}`, "Run failed", { authorAgentId: CTO, presentation: { kind: "system_notice" } });
    t.conversations[`chat-${CTO}`]!.state = "waiting";
    await vi.advanceTimersByTimeAsync(30_000);
    expect(t.texts()).toEqual(["The agent stopped without replying. Check the chat in Paperclip."]);
  });

  it("/new reaches Paperclip as a chat reset and is confirmed at once", async () => {
    const t = setup();
    await t.receive("/new", { entities: [{ type: "bot_command", offset: 0, length: 4 }] });
    expect(t.posted()[0]!.body.body).toBe("/new");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(t.texts()).toEqual(["New conversation started."]);
  });

  it("explains missing board access instead of failing silently", async () => {
    const t = setup({}, { board: false });
    await t.receive("hi");
    expect(t.texts()[0]).toContain("Board access is not connected");
  });

  it.each([
    ["off by default", { directChatAgentId: "" }, true, {}, 0],
    ["not in groups", {}, true, { chat: { id: 5, type: "supergroup" } }, 0],
    ["not without an allowed user", { allowedTelegramUserIds: [] }, true, {}, 1],
    ["not in an unlinked chat", {}, false, {}, 1],
  ])("stays idle: %s", async (_name, overrides, linked, extra, replies) => {
    const t = setup(overrides, { linked });
    await t.receive("hi", extra);
    expect(t.requests).toHaveLength(0);
    expect(t.sent).toHaveLength(replies);
  });

  it("keeps replies to an issue notification as comments", async () => {
    const t = setup();
    t.state.set(`msg_${t.chatId}_9`, { entityId: "issue-1", entityType: "issue", companyId: t.companyId });
    await t.receive("done?", { reply_to_message: { message_id: 9, from: { is_bot: true } } });
    expect(t.createComment).toHaveBeenCalledWith("issue-1", "done?", t.companyId);
    expect(t.requests).toHaveLength(0);
  });
});

describe("agent text in Telegram", () => {
  it("escapes HTML and leaves code untouched", () => {
    expect(toTelegramHtml("# A **b**\n`x < **y**`\n```ts\nif (a && b) {}\n```\n[d](https://e.x/?a=1&b=2) <i>"))
      .toBe('<b>A b</b>\n<code>x &lt; **y**</code>\n<pre>if (a &amp;&amp; b) {}</pre>\n<a href="https://e.x/?a=1&amp;b=2">d</a> &lt;i&gt;');
  });

  it("splits long text at a line break without losing any", () => {
    const text = Array.from({ length: 300 }, (_, i) => `line ${i} ${"x".repeat(30)}`).join("\n");
    const chunks = splitMessage(text);
    expect(chunks.every((chunk) => chunk.length <= 4000)).toBe(true);
    expect(chunks.join("\n")).toBe(text);
  });
});

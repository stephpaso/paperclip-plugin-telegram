import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentSessionEvent, PluginContext } from "@paperclipai/plugin-sdk";
import { handleUpdate } from "../src/worker.js";
import { splitMessage, toTelegramHtml } from "../src/direct-chat.js";
import { DEFAULT_CONFIG } from "../src/constants.js";

const AGENT = "e63de700-c162-486a-bf68-51f0be7ba497";
let nextChat = 1000;

function setup(overrides: Record<string, unknown> = {}, linked = true) {
  const chatId = ++nextChat;
  const state = new Map<string, unknown>();
  if (linked) state.set(`chat_${chatId}`, { companyId: "company-a" });
  const sent: Array<{ text: string; parse_mode?: string }> = [];
  const prompts: Array<{ sessionId: string; prompt: string; onEvent: (event: AgentSessionEvent) => void }> = [];
  let sessions = 0;
  const create = vi.fn(async () => ({ sessionId: `session-${++sessions}` }));
  const send = vi.fn(async (sessionId: string, _companyId: string, opts: any) => {
    prompts.push({ sessionId, ...opts });
    return { runId: "run" };
  });
  const close = vi.fn(async () => {});
  const createComment = vi.fn(async () => ({}));
  const ctx = {
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    metrics: { write: async () => {} },
    state: {
      get: async (key: any) => state.get(key.stateKey) ?? null,
      set: async (key: any, value: unknown) => { state.set(key.stateKey, value); },
      delete: async (key: any) => { state.delete(key.stateKey); },
    },
    http: {
      fetch: async (url: string, init: any) => {
        if (url.endsWith("/sendMessage")) sent.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
      },
    },
    issues: { createComment },
    agents: { sessions: { create, sendMessage: send, close } },
  } as unknown as PluginContext;
  const config = {
    ...DEFAULT_CONFIG,
    directChatAgentId: AGENT,
    allowedTelegramUserIds: ["7"],
    ...overrides,
  } as any;
  const receive = (text: string, extra: Record<string, unknown> = {}) =>
    handleUpdate(ctx, "token", config, {
      update_id: 1,
      message: {
        message_id: 1,
        chat: { id: chatId, type: "private" },
        from: { id: 7 },
        text,
        ...(text.startsWith("/") ? { entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]!.length }] } : {}),
        ...extra,
      },
    } as any, "http://localhost:3100");
  const finish = (index: number, message: string | null, eventType = "done") =>
    prompts[index]!.onEvent({ eventType, message } as AgentSessionEvent);
  return { chatId, state, sent, prompts, create, send, close, createComment, receive, finish };
}

describe("private chat with an agent", () => {
  beforeEach(() => vi.useRealTimers());

  it("returns before the run ends, then posts the final text", async () => {
    const t = setup();
    await t.receive("ciao");
    await vi.waitFor(() => expect(t.prompts).toHaveLength(1));
    expect(t.create).toHaveBeenCalledWith(AGENT, "company-a", expect.anything());
    expect(t.prompts[0]!.prompt).toBe("ciao");
    expect(t.sent).toHaveLength(0);
    t.finish(0, "**Ciao** Stefano");
    await vi.waitFor(() => expect(t.sent).toHaveLength(1));
    expect(t.sent[0]).toMatchObject({ text: "<b>Ciao</b> Stefano", parse_mode: "HTML" });
  });

  it("holds messages sent during a run and delivers them together in the same session", async () => {
    const t = setup();
    await t.receive("one");
    await vi.waitFor(() => expect(t.prompts).toHaveLength(1));
    await t.receive("two");
    await t.receive("three");
    expect(t.prompts).toHaveLength(1);
    t.finish(0, "first");
    await vi.waitFor(() => expect(t.prompts).toHaveLength(2));
    expect(t.prompts[1]).toMatchObject({ sessionId: "session-1", prompt: "two\n\nthree" });
    t.finish(1, "second");
    await vi.waitFor(() => expect(t.sent.map((m) => m.text)).toEqual(["first", "second"]));
    expect(t.create).toHaveBeenCalledTimes(1);
  });

  it("opens a new session when the stored one is gone", async () => {
    const t = setup();
    t.state.set(`direct_chat_${t.chatId}`, { sessionId: "old", agentId: AGENT, companyId: "company-a" });
    t.send.mockRejectedValueOnce(new Error("Session not found: old"));
    await t.receive("hi");
    await vi.waitFor(() => expect(t.prompts).toHaveLength(1));
    expect(t.prompts[0]!.sessionId).toBe("session-1");
    t.finish(0, "ok");
    await vi.waitFor(() => expect(t.sent).toHaveLength(1));
  });

  it("opens a new session when another agent is selected", async () => {
    const t = setup();
    t.state.set(`direct_chat_${t.chatId}`, { sessionId: "old", agentId: "other", companyId: "company-a" });
    await t.receive("hi");
    await vi.waitFor(() => expect(t.prompts[0]?.sessionId).toBe("session-1"));
    t.finish(0, "ok");
  });

  it("reports a failed run and a refused wakeup, and accepts the next message", async () => {
    const t = setup();
    t.send.mockRejectedValueOnce(new Error("Agent wakeup was skipped by heartbeat policy"));
    await t.receive("a");
    await vi.waitFor(() => expect(t.sent[0]?.text).toContain("skipped by heartbeat policy"));
    await vi.waitFor(async () => {
      if (t.prompts.length === 0) await t.receive("b");
      expect(t.prompts).toHaveLength(1);
    });
    t.finish(0, "Run failed", "error");
    await vi.waitFor(() => expect(t.sent.at(-1)?.text).toContain("Run failed"));
  });

  it("/new closes the session, and does not interrupt a run", async () => {
    const t = setup();
    await t.receive("hi");
    await vi.waitFor(() => expect(t.prompts).toHaveLength(1));
    await t.receive("/new");
    expect(t.close).not.toHaveBeenCalled();
    t.finish(0, "ok");
    await vi.waitFor(() => expect(t.sent.at(-1)?.text).toBe("ok"));
    await t.receive("/new");
    expect(t.close).toHaveBeenCalledWith("session-1", "company-a");
    await t.receive("again");
    await vi.waitFor(() => expect(t.prompts[1]?.sessionId).toBe("session-2"));
    t.finish(1, "ok");
  });

  it.each([
    ["off by default", { directChatAgentId: "" }, true, {}, 0],
    ["not in groups", {}, true, { chat: { id: 5, type: "supergroup" } }, 0],
    ["not without an allowed user", { allowedTelegramUserIds: [] }, true, {}, 1],
    ["not in an unlinked chat", {}, false, {}, 1],
  ])("stays idle: %s", async (_name, overrides, linked, extra, replies) => {
    const t = setup(overrides, linked);
    await t.receive("hi", extra);
    await new Promise((r) => setTimeout(r, 20));
    expect(t.create).not.toHaveBeenCalled();
    expect(t.sent).toHaveLength(replies);
  });

  it("keeps replies to an issue notification as comments", async () => {
    const t = setup();
    t.state.set(`msg_${t.chatId}_9`, { entityId: "issue-1", entityType: "issue", companyId: "company-a" });
    await t.receive("done?", { reply_to_message: { message_id: 9, from: { is_bot: true } } });
    expect(t.createComment).toHaveBeenCalledWith("issue-1", "done?", "company-a");
    expect(t.create).not.toHaveBeenCalled();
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

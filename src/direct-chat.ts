import type { AgentSessionEvent, PluginContext } from "@paperclipai/plugin-sdk";
import { sendChatAction, sendMessage } from "./telegram-api.js";

// Free-text conversation with one configured agent in a private chat.

const TYPING_REFRESH_MS = 4_500;
// The host stops forwarding run events after 30 minutes and reports an error.
// This only frees the chat if that report never arrives.
const TURN_TIMEOUT_MS = 31 * 60 * 1000;
const MESSAGE_LIMIT = 4000;

type StoredSession = { sessionId: string; agentId: string; companyId: string };
type Turn = { queued: string[] };

export type DirectChatTarget = {
  token: string;
  chatId: string;
  agentId: string;
  companyId: string;
};

/** Chats with a run in progress. A second wake would replace the first prompt, so later messages wait. */
const turns = new Map<string, Turn>();

const sessionKey = (chatId: string) =>
  ({ scopeKind: "instance", stateKey: `direct_chat_${chatId}` }) as const;

async function openSession(ctx: PluginContext, target: DirectChatTarget, fresh: boolean): Promise<string> {
  const { chatId, agentId, companyId } = target;
  if (!fresh) {
    const stored = (await ctx.state.get(sessionKey(chatId))) as StoredSession | null;
    if (stored?.sessionId && stored.agentId === agentId && stored.companyId === companyId) return stored.sessionId;
  }
  const { sessionId } = await ctx.agents.sessions.create(agentId, companyId, { reason: "telegram_private_chat" });
  await ctx.state.set(sessionKey(chatId), { sessionId, agentId, companyId } satisfies StoredSession);
  return sessionId;
}

/** Runs one agent turn and resolves with the text to show in Telegram. */
async function runTurn(ctx: PluginContext, target: DirectChatTarget, prompt: string): Promise<string> {
  let finish!: (reply: string) => void;
  const reply = new Promise<string>((resolve) => { finish = resolve; });
  const onEvent = (event: AgentSessionEvent) => {
    if (event.eventType === "done") {
      finish(event.message?.trim() || "The agent finished without a text reply. Check the run in Paperclip.");
    } else if (event.eventType === "error") {
      finish(`The agent could not complete the reply: ${event.message ?? "unknown error"}`);
    }
  };
  const send = async (fresh: boolean) => {
    const sessionId = await openSession(ctx, target, fresh);
    await ctx.agents.sessions.sendMessage(sessionId, target.companyId, {
      prompt,
      reason: "telegram_private_chat",
      onEvent,
    });
  };

  try {
    await send(false);
  } catch (err) {
    // The stored session can be gone after a reset or a reinstall.
    if (!String(err).includes("Session not found")) throw err;
    await send(true);
  }

  const timer = setTimeout(() => finish("The agent did not report a result in time. Check the run in Paperclip."), TURN_TIMEOUT_MS);
  try {
    return await reply;
  } finally {
    clearTimeout(timer);
  }
}

async function drain(ctx: PluginContext, target: DirectChatTarget, turn: Turn): Promise<void> {
  const typing = setInterval(() => void sendChatAction(ctx, target.token, target.chatId), TYPING_REFRESH_MS);
  try {
    while (turn.queued.length > 0) {
      const prompt = turn.queued.splice(0).join("\n\n");
      await sendChatAction(ctx, target.token, target.chatId);
      let reply: string;
      try {
        reply = await runTurn(ctx, target, prompt);
      } catch (err) {
        ctx.logger.error("Private chat message was not delivered", { agentId: target.agentId, error: String(err) });
        reply = `Could not reach the agent: ${err instanceof Error ? err.message : String(err)}`;
      }
      await sendReply(ctx, target, reply);
    }
  } finally {
    clearInterval(typing);
    turns.delete(target.chatId);
  }
}

/** Accepts a message and returns at once: a run can take minutes and must not hold up polling. */
export function sendToDirectAgent(ctx: PluginContext, target: DirectChatTarget, text: string): void {
  const running = turns.get(target.chatId);
  if (running) {
    running.queued.push(text);
    return;
  }
  const turn: Turn = { queued: [text] };
  turns.set(target.chatId, turn);
  void drain(ctx, target, turn).catch((err) =>
    ctx.logger.error("Private chat turn failed", { error: String(err) }),
  );
}

/** Forgets the conversation, so the next message starts a new one. */
export async function resetDirectChat(ctx: PluginContext, token: string, chatId: string): Promise<void> {
  if (turns.has(chatId)) {
    await sendMessage(ctx, token, chatId, "The agent is still replying. Try /new again when it has finished.");
    return;
  }
  const stored = (await ctx.state.get(sessionKey(chatId))) as StoredSession | null;
  if (stored?.sessionId) {
    await ctx.state.delete(sessionKey(chatId));
    await ctx.agents.sessions.close(stored.sessionId, stored.companyId).catch((err: unknown) =>
      ctx.logger.warn("Could not close the private chat session", { error: String(err) }),
    );
  }
  await sendMessage(ctx, token, chatId, "New conversation started.");
}

async function sendReply(ctx: PluginContext, target: DirectChatTarget, text: string): Promise<void> {
  for (const chunk of splitMessage(text)) {
    const sent = await sendMessage(ctx, target.token, target.chatId, toTelegramHtml(chunk), { parseMode: "HTML" });
    if (sent === null) await sendMessage(ctx, target.token, target.chatId, chunk);
  }
}

export function splitMessage(text: string): string[] {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > MESSAGE_LIMIT) {
    const newline = rest.lastIndexOf("\n", MESSAGE_LIMIT);
    const at = newline > 0 ? newline : MESSAGE_LIMIT;
    chunks.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\n/, "");
  }
  if (rest.trim()) chunks.push(rest);
  return chunks;
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Code is taken out first so that its contents are never read as formatting. */
export function toTelegramHtml(markdown: string): string {
  return markdown
    .split(/(```[\s\S]*?```|`[^`\n]+`)/)
    .map((part, index) => {
      if (index % 2 === 1) {
        return part.startsWith("```")
          ? `<pre>${escapeHtml(part.slice(3, -3).replace(/^[\w+-]*\n/, "").trimEnd())}</pre>`
          : `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return escapeHtml(part)
        .replace(/^#{1,6}\s+(.+)$/gm, (_, title: string) => `<b>${title.replace(/\*\*/g, "")}</b>`)
        .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
        .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)"]+)\)/g, '<a href="$2">$1</a>');
    })
    .join("");
}

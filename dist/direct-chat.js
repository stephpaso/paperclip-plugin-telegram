import { createHash } from "node:crypto";
import { buildPaperclipAuthHeaders, fetchPaperclipApi } from "./paperclip-api.js";
import { sendChatAction, sendMessage } from "./telegram-api.js";
// Bridges a private Telegram chat with Paperclip's own agent chats.
//
// A Paperclip chat is a task-backed conversation between one user and one
// agent. Messages are posted through the REST API with the board token, so they
// wake the agent exactly as they do from the web app. Agents reply there, and
// can also write first (send_chat_message); both are copied to Telegram.
const WAIT_INTERVAL_MS = 4_000;
const WAIT_LIMIT_MS = 30 * 60 * 1000;
/** A chat becomes "active" with the user's comment; before this delay "waiting" may still be the old state. */
const WAIT_SETTLE_MS = 12_000;
const COMMENT_PAGE = 50;
const MESSAGE_LIMIT = 4000;
const linkKey = (companyId) => ({ scopeKind: "instance", stateKey: `direct_chat_${companyId}` });
const cursorKey = (conversationId) => ({ scopeKind: "instance", stateKey: `direct_chat_cursor_${conversationId}` });
const waiting = new Set();
const syncs = new Map();
const lastDelivery = new Map();
async function api(ctx, env, path, body) {
    const boardToken = await env.resolveBoardToken();
    if (!boardToken)
        throw new Error("Board access is not connected. Use Connect board access in the plugin settings.");
    const response = await fetchPaperclipApi(ctx, `${env.baseUrl.replace(/\/+$/, "")}/api${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json", ...buildPaperclipAuthHeaders(boardToken) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return (await response.json());
}
const latestComments = (ctx, env, conversationId, limit) => api(ctx, env, `/issues/${conversationId}/comments?order=desc&limit=${limit}`);
const cursorAt = (comments) => {
    const at = comments[0]?.createdAt ?? new Date(0).toISOString();
    return { at, ids: comments.filter((comment) => comment.createdAt === at).map((comment) => comment.id) };
};
/** Same Telegram message, same id: a redelivered update cannot post twice. */
function requestId(chatId, messageId) {
    const hex = createHash("sha256").update(`telegram:${chatId}:${messageId}`).digest("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
/** Paperclip starts a new session in the same chat when a message is exactly this. */
export const RESET_MESSAGE = "/new";
/** Posts the message in the agent's Paperclip chat and starts watching for the answer. */
export async function sendDirectMessage(ctx, env, message) {
    const { chatId, messageId, text } = message;
    try {
        let conversationId = message.conversationId;
        if (!conversationId) {
            const conversation = await api(ctx, env, `/companies/${env.companyId}/chats/${env.agentId}`, {});
            conversationId = conversation.id;
            const link = { chatId, userId: conversation.conversationUserId ?? null };
            await ctx.state.set(linkKey(env.companyId), link);
        }
        if (!(await ctx.state.get(cursorKey(conversationId)))) {
            // First use of this chat: leave its earlier messages out of Telegram.
            await ctx.state.set(cursorKey(conversationId), cursorAt(await latestComments(ctx, env, conversationId, COMMENT_PAGE)));
        }
        await api(ctx, env, `/issues/${conversationId}/comments`, { body: text, clientRequestId: requestId(chatId, messageId) });
        if (text === RESET_MESSAGE) {
            await sendMessage(ctx, env.token, chatId, "New conversation started.");
            return;
        }
        void waitForReply(ctx, env, chatId, conversationId).catch((err) => ctx.logger.error("Private chat watch failed", { conversationId, error: String(err) }));
    }
    catch (err) {
        ctx.logger.error("Private chat message was not delivered", { error: String(err) });
        await sendMessage(ctx, env.token, chatId, `Message not delivered. ${err instanceof Error ? err.message : String(err)}`);
    }
}
/** Runner replies raise no plugin event, so an open exchange has to be polled. */
async function waitForReply(ctx, env, chatId, conversationId) {
    if (waiting.has(conversationId))
        return;
    waiting.add(conversationId);
    const started = Date.now();
    try {
        while (Date.now() - started < WAIT_LIMIT_MS) {
            await sendChatAction(ctx, env.token, chatId);
            await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL_MS));
            try {
                // State first: a reply saved after this read is picked up by the next round.
                const { conversationState } = await api(ctx, env, `/issues/${conversationId}`);
                await syncConversation(ctx, env, chatId, conversationId);
                if (conversationState !== "active" && Date.now() - started >= WAIT_SETTLE_MS) {
                    if ((lastDelivery.get(conversationId) ?? 0) < started)
                        await sendMessage(ctx, env.token, chatId, "The agent stopped without replying. Check the chat in Paperclip.");
                    return;
                }
            }
            catch (err) {
                ctx.logger.warn("Could not read the private chat; retrying", { conversationId, error: String(err) });
            }
        }
        await sendMessage(ctx, env.token, chatId, "The agent is still working. Its reply will be in the Paperclip chat.");
    }
    finally {
        waiting.delete(conversationId);
    }
}
/**
 * Copies agent messages that Telegram has not received yet.
 * One pass at a time per conversation, so an event and the poll cannot both send.
 */
function syncConversation(ctx, env, chatId, conversationId, first) {
    const run = (syncs.get(conversationId) ?? Promise.resolve())
        .catch(() => { })
        .then(() => forwardNew(ctx, env, chatId, conversationId, first));
    syncs.set(conversationId, run);
    void run.catch(() => { }).then(() => {
        if (syncs.get(conversationId) === run)
            syncs.delete(conversationId);
    });
    return run;
}
async function forwardNew(ctx, env, chatId, conversationId, first) {
    const comments = await latestComments(ctx, env, conversationId, COMMENT_PAGE);
    const cursor = (await ctx.state.get(cursorKey(conversationId)));
    const fresh = cursor
        ? comments.filter((comment) => comment.createdAt > cursor.at || (comment.createdAt === cursor.at && !cursor.ids.includes(comment.id)))
        : comments.filter((comment) => comment.id === first);
    for (const comment of fresh.reverse()) {
        if (!comment.authorAgentId || comment.deletedAt || comment.presentation?.kind === "system_notice" || !comment.body.trim())
            continue;
        await deliver(ctx, env, chatId, conversationId, comment);
        lastDelivery.set(conversationId, Date.now());
    }
    if (comments.length > 0 && (fresh.length > 0 || !cursor))
        await ctx.state.set(cursorKey(conversationId), cursorAt(comments));
}
async function deliver(ctx, env, chatId, conversationId, comment) {
    let label = "";
    if (comment.authorAgentId !== env.agentId) {
        const agent = await ctx.agents.get(comment.authorAgentId, env.companyId).catch(() => null);
        label = agent?.name ?? "Agent";
    }
    for (const [index, chunk] of splitMessage(comment.body).entries()) {
        const heading = label && index === 0 ? label : "";
        const messageId = (await sendMessage(ctx, env.token, chatId, `${heading ? `<b>${escapeHtml(heading)}</b>\n` : ""}${toTelegramHtml(chunk)}`, { parseMode: "HTML" })) ??
            (await sendMessage(ctx, env.token, chatId, `${heading ? `${heading}\n` : ""}${chunk}`));
        if (messageId) {
            // Lets a Telegram reply reach the agent that wrote this message.
            await ctx.state.set({ scopeKind: "instance", stateKey: `msg_${chatId}_${messageId}` }, { entityId: conversationId, entityType: "agent_chat", companyId: env.companyId });
        }
    }
}
/**
 * Handles a new comment or a finished run. Agents that write first are only
 * recognised here. Returns without a request for tasks that are not chats.
 */
export async function onConversationActivity(ctx, env, event) {
    const known = await ctx.state.get(cursorKey(event.conversationId));
    if (!known && !event.conversationUserId)
        return;
    const link = (await ctx.state.get(linkKey(env.companyId)));
    if (!link || (event.conversationUserId && event.conversationUserId !== link.userId))
        return;
    await syncConversation(ctx, env, link.chatId, event.conversationId, event.commentId);
}
export function splitMessage(text) {
    const chunks = [];
    let rest = text;
    while (rest.length > MESSAGE_LIMIT) {
        const newline = rest.lastIndexOf("\n", MESSAGE_LIMIT);
        const at = newline > 0 ? newline : MESSAGE_LIMIT;
        chunks.push(rest.slice(0, at));
        rest = rest.slice(at).replace(/^\n/, "");
    }
    if (rest.trim())
        chunks.push(rest);
    return chunks;
}
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Code is taken out first so that its contents are never read as formatting. */
export function toTelegramHtml(markdown) {
    return markdown
        .split(/(```[\s\S]*?```|`[^`\n]+`)/)
        .map((part, index) => {
        if (index % 2 === 1) {
            return part.startsWith("```")
                ? `<pre>${escapeHtml(part.slice(3, -3).replace(/^[\w+-]*\n/, "").trimEnd())}</pre>`
                : `<code>${escapeHtml(part.slice(1, -1))}</code>`;
        }
        return escapeHtml(part)
            .replace(/^#{1,6}\s+(.+)$/gm, (_, title) => `<b>${title.replace(/\*\*/g, "")}</b>`)
            .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
            .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)"]+)\)/g, '<a href="$2">$1</a>');
    })
        .join("");
}
//# sourceMappingURL=direct-chat.js.map
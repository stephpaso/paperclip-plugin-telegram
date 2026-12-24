import type { PluginContext } from "@paperclipai/plugin-sdk";
export type DirectChatEnv = {
    token: string;
    baseUrl: string;
    companyId: string;
    /** The agent that answers messages that are not a reply to another agent. */
    agentId: string;
    resolveBoardToken: () => Promise<string | undefined>;
};
/** Paperclip starts a new session in the same chat when a message is exactly this. */
export declare const RESET_MESSAGE = "/new";
/** Posts the message in the agent's Paperclip chat and starts watching for the answer. */
export declare function sendDirectMessage(ctx: PluginContext, env: DirectChatEnv, message: {
    chatId: string;
    messageId: number;
    text: string;
    conversationId?: string;
}): Promise<void>;
/**
 * Handles a new comment or a finished run. Agents that write first are only
 * recognised here. Returns without a request for tasks that are not chats.
 */
export declare function onConversationActivity(ctx: PluginContext, env: DirectChatEnv, event: {
    conversationId: string;
    commentId?: string;
    conversationUserId?: string;
}): Promise<void>;
export declare function splitMessage(text: string): string[];
/** Code is taken out first so that its contents are never read as formatting. */
export declare function toTelegramHtml(markdown: string): string;

import type { PluginContext } from "@paperclipai/plugin-sdk";
export type DirectChatTarget = {
    token: string;
    chatId: string;
    agentId: string;
    companyId: string;
};
/** Accepts a message and returns at once: a run can take minutes and must not hold up polling. */
export declare function sendToDirectAgent(ctx: PluginContext, target: DirectChatTarget, text: string): void;
/** Forgets the conversation, so the next message starts a new one. */
export declare function resetDirectChat(ctx: PluginContext, token: string, chatId: string): Promise<void>;
export declare function splitMessage(text: string): string[];
/** Code is taken out first so that its contents are never read as formatting. */
export declare function toTelegramHtml(markdown: string): string;

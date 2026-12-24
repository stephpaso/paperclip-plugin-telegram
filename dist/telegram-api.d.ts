import type { PluginContext } from "@paperclipai/plugin-sdk";
type InlineButton = {
    text: string;
    callback_data?: string;
    url?: string;
};
type InlineKeyboard = InlineButton[][];
export type SendMessageOptions = {
    parseMode?: "MarkdownV2" | "HTML";
    replyToMessageId?: number;
    messageThreadId?: number;
    inlineKeyboard?: InlineKeyboard;
    disableNotification?: boolean;
};
export declare function sendMessage(ctx: PluginContext, token: string, chatId: string, text: string, options?: SendMessageOptions): Promise<number | null>;
export declare function editMessage(ctx: PluginContext, token: string, chatId: string, messageId: number, text: string, options?: {
    parseMode?: "MarkdownV2" | "HTML";
    inlineKeyboard?: InlineKeyboard;
}): Promise<boolean>;
export declare function answerCallbackQuery(ctx: PluginContext, token: string, callbackQueryId: string, text: string): Promise<void>;
export declare function setMyCommands(ctx: PluginContext, token: string, commands: Array<{
    command: string;
    description: string;
}>): Promise<boolean>;
export declare function sendChatAction(ctx: PluginContext, token: string, chatId: string, action?: "typing"): Promise<void>;
export declare function isForum(ctx: PluginContext, token: string, chatId: string): Promise<boolean>;
/** General topic thread ID for forum groups. */
export declare const GENERAL_TOPIC_THREAD_ID = 1;
export declare function escapeMarkdownV2(text: string): string;
export declare function truncateAtWord(text: string, maxLen: number): string;
export {};

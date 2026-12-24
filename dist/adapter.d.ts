import type { PluginContext } from "@paperclipai/plugin-sdk";
export type MessageRef = {
    chatId: string;
    threadId: string;
    messageId: string;
};
export type ActionButton = {
    label: string;
    callbackData: string;
};
export type SendOpts = {
    replyTo?: string;
    silent?: boolean;
};
export interface PlatformAdapter {
    platformId: string;
    sendText(chatId: string, threadId: string | undefined, text: string, opts?: SendOpts): Promise<MessageRef>;
    sendButtons(chatId: string, threadId: string | undefined, text: string, buttons: ActionButton[]): Promise<MessageRef>;
    editMessage(ref: MessageRef, text: string, buttons?: ActionButton[]): Promise<void>;
    formatAgentLabel(agentName: string): string;
    formatMention(userId: string): string;
    formatCodeBlock(code: string, lang?: string): string;
}
export declare class TelegramAdapter implements PlatformAdapter {
    private ctx;
    private botToken;
    platformId: "telegram";
    constructor(ctx: PluginContext, botToken: string);
    sendText(chatId: string, threadId: string | undefined, text: string, opts?: SendOpts): Promise<MessageRef>;
    sendButtons(chatId: string, threadId: string | undefined, text: string, buttons: ActionButton[]): Promise<MessageRef>;
    editMessage(ref: MessageRef, text: string, buttons?: ActionButton[]): Promise<void>;
    formatAgentLabel(agentName: string): string;
    formatMention(userId: string): string;
    formatCodeBlock(code: string, lang?: string): string;
}

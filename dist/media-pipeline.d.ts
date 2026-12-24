import type { PluginContext } from "@paperclipai/plugin-sdk";
type MediaConfig = {
    briefAgentId: string;
    briefAgentChatIds: string[];
    transcriptionApiKeyRef: string;
    publicUrl?: string;
};
type TelegramMediaMessage = {
    message_id: number;
    chat: {
        id: number;
    };
    message_thread_id?: number;
    from?: {
        id: number;
        username?: string;
        first_name?: string;
    };
    voice?: {
        file_id: string;
        duration: number;
        mime_type?: string;
    };
    audio?: {
        file_id: string;
        duration: number;
        title?: string;
        mime_type?: string;
    };
    video_note?: {
        file_id: string;
        duration: number;
    };
    document?: {
        file_id: string;
        file_name?: string;
        mime_type?: string;
    };
    photo?: Array<{
        file_id: string;
        width: number;
        height: number;
    }>;
    caption?: string;
};
export declare function handleMediaMessage(ctx: PluginContext, token: string, msg: TelegramMediaMessage, config: MediaConfig, companyId: string): Promise<boolean>;
export {};

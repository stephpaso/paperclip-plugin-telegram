import { type PluginContext } from "@paperclipai/plugin-sdk";
type TelegramConfig = {
    telegramBotTokenRef: string;
    defaultChatId: string;
    approvalsChatId: string;
    approvalsTopicId: string;
    errorsChatId: string;
    errorsTopicId: string;
    digestChatId: string;
    digestTopicId: string;
    paperclipBaseUrl: string;
    paperclipBoardApiTokenRef: string;
    paperclipPublicUrl: string;
    notifyOnIssueCreated: boolean;
    notifyOnIssueDone: boolean;
    notifyOnIssueAssigned: boolean;
    onlyNotifyIfAssignedTo: string;
    notifyOnApprovalCreated: boolean;
    onlyNotifyBoardApprovals: boolean;
    notifyOnAgentError: boolean;
    notifyOnAgentRunStarted: boolean;
    notifyOnAgentRunFinished: boolean;
    enableCommands: boolean;
    enableInbound: boolean;
    allowedTelegramUserIds: string[];
    allowedTelegramChatIds: string[];
    digestMode: "off" | "daily" | "bidaily" | "tridaily";
    dailyDigestTime: string;
    bidailySecondTime: string;
    tridailyTimes: string;
    topicRouting: boolean;
    maxAgentsPerThread: number;
    escalationChatId: string;
    escalationTimeoutMs: number;
    escalationDefaultAction: "defer" | "auto_reply" | "close";
    escalationHoldMessage: string;
    directChatAgentId: string;
    briefAgentId: string;
    briefAgentChatIds: string[];
    transcriptionApiKeyRef: string;
    maxSuggestionsPerHourPerCompany: number;
    watchDeduplicationWindowMs: number;
};
type TelegramUpdate = {
    update_id: number;
    message?: {
        message_id: number;
        from?: {
            id: number;
            username?: string;
            first_name?: string;
        };
        chat: {
            id: number;
            type: string;
            title?: string;
        };
        text?: string;
        message_thread_id?: number;
        reply_to_message?: {
            message_id: number;
            text?: string;
            from?: {
                is_bot?: boolean;
            };
        };
        entities?: Array<{
            type: string;
            offset: number;
            length: number;
        }>;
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
    callback_query?: {
        id: string;
        from: {
            id: number;
            username?: string;
            first_name?: string;
        };
        message?: {
            message_id: number;
            chat: {
                id: number;
            };
            text?: string;
        };
        data?: string;
    };
};
export declare const plugin: import("@paperclipai/plugin-sdk").PaperclipPlugin;
export declare function handleUpdate(ctx: PluginContext, token: string, config: TelegramConfig, update: TelegramUpdate, baseUrl: string, publicUrl?: string, boardApiToken?: string, connectCompanyIds?: readonly string[]): Promise<void>;
export {};

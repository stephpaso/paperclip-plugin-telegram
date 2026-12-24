export type TelegramAllowlistConfig = {
    allowedTelegramUserIds?: unknown;
    allowedTelegramChatIds?: unknown;
};
export type TelegramAllowlistUpdate = {
    update_id: number;
    message?: {
        from?: {
            id: number;
        };
        chat: {
            id: number;
        };
    };
    callback_query?: {
        from: {
            id: number;
        };
        message?: {
            chat: {
                id: number;
            };
        };
    };
};
export declare function validateTelegramAllowlists(config: TelegramAllowlistConfig): string[];
export declare function isTelegramUpdateAllowed(config: TelegramAllowlistConfig, update: TelegramAllowlistUpdate): boolean;

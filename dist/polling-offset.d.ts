import type { PluginContext } from "@paperclipai/plugin-sdk";
export declare const TELEGRAM_LAST_UPDATE_ID_STATE_KEY = "telegram-last-update-id";
export declare function getPersistedTelegramUpdateOffset(ctx: PluginContext): Promise<number>;
export declare function persistTelegramUpdateOffset(ctx: PluginContext, updateId: number): Promise<void>;
type PollingLogger = Pick<PluginContext["logger"], "error">;
export declare function handleTelegramUpdateThenPersistOffset(options: {
    updateId: number;
    lastUpdateId: number;
    handleUpdate: () => Promise<void>;
    persistOffset: (updateId: number) => Promise<void>;
    logger: PollingLogger;
}): Promise<number>;
export declare function processTelegramUpdateBatch<TUpdate extends {
    update_id: number;
}>(options: {
    updates: TUpdate[];
    lastUpdateId: number;
    handleUpdate: (update: TUpdate) => Promise<void>;
    persistOffset: (updateId: number) => Promise<void>;
    logger: PollingLogger;
}): Promise<number>;
export {};

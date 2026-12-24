import type { PluginContext, PluginHealthDiagnostics } from "@paperclipai/plugin-sdk";
export type TelegramRuntimeHealth = PluginHealthDiagnostics & {
    message?: string;
    details?: Record<string, unknown>;
};
/**
 * Resolve the Telegram bot token secret for a company-scoped configuration
 * delivery.
 *
 * Called from `onConfigChanged`, never from `setup()` — an unscoped
 * `ctx.secrets.resolve()` throws "company context is required" on governed
 * hosts (paperclipai/paperclip#9557), so this must always run with the
 * companyId the delivery was attributed to.
 */
export declare function resolveTelegramBotToken(ctx: PluginContext, tokenRef: unknown, setHealth: (health: TelegramRuntimeHealth) => void, companyId?: string): Promise<string | undefined>;

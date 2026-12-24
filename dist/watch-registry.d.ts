import type { PluginContext } from "@paperclipai/plugin-sdk";
export declare function handleRegisterWatch(ctx: PluginContext, params: Record<string, unknown>, companyId: string): Promise<{
    content?: string;
    error?: string;
}>;
export declare function checkWatches(ctx: PluginContext, token: string, config: {
    maxSuggestionsPerHourPerCompany: number;
    watchDeduplicationWindowMs: number;
}, companyId?: string): Promise<void>;

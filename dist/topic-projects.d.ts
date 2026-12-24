import type { PluginContext } from "@paperclipai/plugin-sdk";
export declare function resolveMappedProjectIdForTopic(ctx: PluginContext, chatId: string, companyId: string, messageThreadId?: number): Promise<string | undefined>;

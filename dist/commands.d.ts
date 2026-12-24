import type { PluginContext, PluginEvent } from "@paperclipai/plugin-sdk";
type BotCommand = {
    command: string;
    description: string;
};
export declare const BOT_COMMANDS: BotCommand[];
type HelpEntry = {
    usage: string;
    description: string;
};
type HelpGroup = {
    title: string;
    entries: HelpEntry[];
};
export declare const HELP_GROUPS: HelpGroup[];
export declare function handleCommand(ctx: PluginContext, token: string, chatId: string, command: string, args: string, messageThreadId?: number, baseUrl?: string, publicUrl?: string, companyId?: string, boardApiToken?: string, maxAgentsPerThread?: number, connectCompanyIds?: readonly string[]): Promise<void>;
export declare function handleConnectTopic(ctx: PluginContext, token: string, chatId: string, args: string, messageThreadId?: number): Promise<void>;
export declare function getTopicForProject(ctx: PluginContext, chatId: string, projectName?: string): Promise<number | undefined>;
export declare function resolveNotificationThreadId(ctx: PluginContext, chatId: string, event: PluginEvent, topicRouting: boolean): Promise<number | undefined>;
export {};

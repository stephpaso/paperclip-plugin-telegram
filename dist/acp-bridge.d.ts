import type { PluginContext } from "@paperclipai/plugin-sdk";
export type ChatSession = {
    sessionId: string;
    agentId: string;
    agentName: string;
    agentDisplayName: string;
    transport: "native" | "acp";
    spawnedAt: string;
    status: "active" | "closed";
    lastActivityAt: string;
};
type AcpOutputEvent = {
    sessionId: string;
    chatId: string;
    threadId: number;
    text: string;
    done?: boolean;
};
/**
 * `resolveToken` is called per-delivery rather than a token captured once:
 * setup() runs before any configuration is available (see worker.ts's
 * deliveries-only bootstrap), so the token this listener needs can only be
 * read from the runtime that `onConfigChanged` builds later, and can change
 * whenever the plugin's bot token is rotated.
 */
export declare function setupAcpOutputListener(ctx: PluginContext, resolveToken: () => string | null): void;
export declare function handleAcpCommand(ctx: PluginContext, token: string, chatId: string, args: string, messageThreadId?: number, companyId?: string, maxAgentsPerThread?: number): Promise<void>;
export declare function wakeAgentWithIssue(ctx: PluginContext, agentId: string, companyId: string, promptText: string, reason: string, projectId?: string): Promise<string | null>;
export declare function routeMessageToAgent(ctx: PluginContext, token: string, chatId: string, threadId: number, text: string, replyToMessageId?: number, companyId?: string): Promise<boolean>;
export declare function handleAcpOutput(ctx: PluginContext, token: string, event: AcpOutputEvent, companyId?: string): Promise<void>;
export declare function handleHandoffToolCall(ctx: PluginContext, token: string, params: Record<string, unknown>, companyId: string, sourceAgentId: string): Promise<{
    content?: string;
    error?: string;
}>;
export declare function handleHandoffApproval(ctx: PluginContext, token: string, handoffId: string, actor: string, callbackQueryId: string, chatId: string | null, messageId: number | undefined): Promise<void>;
export declare function handleHandoffRejection(ctx: PluginContext, token: string, handoffId: string, actor: string, callbackQueryId: string, chatId: string | null, messageId: number | undefined): Promise<void>;
export declare function handleDiscussToolCall(ctx: PluginContext, token: string, params: Record<string, unknown>, companyId: string, sourceAgentId: string): Promise<{
    content?: string;
    error?: string;
}>;
export declare function getSessions(ctx: PluginContext, chatId: string, threadId: number): Promise<ChatSession[]>;
export {};

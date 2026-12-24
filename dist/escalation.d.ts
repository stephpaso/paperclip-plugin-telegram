import type { PluginContext } from "@paperclipai/plugin-sdk";
export type EscalationReason = "low_confidence" | "explicit_request" | "policy_violation" | "unknown_intent";
export type EscalationEvent = {
    escalationId: string;
    agentId: string;
    companyId: string;
    reason: EscalationReason;
    context: {
        conversationHistory: Array<{
            role: string;
            text: string;
        }>;
        agentReasoning: string;
        suggestedActions: string[];
        suggestedReply?: string;
        confidenceScore?: number;
    };
    timeout: {
        durationMs: number;
        defaultAction: "defer" | "auto_reply" | "close";
    };
    originChatId?: string;
    originThreadId?: string;
    originMessageId?: string;
    transport?: "native" | "acp";
    sessionId?: string;
};
export type EscalationResponse = {
    escalationId: string;
    responderId: string;
    responseText: string;
    action: "reply_to_customer" | "override_suggested" | "dismiss";
};
export declare class EscalationManager {
    create(ctx: PluginContext, token: string, event: EscalationEvent, escalationChatId: string): Promise<void>;
    handleCallback(ctx: PluginContext, token: string, action: string, escalationId: string, actor: string, callbackQueryId: string, chatId: string | null, messageId: number | undefined): Promise<void>;
    respond(ctx: PluginContext, token: string, escalationId: string, response: EscalationResponse): Promise<void>;
    private resolve;
    checkTimeouts(ctx: PluginContext, token: string, companyId?: string): Promise<void>;
    private removePending;
}

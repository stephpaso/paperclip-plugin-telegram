import type { PluginContext } from "@paperclipai/plugin-sdk";
export type WorkflowStepBase = {
    id: string;
    name?: string;
};
export type FetchIssueStep = WorkflowStepBase & {
    type: "fetch_issue";
    issueId: string;
};
export type InvokeAgentStep = WorkflowStepBase & {
    type: "invoke_agent";
    agentId: string;
    prompt: string;
};
export type HttpRequestStep = WorkflowStepBase & {
    type: "http_request";
    url: string;
    method: "GET" | "POST" | "PUT" | "DELETE";
    headers?: Record<string, string>;
    body?: string;
};
export type SendMessageStep = WorkflowStepBase & {
    type: "send_message";
    text: string;
};
export type CreateIssueStep = WorkflowStepBase & {
    type: "create_issue";
    title: string;
    description?: string;
    projectId?: string;
    assigneeAgentId?: string;
};
export type WaitApprovalStep = WorkflowStepBase & {
    type: "wait_approval";
    prompt: string;
    timeoutMs?: number;
};
export type SetStateStep = WorkflowStepBase & {
    type: "set_state";
    key: string;
    value: string;
};
export type WorkflowStep = FetchIssueStep | InvokeAgentStep | HttpRequestStep | SendMessageStep | CreateIssueStep | WaitApprovalStep | SetStateStep;
export type CustomCommand = {
    name: string;
    description: string;
    steps: WorkflowStep[];
    createdBy: string;
    createdAt: string;
};
export declare function handleCommandsCommand(ctx: PluginContext, token: string, chatId: string, args: string, messageThreadId?: number, companyId?: string): Promise<void>;
export declare function tryCustomCommand(ctx: PluginContext, token: string, chatId: string, command: string, argsStr: string, messageThreadId?: number, companyId?: string): Promise<boolean>;
/** True for the two callbacks a wait_approval step's buttons send back. */
export declare function isWorkflowApprovalCallback(data: string): boolean;
/**
 * Resume or abandon a workflow parked at an approval gate.
 *
 * The parked state is deleted before the remaining steps run. That ordering is
 * the point: it makes a second press of the same button a no-op instead of
 * running the tail of the workflow twice. Telegram leaves the buttons on screen
 * and re-delivers callbacks it considers unacknowledged, so a double press is
 * the expected case, not the unlucky one.
 */
export declare function resolveWorkflowApprovalCallback(ctx: PluginContext, token: string, data: string, callbackQueryId: string, actor: string, messageId?: number): Promise<void>;

import type { PluginEvent } from "@paperclipai/plugin-sdk";
import type { SendMessageOptions } from "./telegram-api.js";
type FormattedMessage = {
    text: string;
    options: SendMessageOptions;
};
export type IssueLinksOpts = {
    baseUrl?: string;
    issuePrefix?: string;
};
export declare function formatIssueCreated(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatIssueAssigned(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatIssueDone(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatApprovalCreated(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatAgentError(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatAgentRunStarted(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export declare function formatAgentRunFinished(event: PluginEvent, opts?: IssueLinksOpts): FormattedMessage;
export {};

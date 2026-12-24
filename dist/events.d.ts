import type { PluginContext } from "@paperclipai/plugin-sdk";
/**
 * Ids identifying what an emit was about, included in the failure log.
 * `sessionId`/`chatId`/`threadId` travel together at every ACP call site;
 * escalation sites add `escalationId`.
 */
export type EmitLogIds = {
    sessionId?: string;
    chatId?: string;
    threadId?: number;
    escalationId?: string;
};
/**
 * Emit a host event, logging and swallowing any failure.
 *
 * Never throws — that is the entire point of the module. Returns nothing:
 * no call site can act on whether the event landed, and inventing a
 * result nobody reads would just be a second thing to keep correct.
 *
 * @param site Short description of the call site ("escalation reply"),
 *   logged as a field so one log message serves all call sites.
 */
export declare function emitOrLog(ctx: PluginContext, event: string, companyId: string, payload: Record<string, unknown>, site: string, ids?: EmitLogIds): Promise<void>;

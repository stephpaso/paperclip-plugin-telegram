import type { Agent } from "@paperclipai/plugin-sdk";
/**
 * Agent counting for user-facing readouts (/status, daily digest).
 *
 * Availability is decided by a positive filter over the statuses that mean an
 * agent can take work. The SDK union is
 * `error | active | idle | paused | running | pending_approval | terminated`,
 * so subtracting the unavailable ones from the total would count `terminated`
 * and `pending_approval` agents as available. A positive filter also fails
 * safe: a status added to the union later is reported as unavailable until
 * someone decides otherwise, rather than silently inflating the count.
 *
 * `active` is a valid value in the union and shared's agent-eligibility treats
 * it as live, but it is not observed on current hosts. It is counted as working
 * so a host that does emit it reads correctly.
 */
export declare function isWorking(agent: Agent): boolean;
export declare function isAvailable(agent: Agent): boolean;
export declare function isUnavailable(agent: Agent): boolean;
export type AgentCounts = {
    total: number;
    working: number;
    available: number;
    unavailable: number;
};
export declare function countAgents(agents: Agent[]): AgentCounts;

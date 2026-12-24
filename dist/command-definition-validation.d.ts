import type { WorkflowStep } from "./command-registry.js";
/**
 * `JSON.parse` returns `any`, so a `/commands import` payload that parses
 * cleanly but doesn't match the declared shape (e.g. `{"hello": 1}`) would
 * otherwise sail through as a `CustomCommand` with `name`/`steps` undefined —
 * failing later, inside `executeWorkflow`, with no link back to the bad
 * import. This module is the one place that shape gets checked before a
 * parsed value is trusted as a command definition.
 */
export type ImportedCommandDefinition = {
    name: string;
    description: string;
    steps: WorkflowStep[];
};
export type CommandDefinitionValidation = {
    ok: true;
    definition: ImportedCommandDefinition;
} | {
    ok: false;
    error: string;
};
/**
 * Validates a `JSON.parse`d value against the `CustomCommand` shape before
 * anything downstream (storage, then `executeWorkflow`) trusts it. Every
 * `steps[]` entry is checked against its declared `type`'s required fields,
 * not just the `id`/`type` pair — a `send_message` step missing `text`, or an
 * `http_request` step with a non-string `body`, is rejected here rather than
 * failing mid-run with no link back to the import.
 */
export declare function validateCommandDefinition(parsed: unknown): CommandDefinitionValidation;

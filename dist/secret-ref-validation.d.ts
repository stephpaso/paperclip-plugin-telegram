export type SecretRefConfig = {
    telegramBotTokenRef?: unknown;
    paperclipBoardApiTokenRef?: unknown;
    transcriptionApiKeyRef?: unknown;
};
/**
 * A secret reference, in either shape a Paperclip host may use.
 *
 * Older hosts take a bare secret UUID string. Current hosts require an object
 * `{ type: "secret_ref", secretId, version? }` and reject the bare string, so
 * both must be accepted or the plugin is unconfigurable on one of them.
 */
export type SecretRef = string | {
    type: "secret_ref";
    secretId: string;
    version?: number;
};
export declare function isValidSecretRef(value: unknown): value is SecretRef;
/**
 * Coerce a secret ref into the shape THIS host accepts before calling
 * ctx.secrets.resolve().
 *
 * Refs reach us in both shapes: config validated by a current host holds
 * `{ type: "secret_ref", secretId }`, while refs persisted earlier — notably
 * the board-access state written by the Board Access panel — hold a bare UUID
 * string. Hosts that require the object form reject the bare string with
 * "Invalid secret reference for plugin: <uuid>. Use { type: "secret_ref" ... }",
 * which surfaces to the user as an unexplained 403 from whatever the token was
 * needed for.
 *
 * Passing the object through unchanged keeps older hosts working, since they
 * accept it as an opaque ref.
 */
export declare function normalizeSecretRef(value: unknown): SecretRef | null;
export declare function validateSecretRefFields(config: SecretRefConfig): string[];

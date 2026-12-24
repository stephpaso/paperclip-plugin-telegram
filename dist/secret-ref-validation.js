const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FIELDS = [
    { key: "telegramBotTokenRef", required: true },
    { key: "paperclipBoardApiTokenRef", required: false },
    { key: "transcriptionApiKeyRef", required: false },
];
export function isValidSecretRef(value) {
    if (typeof value === "string")
        return UUID_RE.test(value.trim());
    if (typeof value === "object" && value !== null) {
        const record = value;
        return (record.type === "secret_ref" &&
            typeof record.secretId === "string" &&
            UUID_RE.test(record.secretId.trim()));
    }
    return false;
}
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
export function normalizeSecretRef(value) {
    if (typeof value === "string") {
        const trimmed = value.trim();
        return UUID_RE.test(trimmed) ? { type: "secret_ref", secretId: trimmed } : null;
    }
    return isValidSecretRef(value) ? value : null;
}
function describeBadValue(value) {
    if (value === undefined || value === null)
        return "<empty>";
    if (typeof value === "object")
        return "<object>";
    if (typeof value !== "string")
        return `<${typeof value}>`;
    const trimmed = value.trim();
    if (trimmed.length === 0)
        return "<empty string>";
    // Truncate to avoid leaking long pasted secrets into error logs.
    const sample = trimmed.length > 16 ? `${trimmed.slice(0, 12)}…` : trimmed;
    return `"${sample}"`;
}
function fieldError(key, value) {
    return [
        `${key} must be the UUID of a Paperclip secret`,
        `(format 8-4-4-4-12, e.g. "12f7ed4a-1234-4d0c-9abc-bd58d44d15e1").`,
        `Got ${describeBadValue(value)}.`,
        `Create the secret first via POST /api/companies/{id}/secrets and paste the returned "id" value here —`,
        `not the raw token, the whole JSON response, or any other identifier.`,
    ].join(" ");
}
export function validateSecretRefFields(config) {
    const errors = [];
    for (const { key, required } of FIELDS) {
        const value = config[key];
        const isMissing = value === undefined ||
            value === null ||
            (typeof value === "string" && value.trim().length === 0);
        if (isMissing) {
            if (required)
                errors.push(`${key} is required.`);
            continue;
        }
        if (!isValidSecretRef(value)) {
            errors.push(fieldError(key, value));
        }
    }
    return errors;
}
//# sourceMappingURL=secret-ref-validation.js.map
/**
 * Event and tool payloads arrive as `Record<string, unknown>` off the wire.
 * `String(payload.field)` on such a value silently renders "[object Object]"
 * into a Telegram message when the field turns out to be an object rather
 * than a primitive. `str()` is the one place that decision gets made: coerce
 * primitives, fall back (and optionally log) for anything else.
 */
export interface CoerceLogger {
    warn(message: string, meta?: Record<string, unknown>): void;
}
export declare function str(value: unknown, fallback?: string, logger?: CoerceLogger): string;
/**
 * For values caught from a `try`/`catch`, not JSON payload fields: an `Error`
 * carries a message worth keeping even though its static type here is
 * `unknown`, so it is special-cased ahead of the generic primitive-only rule.
 */
export declare function errorMessage(err: unknown, fallback?: string): string;

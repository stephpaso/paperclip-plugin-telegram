import { type PluginContext } from "@paperclipai/plugin-sdk";
/**
 * Context for work that runs outside a host invocation (the polling loop).
 *
 * The host denies any call that carries no invocation id and names no company
 * while some other invocation is in flight: it cannot tell a background call
 * from one that lost its scope. That includes instance state, http.fetch and
 * metrics.write. The window is short (a job tick, an event, the configuration
 * delivery that starts the loop), and a denied call was never executed, so
 * repeating it cannot duplicate a side effect.
 */
export declare function createProactiveContext(ctx: PluginContext): PluginContext;

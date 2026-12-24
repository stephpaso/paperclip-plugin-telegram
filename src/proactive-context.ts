import { PLUGIN_RPC_ERROR_CODES, type PluginContext } from "@paperclipai/plugin-sdk";

const RETRY_DELAY_MS = 250;
const MAX_RETRY_MS = 10_000;

function isScopeDenied(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: unknown }).code === PLUGIN_RPC_ERROR_CODES.INVOCATION_SCOPE_DENIED
  );
}

async function retryWhileDenied<T>(call: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + MAX_RETRY_MS;
  for (;;) {
    try {
      return await call();
    } catch (err) {
      if (!isScopeDenied(err) || Date.now() >= deadline) throw err;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
}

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
export function createProactiveContext(ctx: PluginContext): PluginContext {
  const overrides: Partial<PluginContext> = {
    http: { fetch: (url, init) => retryWhileDenied(() => ctx.http.fetch(url, init)) },
    state: {
      get: (key) => retryWhileDenied(() => ctx.state.get(key)),
      set: (key, value) => retryWhileDenied(() => ctx.state.set(key, value)),
      delete: (key) => retryWhileDenied(() => ctx.state.delete(key)),
    },
    metrics: {
      write: (name, value, tags) => retryWhileDenied(() => ctx.metrics.write(name, value, tags)),
    },
  };
  // Prototype-based so accessors such as `manifest` stay live on the original.
  return Object.assign(Object.create(ctx) as PluginContext, overrides);
}

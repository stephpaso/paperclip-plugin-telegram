import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { startWorkerRpcHost, PLUGIN_RPC_ERROR_CODES } from "@paperclipai/plugin-sdk";
import manifest from "../src/manifest.js";

/**
 * Current hosts (plugin-worker-manager.dispatchWorkerRequest) deny EVERY call
 * without an invocation id or an admitted company while another invocation is
 * active, including instance state and http.fetch. The loop is started from
 * inside configChanged, so its first call is always denied.
 */
describe("polling on a host that denies unscoped calls during invocations", () => {
  it("starts polling, and answers once when a denial lands mid-update", async () => {
    vi.resetModules();
    const { plugin } = await import("../src/worker.js");
    const company = { id: "company-a", name: "Company A", issuePrefix: "A" };
    const config = { telegramBotTokenRef: "test-reference", enableCommands: true, enableInbound: true };
    const stdin = new PassThrough();
    const stdout = new PassThrough();
    const active = new Set<string>();
    const pending = new Map<string, (reply: any) => void>();
    const state = new Map<string, unknown>();
    const denied: string[] = [];
    const sent: string[] = [];
    let delivered = false;
    let buffer = "";
    const write = (message: object) => stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
    const key = (p: any) => JSON.stringify([p.scopeKind, p.scopeId, p.stateKey]);

    const handle = (request: any) => {
      if (!request.method) return pending.get(String(request.id))?.(request);
      if (request.id === undefined) return;
      const p = request.params ?? {};
      const inv = request.paperclipInvocationId;
      const companyId = p.companyId ?? (p.scopeKind === "company" ? p.scopeId : undefined);
      if (inv ? !active.has(inv) : companyId !== company.id && active.size > 0) {
        denied.push(request.method);
        write({ id: request.id, error: { code: PLUGIN_RPC_ERROR_CODES.INVOCATION_SCOPE_DENIED, message: "Missing or unknown invocation scope" } });
        return;
      }
      const reply = (result: unknown) => write({ id: request.id, result });
      const http = (result: unknown) => reply({ status: 200, statusText: "OK", headers: {}, body: JSON.stringify({ ok: true, result }) });
      switch (request.method) {
        case "companies.list": return reply([company]);
        case "companies.get": return reply(company);
        case "config.get": return reply(config);
        case "secrets.resolve": return reply("test-token");
        case "state.get": return reply(state.get(key(p)) ?? null);
        case "state.set": state.set(key(p), p.value); return reply(null);
        case "http.fetch": {
          if (p.url.endsWith("/sendMessage")) {
            sent.push(JSON.parse(p.init.body).text);
            return http({ message_id: 1 });
          }
          if (!p.url.includes("/getUpdates")) return http(true);
          if (delivered) return; // hold the long poll open
          delivered = true;
          // Another invocation is in flight while this update is handled.
          active.add("job");
          setTimeout(() => active.delete("job"), 600);
          return http([{ update_id: 7, message: { message_id: 1, chat: { id: 1, type: "private" }, from: { id: 1 }, text: "/help", entities: [{ type: "bot_command", offset: 0, length: 5 }] } }]);
        }
        default: return reply(null);
      }
    };
    stdout.on("data", (chunk) => {
      buffer += String(chunk);
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (line) handle(JSON.parse(line));
      }
    });
    const host = startWorkerRpcHost({ plugin, stdin, stdout });
    const call = (id: string, method: string, params: unknown, invocation?: string) =>
      new Promise<any>((resolve) => {
        if (invocation) active.add(invocation);
        pending.set(id, (reply) => {
          if (invocation) active.delete(invocation);
          resolve(reply);
        });
        write({ id, method, params, ...(invocation ? { paperclipInvocation: { id: invocation, companyId: company.id } } : {}) });
      });
    try {
      expect((await call("h1", "initialize", { manifest, config: {} })).error).toBeUndefined();
      expect((await call("h2", "configChanged", { config, companyId: company.id }, "delivery")).error).toBeUndefined();
      expect(denied).toContain("state.get");
      const offset = key({ scopeKind: "instance", stateKey: "telegram-last-update-id" });
      await vi.waitFor(() => expect(state.get(offset)).toBe(7), { timeout: 4000 });
      expect(denied.length).toBeGreaterThan(1);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toContain("Paperclip Bot Commands");
    } finally {
      host.stop();
    }
  }, 10_000);
});

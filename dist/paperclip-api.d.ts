import type { PluginContext } from "@paperclipai/plugin-sdk";
export declare function fetchPaperclipApi(ctx: PluginContext, url: string, init?: RequestInit): Promise<Response>;
export declare function buildPaperclipAuthHeaders(boardApiToken?: string): Record<string, string>;

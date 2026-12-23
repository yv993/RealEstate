// One place that talks to Anthropic's Messages API, with a plain web request (no
// library). Used by the adviser chat and by the listing checker. Server only: the
// key is read here and never sent to the browser.
//
// Request shape, headers and stop reasons follow the `claude-api` reference
// (API version 2026-10-21). Sampling settings (temperature etc.) are not sent: that
// version rejects them.

const API_VERSION = "2026-10-21";
const DEFAULT_MODEL = "claude-haiku-5-5";
const TIMEOUT_MS = 60_000;
const MAX_TRIES = 3;

// ── Settings (names only; the values live in .env.local, added by the owner) ──

const env = (name: string) => (process.env[name] ?? "").trim();

export const aiHasKey = () => env("ANTHROPIC_API_KEY").length > 0;
export const aiEnabled = () => env("CHAT_ENABLED") === "true";
/** True only when the AI is switched on AND a key is present. */
export const aiConnected = () => aiEnabled() && aiHasKey();

export const chatModel = () => env("CHAT_MODEL") || DEFAULT_MODEL;
export const checkModel = () => env("CHECK_MODEL") || chatModel();

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];
/** Optional CHAT_EFFORT; "low" is the starting point for chat. */
export const chatEffort = (): Effort => {
  const e = env("CHAT_EFFORT") as Effort;
  return EFFORTS.includes(e) ? e : "low";
};

/** Why the AI is not available, in words safe to show. Null when it is connected. */
export function aiNotConnectedReason(): string | null {
  if (!aiEnabled()) return "The AI is switched off (CHAT_ENABLED is not true).";
  if (!aiHasKey()) return "No AI key is set (ANTHROPIC_API_KEY is empty).";
  return null;
}

// ── Types of the parts of a message we use ───────────────────────────────────

export type TextBlock = { type: "text"; text: string };
export type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: unknown };
export type ToolResultBlock = { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
export type ImageBlock = { type: "image"; source: { type: "url"; url: string } };
// Other block kinds (thinking and so on) are passed back untouched, never read.
export type OtherBlock = { type: string; [key: string]: unknown };
export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock | ImageBlock | OtherBlock;

export type ApiMessage = { role: "user" | "assistant" | "system"; content: string | ContentBlock[] };

export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
};

export type ModelRequest = {
  model: string;
  system: string;
  messages: ApiMessage[];
  maxTokens: number;
  effort?: Effort;
  tools?: { name: string; description: string; input_schema: Record<string, unknown> }[];
  /** A JSON schema the whole answer must follow (structured output). */
  jsonSchema?: Record<string, unknown>;
};

export type ModelReply = {
  ok: true;
  content: ContentBlock[];
  stopReason: string;
  refusalCategory: string | null;
  usage: Usage;
  model: string;
};

export type ModelFailure = {
  ok: false;
  kind: "not_connected" | "auth" | "busy" | "bad_request" | "network";
  status: number;
  message: string;
};

export const isText = (b: ContentBlock): b is TextBlock => b.type === "text" && typeof (b as TextBlock).text === "string";
export const isToolUse = (b: ContentBlock): b is ToolUseBlock => b.type === "tool_use";

export const textOf = (content: ContentBlock[]) =>
  content
    .filter(isText)
    .map((b) => b.text)
    .join("\n")
    .trim();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// These models decline some requests with a safety classifier and offer a
// server-side second try on another model. Haiku has none (a list there is a 400).
const SERVER_FALLBACK = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1", "claude-opus-5"]);

function buildBody(req: ModelRequest) {
  const body: Record<string, unknown> = {
    model: req.model,
    max_tokens: req.maxTokens,
    // The rules are the same for every visitor that day, so they can be reused.
    system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }],
    messages: req.messages,
  };
  const outputConfig: Record<string, unknown> = {};
  if (req.effort) outputConfig.effort = req.effort;
  if (req.jsonSchema) outputConfig.format = { type: "json_schema", schema: req.jsonSchema };
  if (Object.keys(outputConfig).length) body.output_config = outputConfig;
  if (req.tools?.length) body.tools = req.tools;
  if (SERVER_FALLBACK.has(req.model)) body.fallbacks = "default";
  return body;
}

/** One request to the model. Never throws: a failure comes back as { ok: false }. */
export async function callModel(req: ModelRequest): Promise<ModelReply | ModelFailure> {
  const reason = aiNotConnectedReason();
  if (reason) return { ok: false, kind: "not_connected", status: 0, message: reason };

  const base = (env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/$/, "");
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": env("ANTHROPIC_API_KEY"),
    "anthropic-version": API_VERSION,
  };
  if (SERVER_FALLBACK.has(req.model)) headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  const body = JSON.stringify(buildBody(req));

  let last: ModelFailure = { ok: false, kind: "network", status: 0, message: "No answer from the AI service." };

  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${base}/v1/messages`, { method: "POST", headers, body, signal: ctrl.signal });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        const u = (data.usage ?? {}) as Partial<Usage>;
        const details = data.stop_details as { category?: string | null } | null | undefined;
        return {
          ok: true,
          content: Array.isArray(data.content) ? (data.content as ContentBlock[]) : [],
          stopReason: String(data.stop_reason ?? ""),
          refusalCategory: details?.category ?? null,
          usage: {
            input_tokens: Number(u.input_tokens ?? 0),
            output_tokens: Number(u.output_tokens ?? 0),
            cache_creation_input_tokens: Number(u.cache_creation_input_tokens ?? 0),
            cache_read_input_tokens: Number(u.cache_read_input_tokens ?? 0),
          },
          model: String(data.model ?? req.model),
        };
      }

      const errBody = (await res.json().catch(() => null)) as { error?: { type?: string; message?: string } } | null;
      const message = errBody?.error?.message ?? `HTTP ${res.status}`;
      const type = errBody?.error?.type ?? "";

      if (res.status === 401 || res.status === 403) {
        return { ok: false, kind: "auth", status: res.status, message: "The AI key was not accepted." };
      }
      if (res.status === 402) {
        return { ok: false, kind: "auth", status: 402, message: "The AI account has no credit." };
      }
      const retryable = res.status === 429 || res.status === 529 || res.status >= 500;
      if (!retryable) {
        return { ok: false, kind: "bad_request", status: res.status, message: `${type || "error"}: ${message}` };
      }
      last = { ok: false, kind: "busy", status: res.status, message };
      if (attempt < MAX_TRIES) {
        const wait = Math.min(Number(res.headers.get("retry-after")) || attempt * 1.5, 8);
        await sleep(wait * 1000);
      }
    } catch (err) {
      clearTimeout(timer);
      last = { ok: false, kind: "network", status: 0, message: err instanceof Error ? err.message : "Network error" };
      if (attempt < MAX_TRIES) await sleep(attempt * 1000);
    }
  }
  return last;
}

// ── Size and cost of answers ─────────────────────────────────────────────────
// Dollars per one million tokens, from the claude-api reference table cached on
// 2026-11-03 (Haiku 5.5: prompts up to 100K tokens). An ESTIMATE: the bill in the
// Claude Console is the truth.

const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-fable-5-2": { input: 8, output: 40 },
};

export const emptyUsage = (): Usage => ({
  input_tokens: 0,
  output_tokens: 0,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
});

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    input_tokens: a.input_tokens + b.input_tokens,
    output_tokens: a.output_tokens + b.output_tokens,
    cache_creation_input_tokens: a.cache_creation_input_tokens + b.cache_creation_input_tokens,
    cache_read_input_tokens: a.cache_read_input_tokens + b.cache_read_input_tokens,
  };
}

/** Estimated cost in US dollars, or null when the model's price is not in the table. */
export function estimateCostUsd(model: string, u: Usage): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const input = u.input_tokens + u.cache_creation_input_tokens * 1.25 + u.cache_read_input_tokens * 0.1;
  return (input * p.input + u.output_tokens * p.output) / 1_000_000;
}

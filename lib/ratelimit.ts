// Per-IP fixed-window rate limiter, SHARED across server instances (ladder 7).
// The counter lives in Postgres (private.rate_hits) behind public.rate_limit_hit(),
// which only the service role may execute. Every instance, region and cold start
// sees the same count. The old module-level Map counted per instance: two
// instances let a client through twice as often, N instances N times.
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type Result = { ok: boolean; remaining: number; retryAfter: number };

// Fallback when there is no database (local dev without Supabase) or it errors:
// the old per-instance limiter. Fail-open on purpose for a lead form: losing a
// real customer's message is worse than letting a burst through; the WAF in front
// (file 06 §1) is the first line anyway.
type Hit = { count: number; reset: number };
const local = new Map<string, Hit>();
function localLimit(key: string, limit: number, windowMs: number): Result {
  const now = Date.now();
  const hit = local.get(key);
  if (!hit || now > hit.reset) {
    local.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }
  if (hit.count >= limit) return { ok: false, remaining: 0, retryAfter: Math.ceil((hit.reset - now) / 1000) };
  hit.count += 1;
  return { ok: true, remaining: limit - hit.count, retryAfter: 0 };
}

export async function rateLimit(key: string, limit = 5, windowMs = 60_000): Promise<Result> {
  if (!isSupabaseAdminConfigured()) return localLimit(key, limit, windowMs);
  const { data, error } = await createSupabaseAdminClient()
    .rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_seconds: Math.round(windowMs / 1000) })
    .single<{ allowed: boolean; hits: number; retry_after: number }>();
  if (error || !data) {
    console.error("[ratelimit] shared store failed, using the per-instance fallback:", error?.code ?? "no data");
    return localLimit(key, limit, windowMs);
  }
  return { ok: data.allowed, remaining: Math.max(0, limit - data.hits), retryAfter: data.allowed ? 0 : data.retry_after };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

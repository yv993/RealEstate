import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, getClientIp } from "@/lib/ratelimit";
import { getProperties } from "@/lib/properties";
import { aiConnected, aiNotConnectedReason, chatModel } from "@/lib/chat/model";
import { replyToVisitor, LIMITS } from "@/lib/chat/reply";

// Always answered at request time: it depends on the settings and on live data.
export const dynamic = "force-dynamic";

const NOT_CONNECTED = "The adviser is not connected yet.";

const bodySchema = z.object({
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(6000) }))
    .min(1)
    .max(80),
  listingId: z.number().int().positive().optional(),
});

// Is the adviser switched on? A yes or no only: no key, no setting value leaves the server.
export async function GET() {
  console.log("[api/chat] GET start");
  const connected = aiConnected();
  console.log("[api/chat] GET end —", { connected });
  return NextResponse.json(
    { connected, message: connected ? null : NOT_CONNECTED, limits: { messageChars: LIMITS.messageChars, messagesPerChat: LIMITS.messagesPerChat } },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// Thin handler: guards -> lib/chat/reply -> parts for the panel. Nothing is stored.
export async function POST(request: Request) {
  console.log("[api/chat] POST start");
  try {
    if (!aiConnected()) {
      console.log("[api/chat] POST end — not connected:", aiNotConnectedReason());
      return NextResponse.json({ error: "not_connected", message: NOT_CONNECTED }, { status: 503 });
    }

    const ip = getClientIp(request);
    const rl = await rateLimit(`chat:${ip}`, 10, 60_000);
    if (!rl.ok) {
      console.log("[api/chat] POST end — rate limited", ip);
      return NextResponse.json(
        { error: "rate_limited", message: `Too many messages. Please wait ${rl.retryAfter} seconds.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
      );
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      console.log("[api/chat] POST end — bad input");
      return NextResponse.json({ error: "bad_input", message: "That message could not be read." }, { status: 400 });
    }
    const { turns, listingId } = parsed.data;
    const last = turns[turns.length - 1];
    if (last.role !== "user" || last.text.trim().length === 0) {
      console.log("[api/chat] POST end — empty message");
      return NextResponse.json({ error: "bad_input", message: "Please write a message." }, { status: 400 });
    }
    if (last.text.length > LIMITS.messageChars) {
      console.log("[api/chat] POST end — message too long");
      return NextResponse.json(
        { error: "too_long", message: `Please keep a message under ${LIMITS.messageChars} characters.` },
        { status: 400 }
      );
    }

    const all = await getProperties();
    const answer = await replyToVisitor({ turns, listingId, all, today: new Date().toISOString().slice(0, 10) });

    if (!answer.ok) {
      const status = answer.code === "not_connected" ? 503 : answer.code === "limit" ? 400 : 502;
      // The reason of a failed call stays in the server log; the visitor gets a plain line.
      console.log("[api/chat] POST end — no answer:", answer.code, answer.message);
      const message =
        answer.code === "not_connected"
          ? NOT_CONNECTED
          : answer.code === "failed"
            ? "The adviser could not answer just now."
            : answer.message;
      return NextResponse.json({ error: answer.code, message }, { status });
    }

    console.log("[api/chat] POST end — answered", {
      model: chatModel(),
      functions: answer.trace.steps.map((s) => s.tool),
      tokensIn: answer.usage.input_tokens + answer.usage.cache_creation_input_tokens + answer.usage.cache_read_input_tokens,
      tokensOut: answer.usage.output_tokens,
      costUsd: answer.costUsd,
      withheld: answer.withheld,
      handOver: answer.handOver,
    });

    const { parts, raw, handOver, withheld } = answer;
    const publicAnswer = { ok: true, parts, raw, handOver, withheld };
    // Sizes, cost and the list of functions that ran are for the test runner on a
    // laptop; a live build sends only what the panel draws.
    const body = process.env.NODE_ENV === "production" ? publicAnswer : answer;
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.log("[api/chat] POST end — unexpected error:", err);
    return NextResponse.json({ error: "failed", message: "Something went wrong." }, { status: 500 });
  }
}

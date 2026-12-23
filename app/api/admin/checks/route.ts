import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAdmin } from "@/lib/supabase/admin";
import { getAllHomes } from "@/lib/properties";
import { aiConnected, aiNotConnectedReason, checkModel, estimateCostUsd } from "@/lib/chat/model";
import { clearRefreshFlag, MAX_HOMES, runState, startRun } from "@/lib/checker/checks";
import { fixturesOn, isFixture } from "@/lib/checker/fixtures";
import { canMarkFine, getCheck, markFine, putCheck, readStore, reasonsOf, statusOf, writeStore } from "@/lib/checker/store";
import { readReplies, sendStillFree, telegramConfigured, telegramNotConfiguredReason } from "@/lib/checker/telegram";

// The listing checker's one door. Signed-in agency users only (the same sign-in as the
// rest of the admin). Thin: guards here, the work in lib/checker.
export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("run") }),
  z.object({ action: z.literal("mark_fine"), id: z.number().int().positive() }),
  z.object({ action: z.literal("ask"), id: z.number().int().positive() }),
  z.object({ action: z.literal("read_replies") }),
]);

async function signedIn(): Promise<NextResponse | null> {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "The admin area is not set up." }, { status: 503 });
  // Admin only (security audit 2026-12-11): a self-signed-up stranger must not start paid AI runs or Telegram messages.
  const admin = await checkAdmin();
  if (admin.ok) return null;
  return admin.reason === "signed-out"
    ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    : NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

// Visitors' pages are cached: refresh them when a "Checked on" date or a hidden home changed.
function refreshPublicPages() {
  revalidatePath("/");
  revalidatePath("/properties");
  revalidatePath("/rent");
  revalidatePath("/properties/[id]", "page");
}

async function snapshot() {
  const homes = await getAllHomes();
  const store = readStore();
  const order = (id: number) => (isFixture(id) ? 0 : 1);
  return {
    ai: { connected: aiConnected(), reason: aiNotConnectedReason(), model: checkModel() },
    telegram: { connected: telegramConfigured(), reason: telegramNotConfiguredReason() },
    fixtures: fixturesOn(),
    maxHomes: MAX_HOMES,
    run: runState(),
    lastRun: store.runs.at(-1) ?? null,
    homes: homes
      .map((h) => {
        const c = getCheck(store, h.id);
        return {
          id: h.id,
          title: h.title,
          location: h.location,
          img: h.img,
          test: isFixture(h.id),
          status: statusOf(c),
          reasons: reasonsOf(c).map((r) => ({ key: r.key, kind: r.kind, text: r.text })),
          canMarkFine: canMarkFine(c),
          checkedAt: c.checkedAt ?? null,
          markedFineAt: c.markedFineAt ?? null,
          askedAt: c.asked?.at ?? null,
          answer: c.availability ? { state: c.availability.state, from: c.availability.from ?? null, at: c.availability.at } : null,
        };
      })
      .sort((a, b) => order(a.id) - order(b.id) || a.id - b.id),
  };
}

export async function GET() {
  console.log("[api/admin/checks] GET start");
  const denied = await signedIn();
  if (denied) {
    console.log("[api/admin/checks] GET end — refused", denied.status);
    return denied;
  }
  // A finished run changed what visitors should see: refresh their pages once.
  if (runState().needsRefresh) {
    refreshPublicPages();
    clearRefreshFlag();
  }
  const data = await snapshot();
  console.log("[api/admin/checks] GET end —", { homes: data.homes.length, running: data.run.running });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  console.log("[api/admin/checks] POST start");
  const denied = await signedIn();
  if (denied) {
    console.log("[api/admin/checks] POST end — refused", denied.status);
    return denied;
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    console.log("[api/admin/checks] POST end — bad request");
    return NextResponse.json({ error: "That request was not understood." }, { status: 400 });
  }
  const body = parsed.data;
  let message = "";
  let failed = false;

  if (body.action === "run") {
    const started = startRun(await getAllHomes());
    failed = !started.ok;
    message = started.ok ? "The check has started." : started.message;
  } else if (body.action === "mark_fine") {
    const store = readStore();
    const before = getCheck(store, body.id);
    if (canMarkFine(before)) {
      putCheck(store, markFine(before, new Date().toISOString()));
      writeStore(store);
      refreshPublicPages();
      message = "Marked as fine.";
    } else {
      failed = true;
      message = "There is nothing to mark as fine for this home.";
    }
  } else if (body.action === "ask") {
    const home = (await getAllHomes()).find((h) => h.id === body.id);
    if (!home) {
      failed = true;
      message = "That home was not found.";
    } else {
      const sent = await sendStillFree(home);
      failed = !sent.ok;
      message = sent.ok ? "The question was sent on Telegram." : sent.message;
    }
  } else {
    const read = await readReplies(new Date().toISOString().slice(0, 10));
    if (!read.ok) {
      failed = true;
      message = read.message;
    } else {
      if (read.changed.length > 0) refreshPublicPages();
      const cost = estimateCostUsd(checkModel(), read.usage);
      const parts = [`${read.buttons} button ${read.buttons === 1 ? "answer" : "answers"}`, `${read.texts} written ${read.texts === 1 ? "reply" : "replies"}`];
      if (read.unread) parts.push(`${read.unread} not read by the AI`);
      if (read.unmatched) parts.push(`${read.unmatched} that fit no question`);
      message = read.updates === 0 ? "No new replies." : `Read: ${parts.join(", ")}.`;
      console.log("[api/admin/checks] replies —", { ...read, changed: read.changed.length, usage: undefined, costUsd: cost });
    }
  }

  const data = await snapshot();
  console.log("[api/admin/checks] POST end —", { action: body.action, failed });
  return NextResponse.json({ ...data, message, failed }, { status: failed ? 409 : 200, headers: { "Cache-Control": "no-store" } });
}

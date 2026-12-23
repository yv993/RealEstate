// "Still free?" over Telegram, with plain web requests to the Bot API (no library).
// The site sends one question per home with three buttons, and later ASKS Telegram for
// new replies (getUpdates), so no public address is needed. Only the one chat named in
// TELEGRAM_CHAT_ID is ever read or written. Server only.

import { type Property } from "../data";
import { priceText } from "../chat/search";
import { addUsage, aiConnected, emptyUsage, type Usage } from "../chat/model";
import { parseReply } from "./checks";
import { getCheck, putCheck, readStore, writeStore, type Availability } from "./store";

const env = (name: string) => (process.env[name] ?? "").trim();

/** Yes or no only: the values themselves never leave the server. */
export const telegramConfigured = () => env("TELEGRAM_BOT_TOKEN").length > 0 && env("TELEGRAM_CHAT_ID").length > 0;

export const telegramNotConfiguredReason = () =>
  telegramConfigured() ? null : "Telegram is not connected (TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is empty).";

type TgOk<T> = { ok: true; result: T };
type TgFail = { ok: false; status: number; message: string };

async function tg<T>(method: string, payload: Record<string, unknown>): Promise<TgOk<T> | TgFail> {
  // TELEGRAM_API_BASE is only for tests against a local stand-in.
  const base = (env("TELEGRAM_API_BASE") || "https://api.telegram.org").replace(/\/$/, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(`${base}/bot${env("TELEGRAM_BOT_TOKEN")}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
    if (res.ok && data?.ok) return { ok: true, result: data.result as T };
    return { ok: false, status: res.status, message: plainError(res.status, data?.description) };
  } catch {
    // The error text is not passed on: it can contain the request address, which holds the bot's token.
    return { ok: false, status: 0, message: "Telegram could not be reached." };
  } finally {
    clearTimeout(timer);
  }
}

function plainError(status: number, description?: string) {
  if (status === 401 || status === 404) return "Telegram did not accept the bot token.";
  if (status === 409) return "This bot has a webhook set, so its replies cannot be read here. Remove the webhook first.";
  if (status === 400 && /chat not found/i.test(description ?? "")) {
    return "Telegram cannot find the chat. Open the bot in Telegram and press Start, then check TELEGRAM_CHAT_ID.";
  }
  if (status === 403) return "The bot may not write to this chat. Open the bot in Telegram and press Start.";
  if (status === 429) return "Telegram asked to slow down. Try again in a minute.";
  return `Telegram answered with an error (${status}).`;
}

// ── Sending the question ─────────────────────────────────────────────────────

export function questionText(p: Property) {
  return [
    "Is this home still free?",
    "",
    `#${p.id} ${p.title}`,
    `${p.location} · ${priceText(p)}`,
    "",
    "Press a button, or reply to this message in your own words.",
  ].join("\n");
}

export async function sendStillFree(p: Property): Promise<{ ok: true; messageId: number } | { ok: false; message: string }> {
  const why = telegramNotConfiguredReason();
  if (why) return { ok: false, message: why };
  const res = await tg<{ message_id: number }>("sendMessage", {
    chat_id: env("TELEGRAM_CHAT_ID"),
    text: questionText(p),
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Yes, free", callback_data: `free:${p.id}` },
          { text: "No", callback_data: `notfree:${p.id}` },
          { text: "Other", callback_data: `other:${p.id}` },
        ],
      ],
    },
  });
  if (!res.ok) return { ok: false, message: res.message };
  const store = readStore();
  const check = getCheck(store, p.id);
  putCheck(store, { ...check, asked: { messageId: res.result.message_id, at: new Date().toISOString() } });
  writeStore(store);
  return { ok: true, messageId: res.result.message_id };
}

// ── Reading the replies ──────────────────────────────────────────────────────

type TgChat = { id: number | string };
type TgMessage = { message_id: number; date?: number; chat: TgChat; text?: string; reply_to_message?: { message_id: number } };
type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; data?: string; message?: TgMessage };
};

export type ReadResult =
  | { ok: false; message: string }
  | {
      ok: true;
      /** New updates Telegram had for the bot. */
      updates: number;
      buttons: number;
      texts: number;
      /** Free-text replies kept unread because the AI was off or failed. */
      unread: number;
      /** Replies that could not be tied to a question. */
      unmatched: number;
      /** Updates from any other chat: not read, not kept. */
      ignored: number;
      changed: number[];
      usage: Usage;
    };

const BUTTON = /^(free|notfree|other):(\d+)$/;

/** Asks Telegram for new replies and files each one under its home. */
export async function readReplies(today: string): Promise<ReadResult> {
  const why = telegramNotConfiguredReason();
  if (why) return { ok: false, message: why };

  const offset = readStore().telegram.offset;
  const res = await tg<TgUpdate[]>("getUpdates", {
    offset: offset || undefined,
    timeout: 0,
    limit: 100,
    allowed_updates: ["message", "callback_query"],
  });
  if (!res.ok) return { ok: false, message: res.message };

  const chatId = env("TELEGRAM_CHAT_ID");
  const fromOurChat = (m?: TgMessage) => !!m && String(m.chat.id) === chatId;
  const updates = res.result ?? [];

  // Read the file again only now: asking Telegram can take a moment.
  const store = readStore();
  const out = { updates: updates.length, buttons: 0, texts: 0, unread: 0, unmatched: 0, ignored: 0 };
  const changed = new Set<number>();
  let usage = emptyUsage();
  let maxId = offset - 1;

  const setAnswer = (id: number, a: Availability) => {
    putCheck(store, { ...getCheck(store, id), availability: a });
    if (store.telegram.awaiting === id) store.telegram.awaiting = undefined;
    changed.add(id);
  };

  for (const u of updates) {
    maxId = Math.max(maxId, u.update_id);
    const now = new Date().toISOString();

    if (u.callback_query) {
      const cq = u.callback_query;
      const m = BUTTON.exec(cq.data ?? "");
      if (!fromOurChat(cq.message) || !m) {
        out.ignored++;
        continue;
      }
      const id = Number(m[2]);
      let note = "Saved.";
      if (m[1] === "other") {
        store.telegram.awaiting = id;
        note = "Please reply to the question in your own words.";
      } else {
        setAnswer(id, { state: m[1] === "free" ? "free" : "not_free", via: "button", at: now });
        note = m[1] === "free" ? "Saved: free." : "Saved: not free.";
      }
      out.buttons++;
      // Stops the button's spinner on the agent's phone. A failure here changes nothing.
      await tg("answerCallbackQuery", { callback_query_id: cq.id, text: note });
      continue;
    }

    const msg = u.message;
    if (!msg || !fromOurChat(msg)) {
      out.ignored++;
      continue;
    }
    const text = (msg.text ?? "").trim();
    if (!text || text.startsWith("/")) continue; // commands like /start, stickers, photos

    const id = homeForReply(store, msg);
    if (id === null) {
      out.unmatched++;
      continue;
    }
    out.texts++;
    const said = text.length > 300 ? text.slice(0, 299) + "…" : text;
    if (!aiConnected()) {
      out.unread++;
      setAnswer(id, { state: "unclear", via: "text", said, unread: true, at: now });
      continue;
    }
    const parsed = await parseReply(text, today);
    usage = addUsage(usage, parsed.usage);
    if (parsed.ok) setAnswer(id, { state: parsed.value.state, from: parsed.value.from, via: "text", said, at: now });
    else {
      out.unread++;
      setAnswer(id, { state: "unclear", via: "text", said, unread: true, at: now });
    }
  }

  if (updates.length > 0) store.telegram.offset = maxId + 1;
  writeStore(store);
  return { ok: true, ...out, changed: [...changed], usage };
}

/** Which home a free-text message answers: the question it replies to, else the home whose
 *  "Other" button was pressed, else the one open question when there is exactly one. */
function homeForReply(store: ReturnType<typeof readStore>, msg: TgMessage): number | null {
  const checks = Object.values(store.homes);
  const repliedTo = msg.reply_to_message?.message_id;
  if (repliedTo !== undefined) {
    const hit = checks.find((c) => c.asked?.messageId === repliedTo);
    return hit ? hit.id : null;
  }
  if (store.telegram.awaiting !== undefined) return store.telegram.awaiting;
  const open = checks.filter((c) => c.asked && (!c.availability || c.availability.at < c.asked.at));
  return open.length === 1 ? open[0].id : null;
}

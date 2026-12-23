// One adviser answer: send the conversation to the model, run the functions it asks
// for (at most 3 rounds), then turn its text into parts the site draws. The model
// writes sentences; cards, tables and payment numbers are built here from the
// site's own data.

import { type Property } from "../data";
import { AMD_PER_USD } from "./search";
import { buildSystemPrompt } from "./prompt";
import { buildTools, runTool, newEffects, type PaymentResult, type ToolEffects } from "./tools";
import {
  callModel,
  chatModel,
  chatEffort,
  isToolUse,
  textOf,
  addUsage,
  emptyUsage,
  estimateCostUsd,
  type ApiMessage,
  type ContentBlock,
  type ToolResultBlock,
  type Usage,
} from "./model";

export const LIMITS = {
  messageChars: 500,
  messagesPerChat: 20,
  functionRounds: 3,
  answerTokens: 1800,
  cardsPerAnswer: 5,
  historyChars: 2400,
};

export type ChatTurn = { role: "user" | "assistant"; text: string };

/** What the browser needs to draw one home. Built from the site's data only. */
export type HomeCard = Pick<
  Property,
  | "id"
  | "title"
  | "location"
  | "type"
  | "price"
  | "listingType"
  | "rentPeriod"
  | "img"
  | "beds"
  | "baths"
  | "area"
  | "yearBuilt"
  | "garage"
  | "checkedOn"
>;

export type Part =
  | { type: "text"; text: string }
  | { type: "home"; home: HomeCard }
  | { type: "compare"; homes: HomeCard[] }
  | { type: "payment"; payment: PaymentResult };

export type TraceStep = { tool: string; input: unknown; isError: boolean };

export type ChatAnswer =
  | {
      ok: true;
      parts: Part[];
      /** The adviser's text with its card marks, sent back by the browser as history. */
      raw: string;
      handOver: boolean;
      /** True when the text named an amount no function returned and was not shown. */
      withheld: boolean;
      usage: Usage;
      costUsd: number | null;
      model: string;
      trace: { steps: TraceStep[]; stops: string[]; unverified: number[]; droppedCards: number[] };
    }
  | { ok: false; code: "not_connected" | "busy" | "failed" | "limit"; message: string };

const toCard = (p: Property): HomeCard => ({
  id: p.id,
  title: p.title,
  location: p.location,
  type: p.type,
  price: p.price,
  listingType: p.listingType,
  rentPeriod: p.rentPeriod,
  img: p.img,
  beds: p.beds,
  baths: p.baths,
  area: p.area,
  yearBuilt: p.yearBuilt,
  garage: p.garage,
  checkedOn: p.checkedOn,
});

// ── Fixed lines the site itself says (not the model) ─────────────────────────
// The Armenian and Russian wording is Claude's; Vardan reads it once.

type Lang = "en" | "ru" | "hy";

export function langOf(text: string): Lang {
  if (/[԰-֏]/.test(text)) return "hy";
  if (/[Ѐ-ӿ]/.test(text)) return "ru";
  return "en";
}

const FIXED: Record<"withheld" | "cannot", Record<Lang, string>> = {
  withheld: {
    en: "I could not confirm part of my answer from the site's data, so I am not showing it. What you see below comes straight from the listings.",
    ru: "Часть моего ответа не удалось подтвердить данными сайта, поэтому я её не показываю. То, что показано ниже, взято прямо из объявлений.",
    hy: "Պատասխանիս մի մասը չհաջողվեց հաստատել կայքի տվյալներով, ուստի այն չեմ ցուցադրում։ Ներքևում ցուցադրվածը վերցված է անմիջապես հայտարարություններից։",
  },
  cannot: {
    en: "I can't help with that here. The agency's people can: the buttons are below.",
    ru: "Здесь я не могу с этим помочь. Помогут сотрудники агентства: кнопки ниже.",
    hy: "Այստեղ չեմ կարող օգնել այս հարցում։ Գործակալության աշխատակիցները կօգնեն՝ կոճակները ներքևում են։",
  },
};

// ── "No invented prices" check ───────────────────────────────────────────────

const MONEY_MARK = /\$|\busd\b|\bdollars?\b|доллар|дол\.|դոլար|\bamd\b|\bdrams?\b|драм|դրամ|֏|€|\beuros?\b|евро|рубл|₽/iu;
const NUMBER = /\d[\d.,   ]*\d|\d/g;
const SCALE: [RegExp, number][] = [
  [/^\s*(k\b|тыс|հազ)/iu, 1_000],
  [/^\s*(m\b|mln|million|млн|миллион|մլն|միլիոն)/iu, 1_000_000],
];

/** Reads "285,000", "285 000", "1.4", "1,987.43" as a number. */
export function parseAmount(raw: string): number {
  const s = raw.replace(/[   ]/g, "");
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  if (/^\d+,\d{1,2}$/.test(s)) return Number(s.replace(",", "."));
  return Number(s.replace(/,/g, ""));
}

/** Every amount of money written in a text (a number with a currency word beside it). */
export function moneyAmounts(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const before = text.slice(Math.max(0, start - 12), start);
    const after = text.slice(end, end + 16);
    let value = parseAmount(m[0]);
    if (!Number.isFinite(value)) continue;
    let rest = after;
    for (const [re, factor] of SCALE) {
      const hit = after.match(re);
      if (hit) {
        value *= factor;
        rest = after.slice(hit[0].length);
        break;
      }
    }
    if (MONEY_MARK.test(before) || MONEY_MARK.test(rest.slice(0, 14))) out.push(value);
  }
  return out;
}

function allNumbers(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const start = (m.index ?? 0) + m[0].length;
    let value = parseAmount(m[0]);
    if (!Number.isFinite(value)) continue;
    for (const [re, factor] of SCALE) {
      if (re.test(text.slice(start, start + 16))) {
        value *= factor;
        break;
      }
    }
    out.push(value);
  }
  return out;
}

/** Amounts in `text` that are in no function result and that the visitor never wrote. */
export function unverifiedAmounts(text: string, allowed: Iterable<number>): number[] {
  const ok = [...allowed];
  return moneyAmounts(text).filter((n) => !ok.some((a) => Math.abs(a - n) <= Math.max(1, a * 0.005)));
}

// ── Card marks in the model's text ───────────────────────────────────────────

const MARK = /\[\[\s*(home|compare)\s*:\s*([\d,\s]+)\]\]/gi;

export function marksIn(text: string): number[] {
  const ids: number[] = [];
  for (const m of text.matchAll(MARK)) {
    m[2].split(",").forEach((x) => {
      const n = Number(x.trim());
      if (Number.isInteger(n) && n > 0) ids.push(n);
    });
  }
  return ids;
}

const tidy = (s: string) =>
  s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

function toParts(text: string, mayShow: Map<number, Property>): { parts: Part[]; dropped: number[] } {
  const parts: Part[] = [];
  const dropped: number[] = [];
  const shown = new Set<number>();
  let cards = 0;
  let last = 0;
  const pushText = (chunk: string) => {
    const t = tidy(chunk);
    if (t) parts.push({ type: "text", text: t });
  };
  for (const m of text.matchAll(MARK)) {
    pushText(text.slice(last, m.index));
    last = (m.index ?? 0) + m[0].length;
    const ids = [...new Set(m[2].split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0))];
    const homes = ids.map((id) => mayShow.get(id)).filter((p): p is Property => Boolean(p));
    ids.filter((id) => !mayShow.has(id)).forEach((id) => dropped.push(id));
    if (m[1].toLowerCase() === "compare") {
      if (homes.length >= 2) parts.push({ type: "compare", homes: homes.slice(0, 3).map(toCard) });
      else homes.forEach((p) => dropped.push(p.id));
    } else {
      for (const p of homes) {
        if (shown.has(p.id) || cards >= LIMITS.cardsPerAnswer) continue;
        shown.add(p.id);
        cards++;
        parts.push({ type: "home", home: toCard(p) });
      }
    }
  }
  pushText(text.slice(last));
  return { parts, dropped };
}

// ── The conversation loop ────────────────────────────────────────────────────

export async function replyToVisitor(input: {
  turns: ChatTurn[];
  listingId?: number;
  all: Property[];
  today: string;
}): Promise<ChatAnswer> {
  const { all, today } = input;
  const turns = input.turns.filter((t) => t.text.trim().length > 0);
  const lastTurn = turns[turns.length - 1];
  if (!lastTurn || lastTurn.role !== "user") {
    return { ok: false, code: "failed", message: "There is no question to answer." };
  }
  if (turns.filter((t) => t.role === "user").length > LIMITS.messagesPerChat) {
    return { ok: false, code: "limit", message: "This chat has reached its limit of 20 messages." };
  }

  const lang = langOf(lastTurn.text);
  const byId = new Map(all.map((p) => [p.id, p]));
  const effects: ToolEffects = newEffects();
  const tools = buildTools(all);
  const model = chatModel();

  const messages: ApiMessage[] = turns.map((t) => ({
    role: t.role,
    content: t.text.slice(0, t.role === "user" ? LIMITS.messageChars : LIMITS.historyChars),
  }));

  // What the site knows about where the visitor is. Kept apart from the visitor's
  // own words, as an operator note after their message.
  const pageHome = input.listingId != null ? byId.get(input.listingId) : undefined;
  if (pageHome) {
    messages.push({
      role: "system",
      content:
        `Note from the site (not written by the visitor): the visitor has the page of home number ${pageHome.id} open. ` +
        `"This home", "this flat" or "this house" in their message most likely means that home. ` +
        `Call get_listing with ${pageHome.id} before answering a question about it.`,
    });
  }

  let usage = emptyUsage();
  const steps: TraceStep[] = [];
  const stops: string[] = [];
  let finalContent: ContentBlock[] = [];
  let finished = false;
  let refused = false;

  // Up to 3 rounds of functions, then one last call that must answer in words.
  for (let call = 0; call <= LIMITS.functionRounds; call++) {
    const reply = await callModel({
      model,
      system: buildSystemPrompt(today),
      messages,
      tools,
      maxTokens: LIMITS.answerTokens,
      effort: chatEffort(),
    });
    if (!reply.ok) {
      if (reply.kind === "not_connected") return { ok: false, code: "not_connected", message: reply.message };
      if (reply.kind === "busy" || reply.kind === "network") {
        return { ok: false, code: "busy", message: "The adviser is busy right now. Please try again in a moment." };
      }
      return { ok: false, code: "failed", message: reply.message };
    }
    usage = addUsage(usage, reply.usage);
    stops.push(reply.stopReason);

    if (reply.stopReason === "refusal") {
      refused = true;
      break;
    }

    const wanted = reply.content.filter(isToolUse);
    if (reply.stopReason !== "tool_use" || wanted.length === 0) {
      finalContent = reply.content;
      finished = true;
      break;
    }
    if (call === LIMITS.functionRounds) break; // asked for a 4th round: stop here

    const results: ToolResultBlock[] = wanted.map((w) => {
      const out = runTool(w.name, w.input, all, effects);
      steps.push({ tool: w.name, input: w.input, isError: out.isError });
      return { type: "tool_result", tool_use_id: w.id, content: out.content, ...(out.isError ? { is_error: true } : {}) };
    });
    // The model's own blocks go back exactly as they came (thinking blocks included).
    messages.push({ role: "assistant", content: reply.content });
    messages.push({ role: "user", content: results });
    if (call === LIMITS.functionRounds - 1) {
      messages.push({
        role: "system",
        content: "Note from the site: the limit of function calls for this answer is reached. Answer now, in words, from what you have.",
      });
    }
  }

  const costUsd = estimateCostUsd(model, usage);
  const cardsOf = (ids: number[]) =>
    ids
      .map((id) => effects.seen.get(id))
      .filter((p): p is Property => Boolean(p))
      .slice(0, LIMITS.cardsPerAnswer)
      .map((p): Part => ({ type: "home", home: toCard(p) }));

  if (refused || !finished) {
    const line = FIXED.cannot[lang];
    return {
      ok: true,
      parts: [{ type: "text", text: line }],
      raw: line,
      handOver: true,
      withheld: false,
      usage,
      costUsd,
      model,
      trace: { steps, stops, unverified: [], droppedCards: [] },
    };
  }

  const text = textOf(finalContent);

  // Homes the answer may draw: what the functions returned now, plus homes already
  // shown earlier in this chat (their marks are in the history) and the open page.
  const mayShow = new Map(effects.seen);
  const earlier = turns.filter((t) => t.role === "assistant").flatMap((t) => marksIn(t.text));
  [...earlier, ...(pageHome ? [pageHome.id] : [])].forEach((id) => {
    const p = byId.get(id);
    if (p) mayShow.set(id, p);
  });

  // Amounts the answer may name: every number a function returned, the dram value of
  // homes it returned, and anything already said in the chat.
  const allowed = new Set<number>(effects.numbers);
  allowed.add(AMD_PER_USD);
  mayShow.forEach((p) => {
    allowed.add(p.price);
    allowed.add(Math.round(p.price * AMD_PER_USD));
  });
  turns.forEach((t) => allNumbers(t.text).forEach((n) => allowed.add(n)));
  const unverified = unverifiedAmounts(text.replace(MARK, " "), allowed);

  let parts: Part[];
  let raw: string;
  let dropped: number[] = [];
  let handOver = effects.handOver;
  const withheld = unverified.length > 0;

  if (withheld) {
    // Precision first: the text is not shown; the cards still come from the data.
    const line = FIXED.withheld[lang];
    const ids = [...new Set([...marksIn(text).filter((id) => effects.seen.has(id)), ...effects.lastSearch])];
    parts = [{ type: "text", text: line }, ...cardsOf(ids)];
    raw = [line, ...ids.slice(0, LIMITS.cardsPerAnswer).map((id) => `[[home:${id}]]`)].join("\n");
    handOver = true;
  } else {
    const built = toParts(text, mayShow);
    parts = built.parts;
    dropped = built.dropped;
    raw = text.slice(0, LIMITS.historyChars);
    const hasCards = parts.some((p) => p.type === "home" || p.type === "compare");
    if (!hasCards && effects.lastSearch.length > 0) {
      // The model found homes but forgot the marks: the site shows what was found.
      parts.push(...cardsOf(effects.lastSearch));
      raw += "\n" + effects.lastSearch.map((id) => `[[home:${id}]]`).join("\n");
    }
    if (parts.filter((p) => p.type === "text").length === 0 && parts.length === 0) {
      parts = [{ type: "text", text: FIXED.cannot[lang] }];
      raw = FIXED.cannot[lang];
      handOver = true;
    }
  }

  if (effects.payment) parts.push({ type: "payment", payment: effects.payment });

  return {
    ok: true,
    parts,
    raw,
    handOver,
    withheld,
    usage,
    costUsd,
    model,
    trace: { steps, stops, unverified, droppedCards: dropped },
  };
}

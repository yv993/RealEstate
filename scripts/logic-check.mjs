// Checks of everything in the AI demo that needs NO key and NO network: the search, the
// payment formula, the "same home twice" rule, the checker's store, and (with stand-in
// answers instead of the real AI and the real Telegram) the chat loop, the checker run
// and the Telegram reading. Run:  node scripts/logic-check.mjs
// It never reads .env.local and never calls a real service: fetch is replaced below.

import { ROOT } from "./_ts-hooks.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let passed = 0;
const failures = [];
function check(name, ok, detail = "") {
  if (ok) passed++;
  else failures.push(`${name}${detail ? " — " + detail : ""}`);
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Stand-in settings for this process only. The real ones are never read.
for (const k of ["ANTHROPIC_API_KEY", "CHAT_ENABLED", "CHAT_MODEL", "CHECK_MODEL", "CHAT_EFFORT", "ANTHROPIC_BASE_URL", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TELEGRAM_API_BASE", "CHECK_FIXTURES"]) delete process.env[k];

const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  throw new Error("A real web request was attempted in the logic check: " + String(url).slice(0, 40));
};
/** Replaces fetch with a stand-in for the length of `fn`. `calls` records what was sent. */
async function withFetch(handler, fn) {
  const calls = [];
  const before = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    const call = { url: String(url), headers: init.headers ?? {}, body };
    calls.push(call);
    const out = await handler(call, calls.length);
    return new Response(JSON.stringify(out.json), { status: out.status ?? 200, headers: { "content-type": "application/json" } });
  };
  try {
    return { result: await fn(), calls };
  } finally {
    globalThis.fetch = before;
  }
}
const usage = { input_tokens: 100, output_tokens: 20, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const say = (text, stop = "end_turn") => ({ json: { content: [{ type: "text", text }], stop_reason: stop, usage, model: "claude-haiku-5-5" } });
const callTool = (name, input, id = "t1") => ({
  json: { content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id, name, input }], stop_reason: "tool_use", usage, model: "claude-haiku-5-5" },
});

const { PROPERTIES } = await import("../lib/data.ts");
const search = await import("../lib/chat/search.ts");
const tools = await import("../lib/chat/tools.ts");
const reply = await import("../lib/chat/reply.ts");
const model = await import("../lib/chat/model.ts");
const dup = await import("../lib/checker/duplicates.ts");
const store = await import("../lib/checker/store.ts");
const fx = await import("../lib/checker/fixtures.ts");
const checks = await import("../lib/checker/checks.ts");
const telegram = await import("../lib/checker/telegram.ts");
const { formatDay } = await import("../lib/checker/date.ts");

// The store writes under the current folder: work in a throwaway one.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tner-logic-"));
process.chdir(tmp);

// ── 1. Search ────────────────────────────────────────────────────────────────
{
  const rate = Number(/USD_TO_AMD\s*=\s*(\d+)/.exec(fs.readFileSync(path.join(ROOT, "lib/currency.tsx"), "utf8"))?.[1]);
  check("dram rate equals the site's rate", search.AMD_PER_USD === rate, `${search.AMD_PER_USD} vs ${rate}`);

  const sale = search.searchListings(PROPERTIES, { listing: "sale" });
  const rent = search.searchListings(PROPERTIES, { listing: "rent" });
  check("search: at most 5 homes", sale.homes.length <= search.MAX_RESULTS && sale.homes.length > 0);
  check("search: total counts every match", sale.total === PROPERTIES.filter((p) => p.listingType === "sale").length);
  check("search: sale never returns a rental", sale.homes.every((h) => PROPERTIES.find((p) => p.id === h.id).listingType === "sale"));
  check("search: rent returns only rentals", rent.homes.length > 0 && rent.homes.every((h) => PROPERTIES.find((p) => p.id === h.id).listingType === "rent"));
  const prices = sale.homes.map((h) => PROPERTIES.find((p) => p.id === h.id).price);
  check("search: cheapest first", eq(prices, [...prices].sort((a, b) => a - b)));

  const dilijan = search.searchListings(PROPERTIES, { listing: "sale", place: "dilijan" });
  check("search: place is matched whatever the letter case", dilijan.total > 0 && dilijan.homes.every((h) => /dilijan/i.test(PROPERTIES.find((p) => p.id === h.id).location)));

  const cap = 200000;
  const under = search.searchListings(PROPERTIES, { listing: "sale", priceMax: cap });
  check("search: price cap is kept", under.homes.every((h) => PROPERTIES.find((p) => p.id === h.id).price <= cap));
  const dram = search.searchListings(PROPERTIES, { listing: "sale", priceMax: cap * search.AMD_PER_USD, currency: "AMD" });
  check("search: a dram budget gives the same homes as its dollar value", eq(dram.homes.map((h) => h.id), under.homes.map((h) => h.id)));
  check("search: a dram budget is explained in a note", dram.notes.length > 0);

  const none = search.searchListings(PROPERTIES, { listing: "sale", place: "Dilijan", priceMax: 1000 });
  check("search: nothing matches -> no homes, but closest ones with the difference named", none.total === 0 && none.homes.length === 0 && none.closest.length > 0 && none.closest.every((c) => c.differs.length > 0 && c.differs.length <= 2));
  const nowhere = search.searchListings(PROPERTIES, { listing: "sale", place: "Atlantis" });
  check("search: an unknown place invents no home", nowhere.total === 0 && nowhere.homes.length === 0);
}

// ── 2. Monthly payment ───────────────────────────────────────────────────────
{
  const byHand = (price, downPct, ratePct, years) => {
    const loan = price * (1 - downPct / 100);
    const r = ratePct / 100 / 12;
    const n = years * 12;
    return r === 0 ? loan / n : (loan * r) / (1 - (1 + r) ** -n);
  };
  for (const [price, d, r, y] of [[250000, 20, 7, 20], [98000, 10, 12.5, 15], [520000, 50, 1, 30], [120000, 0, 15, 10]]) {
    const got = tools.monthlyPayment({ price, downPct: d, ratePct: r, years: y });
    check(`payment ${price}/${d}%/${r}%/${y}y matches the formula`, Math.abs(got.monthly - byHand(price, d, r, y)) < 0.01, String(got.monthly));
    check(`payment ${price}: loan + down = price`, Math.abs(got.loan + got.down - price) < 0.01);
  }
  // 250,000 at 20% down, 7% for 20 years: the well-known annuity value is about 1,550.60.
  check("payment: known value 1550.60", Math.abs(tools.monthlyPayment({ price: 250000, downPct: 20, ratePct: 7, years: 20 }).monthly - 1550.6) < 0.01);

  const fxEffects = tools.newEffects();
  const bad = tools.runTool("monthly_payment", { price_usd: 250000, down_payment_percent: 20, rate_percent: 80, years: 20 }, PROPERTIES, fxEffects);
  check("payment: an impossible rate is refused, not counted", bad.isError && fxEffects.payment == null);
  const unknown = tools.runTool("delete_everything", {}, PROPERTIES, tools.newEffects());
  check("functions: an unknown function is refused", unknown.isError);
  const missing = tools.runTool("get_listing", { id: 99999 }, PROPERTIES, tools.newEffects());
  check("functions: a home that does not exist is an error, not a made-up home", missing.isError);
}

// ── 3. Money check on the adviser's text ─────────────────────────────────────
{
  check("money: a returned price passes", reply.unverifiedAmounts("It costs $365,000.", [365000]).length === 0);
  check("money: an invented price is caught", eq(reply.unverifiedAmounts("It costs $299,000.", [365000]), [299000]));
  check("money: dram amount with spaces is read", eq(reply.unverifiedAmounts("Գինը 141 255 000 դրամ է", [365000]), [141255000]));
  check("money: 'k' and Russian words are read", reply.unverifiedAmounts("около 300 тыс. долларов", [365000]).length === 1);
  check("money: plain counts are not money", reply.unverifiedAmounts("4 bedrooms, 210 m², built in 2019", []).length === 0);
  check("language: Armenian, Russian, English", reply.langOf("բարև") === "hy" && reply.langOf("привет") === "ru" && reply.langOf("hello") === "en");
}

// ── 4. The chat loop, with stand-in AI answers ───────────────────────────────
{
  const today = "2026-12-07";
  const off = await reply.replyToVisitor({ turns: [{ role: "user", text: "hello" }], all: PROPERTIES, today });
  check("chat: no key -> 'not connected', no answer", off.ok === false && off.code === "not_connected");

  process.env.ANTHROPIC_API_KEY = "stand-in-not-a-real-key";
  const stillOff = await reply.replyToVisitor({ turns: [{ role: "user", text: "hello" }], all: PROPERTIES, today });
  check("chat: key but switched off -> 'not connected'", stillOff.ok === false && stillOff.code === "not_connected");
  process.env.CHAT_ENABLED = "true";

  // a) search, then an answer with home marks
  const home = PROPERTIES.find((p) => p.location === "Dilijan" && p.listingType === "sale");
  const a = await withFetch(
    (call, n) => (n === 1 ? callTool("search_listings", { listing: "sale", place: "Dilijan" }) : say(`Here is one in Dilijan.\n[[home:${home.id}]]\nIt costs $${home.price.toLocaleString("en-US")}.`)),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "A house in Dilijan?" }], all: PROPERTIES, today }),
  );
  const cards = a.result.ok ? a.result.parts.filter((p) => p.type === "home") : [];
  check("chat: the home card comes from the site's data", cards.length === 1 && cards[0].home.id === home.id && cards[0].home.price === home.price && cards[0].home.title === home.title);
  check("chat: a true price is not withheld", a.result.ok && a.result.withheld === false);
  const first = a.calls[0];
  check("chat: request goes to /v1/messages with the version header", first.url.endsWith("/v1/messages") && first.headers["anthropic-version"] === "2026-10-21" && first.headers["x-api-key"] === "stand-in-not-a-real-key");
  check("chat: no sampling settings and no fallback list are sent to Haiku", !("temperature" in first.body) && !("top_p" in first.body) && !("fallbacks" in first.body));
  check("chat: the four functions and the rules are sent", first.body.tools.length === 4 && first.body.system[0].cache_control?.type === "ephemeral" && first.body.output_config?.effort === "low");
  const second = a.calls[1].body.messages;
  check("chat: the AI's own blocks go back unchanged, then the function result", eq(second.at(-2).content[0], { type: "thinking", thinking: "", signature: "sig" }) && second.at(-1).content[0].type === "tool_result");

  // b) a price no function returned
  const b = await withFetch(
    (call, n) => (n === 1 ? callTool("search_listings", { listing: "sale", place: "Dilijan" }) : say(`[[home:${home.id}]] It costs only $99,999.`)),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "A house in Dilijan?" }], all: PROPERTIES, today }),
  );
  check("chat: an invented price is withheld and the visitor is handed over", b.result.ok && b.result.withheld === true && b.result.handOver === true && !JSON.stringify(b.result.parts).includes("99,999"));
  check("chat: the cards still show after a withheld answer", b.result.ok && b.result.parts.some((p) => p.type === "home"));

  // c) a mark for a home no function returned
  const c = await withFetch(
    () => say("Take this one. [[home:5]]"),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "Anything nice?" }], all: PROPERTIES, today }),
  );
  check("chat: a card for a home the functions never returned is not drawn", c.result.ok && !c.result.parts.some((p) => p.type === "home"));

  // d) the AI declines
  const d = await withFetch(
    () => ({ json: { content: [], stop_reason: "refusal", stop_details: { category: "other" }, usage, model: "claude-haiku-5-5" } }),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "привет" }], all: PROPERTIES, today }),
  );
  check("chat: a declined answer becomes the site's own line in the visitor's language", d.result.ok && d.result.handOver && /[а-яё]/i.test(d.result.parts[0].text));

  // e) the AI keeps asking for functions
  const e = await withFetch(
    (call, n) => callTool("search_listings", { listing: "sale" }, "t" + n),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "homes" }], all: PROPERTIES, today }),
  );
  check("chat: stops after 3 function rounds (4 requests)", e.calls.length === reply.LIMITS.functionRounds + 1 && e.result.ok && e.result.handOver);

  // f) monthly payment box
  const f = await withFetch(
    (call, n) => (n === 1 ? callTool("monthly_payment", { price_usd: 250000, down_payment_percent: 20, rate_percent: 7, years: 20 }) : say("About $1,551 a month.")),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "250000, 20% down, 7%, 20 years" }], all: PROPERTIES, today }),
  );
  const pay = f.result.ok ? f.result.parts.find((p) => p.type === "payment") : null;
  check("chat: the payment box is counted by the server", !!pay && Math.abs(pay.payment.monthly - 1550.6) < 0.01 && f.result.withheld === false);

  // g) the page the visitor has open
  const g = await withFetch(
    () => say("ok"),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "tell me about this home" }], listingId: home.id, all: PROPERTIES, today }),
  );
  const note = g.calls[0].body.messages.at(-1);
  check("chat: the open page reaches the AI as a note from the site, apart from the visitor's words", note.role === "system" && note.content.includes(String(home.id)));

  // h) the service is down
  const h = await withFetch(
    () => ({ status: 401, json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } }),
    () => reply.replyToVisitor({ turns: [{ role: "user", text: "hello" }], all: PROPERTIES, today }),
  );
  check("chat: a refused key is a plain failure and is not retried", h.result.ok === false && h.calls.length === 1 && !JSON.stringify(h.result).includes("stand-in"));

  const long = await reply.replyToVisitor({ turns: Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: "x" })), all: PROPERTIES, today });
  check("chat: the 21st message is refused", long.ok === false && long.code === "limit");
}

// ── 5. Same home twice (the server's rule) ───────────────────────────────────
{
  const ids = (pairs) => pairs.map(([a, b]) => `${a.id}-${b.id}`);
  const real = ids(dup.likelyPairs(PROPERTIES));
  check("pairs: example homes give 4-17 and 5-19", real.includes("4-17") && real.includes("5-19"), real.join(" "));
  const test = ids(dup.likelyPairs(fx.FIXTURE_HOMES));
  check("pairs: the planted twin 909-910 is picked", test.includes("909-910"), test.join(" "));
  check("pairs: the near pair 911-912 is picked for reading", test.includes("911-912"));
  check("pairs: no other test homes are paired", test.length === 2, test.join(" "));
  const a = PROPERTIES[0];
  check("pairs: a home is never its own twin", !dup.looksLikeSameHome(a, a));
  check("pairs: 11% apart in price is not close", !dup.looksLikeSameHome(a, { ...a, id: 777, price: a.price * 1.13 }));
  check("pairs: sale and rent are never twins", !dup.looksLikeSameHome(a, { ...a, id: 777, listingType: a.listingType === "sale" ? "rent" : "sale" }));

  const expected = JSON.parse(fs.readFileSync(path.join(ROOT, "lib/checker/fixtures.expected.json"), "utf8")).homes;
  check("test homes: every one has a right answer on file", eq(fx.FIXTURE_HOMES.map((h) => String(h.id)).sort(), Object.keys(expected).sort()));
  check("test homes: numbers 901-913, none clashes with a real home", fx.FIXTURE_HOMES.every((h) => fx.isFixture(h.id)) && !PROPERTIES.some((p) => fx.isFixture(p.id)));
  check("test homes: off unless CHECK_FIXTURES=true", fx.fixturesOn() === false);
}

// ── 6. The checker's store ───────────────────────────────────────────────────
{
  const t1 = "2026-12-07T10:00:00.000Z";
  const t2 = "2026-12-08T09:00:00.000Z";
  const empty = store.readStore();
  check("store: no file -> empty, nothing checked", eq(empty.homes, {}) && store.statusOf(store.getCheck(empty, 1)) === "unchecked" && store.checkedOnOf(store.getCheck(empty, 1)) === undefined);

  const clean = { id: 1, checkedAt: t1, reasons: [] };
  check("store: a clean check -> OK with its date", store.statusOf(clean) === "ok" && store.checkedOnOf(clean) === "2026-12-07");

  const flagged = { id: 2, checkedAt: t1, reasons: [{ key: "text:bedrooms", kind: "text", text: "x" }] };
  check("store: a finding -> 'check this', no date for visitors", store.statusOf(flagged) === "review" && store.checkedOnOf(flagged) === undefined);
  const fine = store.markFine(flagged, t2);
  check("store: 'Mark as fine' -> OK, date of the person's decision", store.statusOf(fine) === "ok" && store.checkedOnOf(fine) === "2026-12-08" && store.reasonsOf(fine).length === 0);
  const again = { ...fine, checkedAt: t2, reasons: [...fine.reasons, { key: "photo:abc", kind: "photo", text: "y" }] };
  check("store: a NEW finding after 'Mark as fine' shows again; the accepted one stays quiet", store.statusOf(again) === "review" && eq(store.reasonsOf(again).map((r) => r.key), ["photo:abc"]));

  const notRun = { id: 3, checkedAt: t1, reasons: [{ key: "not_run:text", kind: "not_run", text: "did not run" }] };
  check("store: a check that did not run is never 'checked'", store.statusOf(notRun) === "review" && store.checkedOnOf(notRun) === undefined && store.canMarkFine(notRun) === false);
  check("store: 'Mark as fine' cannot wave through a check that did not run", store.statusOf(store.markFine(notRun, t2)) === "review");

  const taken = { id: 4, checkedAt: t1, reasons: [], availability: { state: "not_free", via: "button", at: t2 } };
  check("store: 'not free' hides the home and shows no date", store.statusOf(taken) === "not_free" && store.isHidden(taken) && store.checkedOnOf(taken) === undefined);
  const overruled = store.markFine(taken, "2026-12-09T00:00:00.000Z");
  check("store: a person can overrule 'not free'", store.statusOf(overruled) === "ok" && !store.isHidden(overruled));
  const takenAgain = { ...overruled, availability: { state: "not_free", via: "button", at: "2026-12-10T00:00:00.000Z" } };
  check("store: a later 'not free' answer hides it again", store.isHidden(takenAgain));
  const later = { id: 5, checkedAt: t1, reasons: [], availability: { state: "free_from", from: "2027-03-01", via: "text", said: "rented until March", at: t2 } };
  check("store: 'free from a date' -> a person looks, the home stays visible", store.statusOf(later) === "review" && !store.isHidden(later) && store.reasonsOf(later)[0].text.includes("2027-03-01"));
  const free = { id: 6, reasons: [], availability: { state: "free", via: "button", at: t2 } };
  check("store: 'free' from the agent alone does not make a home 'checked'", store.statusOf(free) === "unchecked" && store.checkedOnOf(free) === undefined);

  const s = store.readStore();
  [clean, flagged, taken].forEach((c) => store.putCheck(s, c));
  s.telegram.offset = 42;
  store.writeStore(s);
  const back = store.readStore();
  check("store: what is written is read back", eq(back.homes["2"], flagged) && back.telegram.offset === 42);
  check("store: the file is .data/listing-checks.json and no half-written file is left", fs.existsSync(path.join(tmp, ".data", "listing-checks.json")) && !fs.existsSync(path.join(tmp, ".data", "listing-checks.json.tmp")));
  fs.writeFileSync(store.storeFile(), "{ broken", "utf8");
  check("store: a damaged file -> empty, nothing checked", eq(store.readStore().homes, {}));
  fs.rmSync(path.join(tmp, ".data"), { recursive: true, force: true });

  check("date: 2026-12-07 -> 7 Dec 2026", formatDay("2026-12-07") === "7 Dec 2026" && formatDay("") === "" && formatDay("nonsense") === "");
}

// ── 7. The checker run, with stand-in AI answers ─────────────────────────────
const waitForRun = async () => {
  for (let i = 0; i < 400 && checks.runState().running; i++) await new Promise((r) => setTimeout(r, 25));
  return checks.runState();
};
{
  const homes = fx.FIXTURE_HOMES;
  // A stand-in that answers the way a careful reader would, from what it is sent.
  const standIn = (call) => {
    const sys = call.body.system[0].text;
    const user = call.body.messages[0].content;
    const text = typeof user === "string" ? user : user.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    if (sys.includes("compare two listings")) {
      const same = text.includes("number 909") && text.includes("number 910");
      return say(JSON.stringify({ verdict: same ? "same" : "different", why: same ? "Same street, floor and view." : "Different floors and buildings." }));
    }
    if (sys.includes("photos of one home")) {
      const n = user.filter((b) => b.type === "image").length;
      const villa = user.some((b) => b.type === "image" && b.source.url.includes("1600596542815"));
      return say(JSON.stringify({ photos: Array.from({ length: n }, (_, i) => ({ photo: i + 1, fits: !(villa && i === 0), shows: "a room", problem: villa && i === 0 ? "A villa with a pool, not a flat." : "" })) }));
    }
    const found = [];
    if (text.includes("three bedrooms") && text.includes('"bedrooms": 2')) found.push({ field: "bedrooms", text_says: "three bedrooms", facts_say: "2 bedrooms" });
    return say(JSON.stringify({ contradictions: found }));
  };

  process.env.CHAT_ENABLED = "false";
  const refused = checks.startRun(homes);
  check("checker: AI switched off -> the run does not start", refused.ok === false);
  check("checker: ...and nothing is written", !fs.existsSync(store.storeFile()));
  process.env.CHAT_ENABLED = "true";

  const run = await withFetch(standIn, async () => {
    const started = checks.startRun(homes);
    const second = checks.startRun(homes);
    const state = await waitForRun();
    return { started, second, state };
  });
  const s = store.readStore();
  const status = (id) => store.statusOf(store.getCheck(s, id));
  const keys = (id) => store.reasonsOf(store.getCheck(s, id)).map((r) => r.key);
  check("checker: one run at a time", run.result.started.ok && run.result.second.ok === false);
  check("checker: the run finishes and asks 13 text + 13 photo + 2 pair questions", !run.result.state.running && !run.result.state.error && run.calls.length === 28, `${run.calls.length} calls, error ${run.result.state.error}`);
  check("checker: every question asks for a fixed answer shape", run.calls.every((c) => c.body.output_config?.format?.type === "json_schema" && c.body.output_config.format.schema.additionalProperties === false));
  check("checker: at most 4 photos a home, sent as links at a smaller width", run.calls.every((c) => { const m = c.body.messages[0].content; const im = Array.isArray(m) ? m.filter((b) => b.type === "image") : []; return im.length <= 4 && im.every((b) => b.source.type === "url" && b.source.url.includes("w=640")); }));
  check("checker: planted bedroom mismatch -> 'check this' with the reason", status(904) === "review" && eq(keys(904), ["text:bedrooms"]));
  check("checker: the twin homes point at each other", eq(keys(909), ["duplicate:910"]) && eq(keys(910), ["duplicate:909"]));
  check("checker: the near pair is read and left alone", status(911) === "ok" && status(912) === "ok");
  check("checker: the wrong main photo is named", eq(keys(913).map((k) => k.split(":")[0]), ["photo"]) && store.reasonsOf(store.getCheck(s, 913))[0].text.startsWith("The main photo"));
  check("checker: a good home is OK with today's date", status(901) === "ok" && store.checkedOnOf(store.getCheck(s, 901)) === new Date().toISOString().slice(0, 10));
  const sum = s.runs.at(-1);
  check("checker: the run's size and cost estimate are kept", sum.homes === 13 && sum.pairs === 2 && sum.calls === 28 && sum.failedCalls === 0 && sum.tokensIn === 2800 && sum.tokensOut === 560 && Math.abs(sum.costUsd - (2800 * 0.1 + 560 * 0.5) / 1e6) < 1e-9);
  check("checker: the pages are told to refresh after a run", checks.runState().needsRefresh === true);

  // "Mark as fine" must survive the next run for the same finding.
  store.putCheck(s, store.markFine(store.getCheck(s, 904), new Date().toISOString()));
  store.writeStore(s);
  await withFetch(standIn, async () => { checks.startRun(homes); await waitForRun(); });
  check("checker: 'Mark as fine' holds for the same finding on the next run", store.statusOf(store.getCheck(store.readStore(), 904)) === "ok");

  // One question fails (the answer cannot be read): the home is not 'checked'.
  await withFetch((call, n) => (call.body.messages[0].content.toString().includes("Kentron two-bedroom") ? say("not json at all") : standIn(call)), async () => { checks.startRun(homes); await waitForRun(); });
  const after = store.readStore();
  check("checker: an unreadable answer -> 'did not run', never 'checked'", store.statusOf(store.getCheck(after, 901)) === "review" && store.reasonsOf(store.getCheck(after, 901))[0].kind === "not_run" && store.checkedOnOf(store.getCheck(after, 901)) === undefined);
  check("checker: the failed question is counted", after.runs.at(-1).failedCalls === 1);

  // The key is refused: the run stops and saves nothing.
  const beforeBad = fs.readFileSync(store.storeFile(), "utf8");
  const badRun = await withFetch(() => ({ status: 401, json: { error: { type: "authentication_error", message: "no" } } }), async () => { checks.startRun(homes); return waitForRun(); });
  check("checker: a refused key stops the run with a plain message", typeof badRun.result.error === "string" && badRun.result.error.length > 0 && badRun.calls.length <= 3);
  check("checker: ...and the saved results are untouched", fs.readFileSync(store.storeFile(), "utf8") === beforeBad);

  // The limit per run: test homes first.
  const many = [...PROPERTIES, ...PROPERTIES.map((p) => ({ ...p, id: p.id + 100 })), ...homes];
  const big = await withFetch(standIn, async () => { const st = checks.startRun(many); await waitForRun(); return st; });
  const bigStore = store.readStore();
  check("checker: at most 30 homes a run, the test homes first", bigStore.runs.at(-1).homes === checks.MAX_HOMES && homes.every((h) => bigStore.homes[String(h.id)]?.checkedAt === bigStore.runs.at(-1).at) && many.length > checks.MAX_HOMES);
}

// ── 8. Telegram, with a stand-in for Telegram and for the AI ─────────────────
{
  const home = fx.FIXTURE_HOMES[0];
  const other = fx.FIXTURE_HOMES[1];
  const third = fx.FIXTURE_HOMES[2];
  check("telegram: no token -> 'not connected', nothing sent", telegram.telegramConfigured() === false && (await telegram.sendStillFree(home)).ok === false);
  check("telegram: no token -> replies are not read", (await telegram.readReplies("2026-12-07")).ok === false);

  process.env.TELEGRAM_BOT_TOKEN = "stand-in-token";
  process.env.TELEGRAM_CHAT_ID = "5550001";
  const mine = { id: 5550001 };

  let nextMessage = 700;
  const sent = await withFetch(() => ({ json: { ok: true, result: { message_id: nextMessage++ } } }), async () => [await telegram.sendStillFree(home), await telegram.sendStillFree(other), await telegram.sendStillFree(third)]);
  const q = sent.calls[0].body;
  check("telegram: the question goes to the one chat with three buttons", sent.result.every((r) => r.ok) && q.chat_id === "5550001" && eq(q.reply_markup.inline_keyboard[0].map((b) => b.callback_data), [`free:${home.id}`, `notfree:${home.id}`, `other:${home.id}`]));
  check("telegram: the question names the home and its price", q.text.includes(`#${home.id}`) && q.text.includes(home.title) && q.text.includes("$165,000"));
  check("telegram: the question is remembered", store.getCheck(store.readStore(), home.id).asked?.messageId === 700);

  const updates = [
    { update_id: 10, callback_query: { id: "c1", data: `free:${home.id}`, message: { message_id: 700, chat: mine } } },
    { update_id: 11, callback_query: { id: "c2", data: `notfree:${other.id}`, message: { message_id: 701, chat: mine } } },
    { update_id: 12, callback_query: { id: "c3", data: `notfree:${home.id}`, message: { message_id: 700, chat: { id: 999 } } } },
    { update_id: 13, message: { message_id: 800, chat: { id: 999 }, text: "not free", reply_to_message: { message_id: 700 } } },
    { update_id: 14, message: { message_id: 801, chat: mine, text: "/start" } },
    { update_id: 15, message: { message_id: 802, chat: mine, text: "վարձով է մինչև մարտ", reply_to_message: { message_id: 702 } } },
    { update_id: 16, message: { message_id: 803, chat: mine, text: "hello there", reply_to_message: { message_id: 12345 } } },
  ];
  const read = await withFetch(
    (call) => {
      if (call.url.includes("/getUpdates")) return { json: { ok: true, result: updates } };
      if (call.url.includes("/answerCallbackQuery")) return { json: { ok: true, result: true } };
      if (call.url.endsWith("/v1/messages")) return say(JSON.stringify({ state: "free_from", free_from: "2027-03-01" }));
      return { status: 500, json: {} };
    },
    () => telegram.readReplies("2026-12-07"),
  );
  const s = store.readStore();
  const r = read.result;
  check("telegram: replies are read", r.ok && r.updates === 7 && r.buttons === 2 && r.texts === 1, JSON.stringify(r));
  check("telegram: 'Yes, free' is saved for its home", s.homes[String(home.id)].availability?.state === "free" && s.homes[String(home.id)].availability.via === "button");
  check("telegram: 'No' hides its home", store.isHidden(store.getCheck(s, other.id)));
  check("telegram: updates from any other chat are ignored", r.ok && r.ignored === 2 && s.homes[String(home.id)].availability.state === "free");
  const av = s.homes[String(third.id)].availability;
  check("telegram: a written reply is read by the AI and kept with the agent's words", av?.state === "free_from" && av.from === "2027-03-01" && av.via === "text" && av.said === "վարձով է մինչև մարտ");
  check("telegram: a reply that fits no question changes nothing", r.ok && r.unmatched === 1);
  check("telegram: the place in Telegram's queue is remembered", s.telegram.offset === 17);
  const getCall = read.calls.find((c) => c.url.includes("/getUpdates"));
  check("telegram: the agent's words reach the AI, the bot token does not", read.calls.filter((c) => c.url.endsWith("/v1/messages")).every((c) => !JSON.stringify(c.body).includes("stand-in-token")) && getCall.url.includes("stand-in-token"));

  // "Other", then plain words without using Reply.
  const otherFlow = await withFetch(
    (call, n) => {
      if (call.url.includes("/getUpdates")) return { json: { ok: true, result: [
        { update_id: 17, callback_query: { id: "c4", data: `other:${home.id}`, message: { message_id: 700, chat: mine } } },
        { update_id: 18, message: { message_id: 804, chat: mine, text: "продано на прошлой неделе" } },
      ] } };
      if (call.url.includes("/answerCallbackQuery")) return { json: { ok: true, result: true } };
      return say(JSON.stringify({ state: "not_free", free_from: null }));
    },
    () => telegram.readReplies("2026-12-07"),
  );
  const s2 = store.readStore();
  check("telegram: 'Other' then plain words lands on the right home", otherFlow.result.ok && s2.homes[String(home.id)].availability.state === "not_free" && s2.homes[String(home.id)].availability.said === "продано на прошлой неделе" && s2.telegram.awaiting === undefined);
  check("telegram: only new replies are asked for next time", otherFlow.calls[0].body.offset === 17);

  // The AI is off: the words are kept, marked as not read, and a person looks.
  process.env.CHAT_ENABLED = "false";
  const unreadFlow = await withFetch(
    (call) => (call.url.includes("/getUpdates") ? { json: { ok: true, result: [{ update_id: 19, message: { message_id: 805, chat: mine, text: "maybe next month", reply_to_message: { message_id: 701 } } }] } } : { status: 500, json: {} }),
    () => telegram.readReplies("2026-12-07"),
  );
  const un = store.readStore().homes[String(other.id)];
  check("telegram: AI off -> the words are kept unread for a person, no AI request", unreadFlow.result.ok && unreadFlow.result.unread === 1 && un.availability.unread === true && store.statusOf(un) === "review" && unreadFlow.calls.length === 1);
  process.env.CHAT_ENABLED = "true";

  const hook = await withFetch(() => ({ status: 409, json: { ok: false, description: "Conflict: can't use getUpdates method while webhook is active" } }), () => telegram.readReplies("2026-12-07"));
  check("telegram: a bot with a webhook gives a plain message", hook.result.ok === false && /webhook/i.test(hook.result.message));
  const badToken = await withFetch(() => ({ status: 401, json: { ok: false, description: "Unauthorized" } }), () => telegram.sendStillFree(home));
  check("telegram: a wrong token gives a plain message without the token", badToken.result.ok === false && !badToken.result.message.includes("stand-in-token"));
  const down = await (async () => { const before = globalThis.fetch; globalThis.fetch = async (u) => { throw new Error("connect failed to " + u); }; try { return await telegram.sendStillFree(home); } finally { globalThis.fetch = before; } })();
  check("telegram: when it cannot be reached, the error never carries the token", down.ok === false && !down.message.includes("stand-in-token"));
}

process.chdir(ROOT);
fs.rmSync(tmp, { recursive: true, force: true });
globalThis.fetch = realFetch;

console.log(`\nlogic-check: ${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("  FAILED: " + f);
process.exit(failures.length ? 1 : 0);

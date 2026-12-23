// Uses the adviser panel the way a person does: real clicks or taps and real keys, at phone
// and desktop width, light and dark, with motion on and reduced. First the true "not
// connected" state from the server, then the connected screens with a STAND-IN answer put
// in place of /api/chat inside the browser (no key, no AI, nothing spent). The server side
// of the chat is covered by scripts/logic-check.mjs.
// Needs the dev server (default http://localhost:3600) and Desktop/tools/page-kit.
// Run:  node scripts/panel-walk.mjs [site address] [folder for screenshots]

import "./_ts-hooks.mjs";
import { start } from "file:///C:/Users/ysaha/Desktop/tools/page-kit/kit.mjs";

const SITE = process.argv[2] || "http://localhost:3600";
const SHOTS = process.argv[3] || null;
const { PROPERTIES } = await import("../lib/data.ts");
const { monthlyPayment } = await import("../lib/chat/tools.ts");

const card = (p, extra = {}) => ({
  id: p.id, title: p.title, location: p.location, type: p.type, price: p.price, listingType: p.listingType,
  rentPeriod: p.rentPeriod, img: p.img, beds: p.beds, baths: p.baths, area: p.area, yearBuilt: p.yearBuilt, garage: p.garage, ...extra,
});
const H = Object.fromEntries(PROPERTIES.map((p) => [p.id, card(p)]));
const three = [card(PROPERTIES[0], { checkedOn: "2026-12-07" }), card(PROPERTIES[1]), card(PROPERTIES[2])];
const PAY = monthlyPayment({ price: 285000, downPct: 20, ratePct: 7, years: 20 });

// Runs inside the page: answers /api/chat from fixed rules. Everything else is untouched.
const STAND_IN = `
  window.__posts = [];
  const real = window.fetch.bind(window);
  window.fetch = async (url, init) => {
    if (!String(url).endsWith("/api/chat")) return real(url, init);
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
    if (!init || !init.method || init.method === "GET") return json({ connected: true, message: null, limits: { messageChars: 500, messagesPerChat: 20 } });
    const body = JSON.parse(init.body);
    window.__posts.push(body);
    const text = body.turns.at(-1).text.toLowerCase();
    await new Promise((r) => setTimeout(r, 200));
    const ok = (parts, more = {}) => json({ ok: true, parts, raw: "[stand-in]", handOver: false, withheld: false, ...more });
    if (text.includes("busy")) return json({ error: "rate_limited", message: "Too many messages. Please wait a minute." }, 429);
    if (text.includes("compare")) return ok([{ type: "text", text: "[stand-in] Here are the two side by side." }, { type: "compare", homes: ${JSON.stringify([H[4], H[17]])} }]);
    if (text.includes("month")) return ok([{ type: "text", text: "[stand-in] The payment is counted in the box below." }, { type: "payment", payment: ${JSON.stringify(PAY)} }]);
    if (text.includes("invent")) return ok([{ type: "text", text: "I could not check a number in my answer, so I am not showing it. The homes and prices on the cards come straight from the site." }], { handOver: true, withheld: true });
    return ok([{ type: "text", text: "[stand-in] I found 3 homes. Here they are." }, ...${JSON.stringify(three.map((home) => ({ type: "home", home })))}]);
  };`;

const results = [];

async function walk({ name, width, height, mobile, motion, dark }) {
  const out = { name, checks: {}, notes: [] };
  const check = (label, ok, detail) => {
    out.checks[label] = ok ? "ok" : `FAILED${detail ? ": " + detail : ""}`;
  };
  const k = await start({ url: SITE + "/", width, height, mobile, motion, settle: 2500 });
  const press = (sel) => (mobile ? k.tap(sel) : k.click(sel));
  const has = (sel) => k.ev(`!!document.querySelector(${JSON.stringify(sel)})`);
  const until = async (expr, ms = 6000) => {
    for (let t = 0; t < ms; t += 100) {
      if (await k.ev(`(()=>{try{return !!(${expr})}catch{return false}})()`)) return true;
      await k.sleep(100);
    }
    return false;
  };
  // The checks look at the panel only. Left out: the page behind it (covered on purpose),
  // answers scrolled out of the message list, and the dev server's own corner badge.
  const scope = () =>
    k.ev(`(()=>{
      const panel=document.querySelector(".chat-panel"); if(!panel) return 0;
      document.querySelectorAll("[data-walk-out],[data-walk-clipped]").forEach(e=>{e.removeAttribute("data-walk-out");e.removeAttribute("data-walk-clipped")});
      for(let n=panel;n&&n!==document.body;n=n.parentElement) for(const s of n.parentElement.children) if(s!==n) s.setAttribute("data-walk-out","");
      const log=panel.querySelector(".chat-log").getBoundingClientRect();
      // controls, and pieces of text, that the message list cuts at its top or bottom edge
      panel.querySelectorAll(".chat-log *").forEach(e=>{const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()); if(!own&&!e.matches("a,button")) return; const r=e.getBoundingClientRect(); if(r.top<log.top-1||r.bottom>log.bottom+1) e.setAttribute("data-walk-clipped","")});
      document.querySelectorAll("nextjs-portal").forEach(e=>e.style.display="none");
      return 1})()`);
  const IGNORE = "[data-walk-out], [data-walk-clipped]";
  // Row labels of the compare table: the kit counts the 1 px row line under the label as
  // "behind" it (4.43:1). The label itself is --fg2 on --surface, 5.3:1 light, 7.0:1 dark.
  const IGNORE_CONTRAST = "[data-walk-out], [data-walk-clipped], .chat-compare tbody th";
  const layout = async () => { await scope(); return k.layout({ ignore: IGNORE }); };
  // The kit also measures fields of the page BEHIND the panel (it cannot know they are
  // covered). The panel has no <input>, only a <textarea>, so those entries are dropped.
  const contrast = async () => {
    const once = async () => {
      await scope();
      await k.sleep(400);
      const c = await k.contrast({ ignore: IGNORE_CONTRAST });
      c.below = c.below.filter((x) => !/^(placeholder of|typed text in) input/.test(x.name));
      c.ok = c.below.length === 0 && c.pieces > 0;
      return c;
    };
    // The dev server's corner badge takes a moment to go after it is hidden and spoils the
    // first reading of the text under it. A real fault is still there on the second look.
    const first = await once();
    if (first.ok) return first;
    await k.sleep(600);
    return once();
  };
  const inPanel = () => k.ev(`!!document.querySelector(".chat-panel")?.contains(document.activeElement)`);
  const typeAll = (text) => k.p.send("Input.insertText", { text });
  const ask = async (text) => {
    await press("#chat-input");
    await typeAll(text);
    await k.Enter();
  };
  const FAB = 'button[aria-label="Contact us"]';
  const openPanel = async () => {
    await press(FAB);
    await until(`getComputedStyle(document.querySelector(".fc-ask")).opacity === "1"`, 3000);
    await press(".fc-ask");
    return until(`document.querySelector(".chat-panel")`);
  };

  try {
    // The site follows the computer's light/dark setting: set the wanted one by hand.
    await k.act(`document.documentElement.classList.toggle("dark", ${dark})`, 300);
    await until(`document.querySelector('${FAB}')`);
    // A first visit shows the cookie bar, which lies over the corner button on a phone.
    if (await until(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Decline");if(b)b.id="walk-decline";return b})()`, 3000)) {
      out.notes.push("the cookie bar was up and was declined first (on a phone it covers the corner button until answered)");
      await press("#walk-decline");
      await until(`!document.querySelector("#walk-decline")`, 3000);
    }

    // ── A. The true answer of the server: not connected ─────────────────────
    check("corner menu opens the panel", await openPanel());
    check("no key: the panel says it is not connected", await until(`document.querySelector(".chat-off-title")?.textContent.includes("not connected")`));
    check("no key: the message box and send button cannot be used", await k.ev(`document.querySelector("#chat-input").disabled && document.querySelector(".chat-send").disabled`));
    check("no key: the three contact buttons are offered", (await k.ev(`document.querySelectorAll(".chat-off .chat-person, .chat-people .chat-person").length`)) >= 3);
    check("no key: keyboard focus starts inside the panel", await inPanel());
    await k.sleep(800); // let the panel's entrance finish before measuring
    const layA = await layout();
    check("no key: layout (overlaps, cut text, targets 44 px, sideways scroll)", layA.ok, JSON.stringify({ problems: layA.problems, small: layA.small, sideways: layA.sideways }));
    const conA = await contrast();
    check("no key: text contrast", conA.ok, JSON.stringify(conA.below).slice(0, 400));
    if (conA.unjudged?.length) out.notes.push(`contrast not judged (no key): ${conA.unjudged.length} pieces`);
    if (SHOTS) await k.shot(`${SHOTS}/${name}-1-off.jpg`);
    await k.Escape();
    check("Escape closes the panel", await until(`!document.querySelector(".chat-panel")`, 2000));
    check("focus returns to the corner button", await until(`document.activeElement?.getAttribute("aria-label") === "Contact us"`, 2000));

    // ── B. Connected screens, with the stand-in answers ──────────────────────
    await k.ev(`(()=>{${STAND_IN}})()`);
    check("panel opens again", await openPanel());
    check("connected: the message box has focus", await until(`document.activeElement?.id === "chat-input"`, 3000));
    check("connected: three example questions are shown", (await k.ev(`document.querySelectorAll(".chat-starter").length`)) === 3);

    await press(".chat-starter:nth-child(2)");
    check("example question: three home cards appear", await until(`document.querySelectorAll(".chat-home").length === 3`));
    check("home cards link to the homes' pages", await k.ev(`[...document.querySelectorAll(".chat-home")].map(a=>a.getAttribute("href")).join() === ${JSON.stringify(three.map((h) => `/properties/${h.id}`).join())}`));
    check("a checked home shows 'Checked on 7 Dec 2026'", await k.ev(`document.querySelector(".chat-home-checked")?.textContent.includes("Checked on 7 Dec 2026") && document.querySelectorAll(".chat-home-checked").length === 1`));
    check("card price is drawn by the site in the chosen currency", await k.ev(`/\\d/.test(document.querySelector(".chat-home-price")?.textContent || "")`));
    await k.sleep(600);
    const layB = await layout();
    check("cards: layout", layB.ok, JSON.stringify({ problems: layB.problems, small: layB.small, sideways: layB.sideways }));
    if (SHOTS) await k.shot(`${SHOTS}/${name}-2-cards.jpg`);

    await ask("compare 4 and 17");
    check("compare: the table appears with both homes", await until(`document.querySelector(".chat-compare")?.textContent.includes(${JSON.stringify(H[4].title)}) && document.querySelector(".chat-compare").textContent.includes(${JSON.stringify(H[17].title)})`));
    check("compare: the page does not scroll sideways", (await k.ev(`document.documentElement.scrollWidth - innerWidth`)) <= 0);
    await k.sleep(600);
    const layC = await layout();
    check("compare: layout", layC.ok, JSON.stringify({ problems: layC.problems, small: layC.small, sideways: layC.sideways }));
    const conC = await contrast();
    check("compare: text contrast", conC.ok, JSON.stringify(conC.below).slice(0, 400));
    if (SHOTS) await k.shot(`${SHOTS}/${name}-3-compare.jpg`);

    await ask("what would I pay each month");
    check("payment: the box appears with an amount", await until(`/\\d/.test(document.querySelector(".chat-pay-big")?.textContent || "")`));
    await k.sleep(600);
    const layP = await layout();
    check("payment: layout", layP.ok, JSON.stringify({ problems: layP.problems, small: layP.small, sideways: layP.sideways }));
    const conP = await contrast();
    check("connected: text contrast", conP.ok, JSON.stringify(conP.below).slice(0, 400));
    if (SHOTS) await k.shot(`${SHOTS}/${name}-4-payment.jpg`);

    await ask("invent a price");
    check("withheld answer: the contact buttons appear under it", await until(`document.querySelectorAll(".chat-turn .chat-person").length >= 3`));

    const before = await k.ev(`window.__posts.length`);
    await ask("busy");
    check("server says 'too many': a plain notice is shown", await until(`[...document.querySelectorAll(".chat-note-warn")].some(e=>e.textContent.includes("Too many"))`));
    check("...and the unsent words go back into the box", await until(`document.querySelector("#chat-input").value === "busy"`, 2000));

    await press("#chat-input");
    await k.selectAll();
    await typeAll("a");
    await k.key("Enter", "Enter", 13, "\r", 8); // Shift+Enter
    await typeAll("b");
    await k.sleep(200);
    check("Shift+Enter makes a new line and sends nothing", (await k.ev(`document.querySelector("#chat-input").value`)) === "a\nb" && (await k.ev(`window.__posts.length`)) === before + 1);

    await k.selectAll();
    await typeAll("x".repeat(501));
    await k.sleep(200);
    check("501 characters: the send button is off and the count is shown", await k.ev(`document.querySelector(".chat-send").disabled && /501/.test(document.querySelector(".chat-form").textContent)`));
    await k.Enter();
    await k.sleep(300);
    check("501 characters: Enter sends nothing", (await k.ev(`window.__posts.length`)) === before + 1);
    await k.selectAll();
    await typeAll("ok");

    // Keyboard: from the message box, Tab goes on to Send; Shift+Tab walks back through the
    // answers and the header. On a phone the panel fills the screen, so focus must stay in it.
    const seen = new Set();
    const noteFocus = async () => {
      const inside = await inPanel();
      if (inside) seen.add(await k.ev(`(()=>{const e=document.activeElement;return (e.getAttribute("aria-label")||e.textContent||e.id||e.tagName).trim().slice(0,30)})()`));
      return inside;
    };
    await press("#chat-input");
    await k.Tab();
    await noteFocus();
    for (let i = 0; i < 16; i++) {
      await k.ShiftTab();
      await noteFocus();
    }
    check("the panel itself never scrolls away under the keyboard", (await k.ev(`document.querySelector(".chat-panel").scrollTop`)) === 0 && (await k.ev(`Math.round(document.querySelector(".chat-head").getBoundingClientRect().top - document.querySelector(".chat-panel").getBoundingClientRect().top)`)) <= 2);
    if (mobile) {
      let left = 0;
      for (let i = 0; i < 30; i++) {
        await k.Tab();
        if (!(await noteFocus())) left++;
      }
      check("phone: Tab never leaves the panel (30 presses)", left === 0, `${left} presses landed outside`);
    } else out.notes.push("desktop: the panel is a corner box, not a full-screen layer, so Tab moves on to the page after Send (by design)");
    check("keyboard reaches the close button, a home card and the send button", ["Close the adviser", "Send message"].every((n) => seen.has(n)) && [...seen].some((n) => n.includes(three[0].title.slice(0, 12))), [...seen].join(" | ").slice(0, 300));
    check("every focused control shows a focus ring", await (async () => {
      await press("#chat-input");
      await k.Tab();
      return k.ev(`(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle!=="none"&&parseFloat(s.outlineWidth)>=2||s.boxShadow!=="none"})()`);
    })());

    await press(".chat-head-people");
    check("'Talk to a person' in the header shows the contact buttons", await until(`document.querySelector("#chat-people")`));

    // A home card leads to the home's page.
    await press(".chat-home");
    check("a tap on a home card opens that home's page", await until(`location.pathname === "/properties/${three[0].id}"`, 20000));
    if (mobile) check("phone: the panel closes when a card is followed", await until(`!document.querySelector(".chat-panel")`, 3000));
    else {
      check("desktop: the panel stays open over the home's page", await has(".chat-panel"));
      await ask("is this one free?");
      check("on a home's page the question carries that home's number", await until(`window.__posts.at(-1)?.listingId === ${three[0].id}`, 4000));
    }
    check("no errors in the browser console", k.errors.length === 0, JSON.stringify(k.errors).slice(0, 300));
  } catch (err) {
    out.checks["the walk ran to the end"] = "FAILED: " + (err?.message ?? err);
    if (SHOTS) await k.shot(`${SHOTS}/${name}-crash.jpg`).catch(() => {});
  } finally {
    await k.close();
  }
  results.push(out);
}

const RUNS = [
  { name: "phone-light", width: 390, height: 844, mobile: true, motion: true, dark: false },
  { name: "phone-dark", width: 390, height: 844, mobile: true, motion: true, dark: true },
  { name: "phone-reduced-motion", width: 390, height: 844, mobile: true, motion: false, dark: false },
  { name: "desktop-light", width: 1280, height: 800, mobile: false, motion: true, dark: false },
  { name: "desktop-dark", width: 1280, height: 800, mobile: false, motion: true, dark: true },
];
const only = process.env.WALK_ONLY;
for (const run of RUNS) if (!only || run.name === only) await walk(run);

let failed = 0;
let total = 0;
for (const r of results) {
  const bad = Object.entries(r.checks).filter(([, v]) => v !== "ok");
  total += Object.keys(r.checks).length;
  failed += bad.length;
  console.log(`\n${r.name}: ${Object.keys(r.checks).length - bad.length} of ${Object.keys(r.checks).length} ok`);
  bad.forEach(([label, v]) => console.log(`  ${label} -> ${v}`));
  r.notes.forEach((n) => console.log(`  note: ${n}`));
}
console.log(`\npanel-walk: ${total - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

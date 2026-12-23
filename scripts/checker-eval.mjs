// Scores the listing checker on the test homes: which planted problems it found, which it
// missed, and which good homes it flagged by mistake. It only READS the checker's saved
// results (.data/listing-checks.json) and the right answers (lib/checker/fixtures.expected.json):
// no request to the AI, nothing spent.
// Before it: set CHECK_FIXTURES=true, open Admin > Listing check, press "Check all homes".
// Run:  node scripts/checker-eval.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const storeFile = path.join(ROOT, ".data", "listing-checks.json");
const expected = JSON.parse(fs.readFileSync(path.join(ROOT, "lib", "checker", "fixtures.expected.json"), "utf8")).homes;

if (!fs.existsSync(storeFile)) {
  console.log("No saved results yet (.data/listing-checks.json is missing). Run \"Check all homes\" in the admin first. Nothing to score.");
  process.exit(2);
}
const store = JSON.parse(fs.readFileSync(storeFile, "utf8"));
const lastRun = store.runs?.at(-1) ?? null;

let planted = 0, found = 0, missed = 0, goodHomes = 0, wronglyFlagged = 0, extras = 0, notRun = 0, unchecked = 0;
const rows = [];
for (const [id, want] of Object.entries(expected)) {
  const check = store.homes?.[id];
  if (!check?.checkedAt) {
    unchecked++;
    rows.push({ id, what: want.what, result: "NOT CHECKED YET", detail: "" });
    continue;
  }
  const reasons = check.reasons ?? [];
  const failed = reasons.filter((r) => r.kind === "not_run");
  const real = reasons.filter((r) => r.kind !== "not_run" && r.kind !== "availability");
  notRun += failed.length;
  const hit = want.planted.filter((p) => real.some((r) => r.key.startsWith(p)));
  const miss = want.planted.filter((p) => !real.some((r) => r.key.startsWith(p)));
  const other = real.filter((r) => !want.planted.some((p) => r.key.startsWith(p)));
  planted += want.planted.length;
  found += hit.length;
  missed += miss.length;
  let result;
  if (want.planted.length === 0) {
    goodHomes++;
    if (other.length) wronglyFlagged++;
    result = other.length ? "WRONGLY FLAGGED" : "ok (left alone)";
  } else {
    extras += other.length;
    result = miss.length ? "MISSED" : "found";
  }
  const detail = [
    ...other.map((r) => `${want.planted.length ? "extra" : "wrong flag"}: ${r.text}`),
    ...failed.map((r) => `did not run: ${r.text}`),
  ].join(" | ");
  rows.push({ id, what: want.what, result, detail });
}

const others = Object.values(store.homes ?? {})
  .filter((c) => !expected[String(c.id)] && (c.reasons ?? []).some((r) => r.kind !== "availability"))
  .map((c) => `- #${c.id}: ${c.reasons.filter((r) => r.kind !== "availability").map((r) => r.text).join(" | ")}`);

const day = new Date().toISOString().slice(0, 10);
const lines = [
  `# Listing checker: score on the test homes, ${day}`,
  "",
  lastRun
    ? `Last run: ${lastRun.at}, model ${lastRun.model}, ${lastRun.homes} homes, ${lastRun.pairs} look-alike pairs, ${lastRun.calls} questions (${lastRun.failedCalls} without an answer), ${lastRun.tokensIn} tokens in, ${lastRun.tokensOut} out, estimated cost ${lastRun.costUsd == null ? "not known" : "$" + lastRun.costUsd.toFixed(4)}, ${lastRun.seconds} s.`
    : "No run is recorded in the results file.",
  "",
  `- Planted problems: ${planted}. Found: ${found}. Missed: ${missed}.`,
  `- Good test homes: ${goodHomes}. Wrongly flagged: ${wronglyFlagged}.`,
  `- Extra findings on homes that have a planted problem: ${extras} (listed below; read them, some may be fair).`,
  `- Checks that did not run: ${notRun}. Test homes not checked yet: ${unchecked}.`,
  "",
  "| Home | What was planted | Result | Other findings |",
  "|---|---|---|---|",
  ...rows.map((r) => `| ${r.id} | ${r.what} | ${r.result} | ${r.detail.replace(/\|/g, "/") || ""} |`),
  "",
  "## Findings on the other homes (no right answers on file, so not scored)",
  "",
  ...(others.length ? others : ["None."]),
  "",
];
const file = path.join(ROOT, "research", `CHECKER-EVAL-${day}.md`);
fs.writeFileSync(file, lines.join("\n"), "utf8");
console.log(lines.slice(2, 8).join("\n"));
console.log("");
for (const r of rows) console.log(`${r.id}  ${r.result.padEnd(18)} ${r.what}${r.detail ? "  [" + r.detail + "]" : ""}`);
console.log(`\nReport: ${file}`);
process.exit(missed || wronglyFlagged || notRun || unchecked ? 1 : 0);

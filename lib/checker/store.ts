// The listing checker's memory: one local file, .data/listing-checks.json (ignored
// by git). Laptop demo only: a hosted site has no writable disk, so the real product
// moves this into the database. Server only (uses the file system).

import fs from "node:fs";
import path from "node:path";

export type ReasonKind = "text" | "photo" | "duplicate" | "availability" | "not_run";
/** `key` names the exact finding ("text:bedrooms", "duplicate:904"), so a person's
 *  "Mark as fine" keeps holding for that finding on later runs. */
export type Reason = { key: string; kind: ReasonKind; text: string };

export type AvailabilityState = "free" | "not_free" | "free_from" | "unclear";
export type Availability = {
  state: AvailabilityState;
  /** For "free_from": YYYY-MM-DD when the agent gave a date. */
  from?: string;
  via: "button" | "text";
  /** The agent's own words, for a free-text reply. */
  said?: string;
  /** True when a free-text reply arrived but the AI could not read it (not connected, or it failed). */
  unread?: boolean;
  at: string;
};

export type HomeCheck = {
  id: number;
  /** When the AI checks last ran for this home (ISO time). Absent: never checked. */
  checkedAt?: string;
  /** What the AI found on its last run. Empty after a clean run. */
  reasons: Reason[];
  /** Findings a person marked as fine (their keys), and when. */
  accepted?: string[];
  markedFineAt?: string;
  /** The last "still free?" question sent to the agent. */
  asked?: { messageId: number; at: string };
  /** The agent's last answer. */
  availability?: Availability;
};

export type RunSummary = {
  at: string;
  homes: number;
  pairs: number;
  calls: number;
  failedCalls: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number | null;
  model: string;
  seconds: number;
};

export type Store = {
  version: 1;
  homes: Record<string, HomeCheck>;
  runs: RunSummary[];
  /** offset: the next Telegram update to read. awaiting: the home whose "Other" button was pressed last. */
  telegram: { offset: number; awaiting?: number };
};

export type Status = "ok" | "review" | "not_free" | "unchecked";

const emptyStore = (): Store => ({ version: 1, homes: {}, runs: [], telegram: { offset: 0 } });

export const storeFile = () => path.join(process.cwd(), ".data", "listing-checks.json");

export function readStore(): Store {
  try {
    const raw = JSON.parse(fs.readFileSync(storeFile(), "utf8")) as Partial<Store>;
    if (raw && raw.version === 1 && raw.homes && typeof raw.homes === "object") {
      return { version: 1, homes: raw.homes, runs: raw.runs ?? [], telegram: { offset: raw.telegram?.offset ?? 0, awaiting: raw.telegram?.awaiting } };
    }
  } catch {
    // No file yet, or it cannot be read: start empty. Nothing is "checked" then.
  }
  return emptyStore();
}

export function writeStore(store: Store) {
  const file = storeFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Write beside the file, then swap, so a crash never leaves half a file.
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmp, file);
}

export const getCheck = (store: Store, id: number): HomeCheck => store.homes[String(id)] ?? { id, reasons: [] };

export function putCheck(store: Store, check: HomeCheck) {
  store.homes[String(check.id)] = check;
}

/** The agent's answer as a finding, when it needs a person's eye. */
function availabilityReason(a: Availability | undefined): Reason | null {
  if (!a || a.state === "free") return null;
  const key = `availability:${a.state}:${a.at}`;
  const said = a.said ? `: "${a.said}"` : ".";
  if (a.state === "not_free") return { key, kind: "availability", text: `The agent says it is not free${said}` };
  if (a.state === "free_from") {
    return { key, kind: "availability", text: `The agent says it is free from ${a.from ?? "a later date"}${said}` };
  }
  if (a.unread) return { key, kind: "availability", text: `The agent replied in words and the AI did not read it${said}` };
  return { key, kind: "availability", text: `The agent's reply was not clear${said}` };
}

/** Everything a person should still look at for this home, in plain words. */
export function reasonsOf(c: HomeCheck): Reason[] {
  const accepted = new Set(c.accepted ?? []);
  const all = [...c.reasons];
  const a = availabilityReason(c.availability);
  if (a) (c.availability?.state === "not_free" ? all.unshift(a) : all.push(a));
  // A check that did not run can never be waved through: only a new run clears it.
  return all.filter((r) => r.kind === "not_run" || !accepted.has(r.key));
}

/** True when "Mark as fine" would change something (there is a finding a person may accept). */
export const canMarkFine = (c: HomeCheck) => reasonsOf(c).some((r) => r.kind !== "not_run");

/**
 * The one status the admin sees.
 * - not_free: the agent said the home is taken (and nobody overruled that).
 * - review ("check this"): the AI found something, a check did not run, or the
 *   agent's answer needs a person (free from a date, or unclear).
 * - ok: checked with nothing left to look at (clean, or a person marked it as fine).
 * - unchecked: the AI has not looked at it yet.
 */
export function statusOf(c: HomeCheck): Status {
  const open = reasonsOf(c);
  if (open.some((r) => r.kind === "availability" && c.availability?.state === "not_free")) return "not_free";
  if (open.length > 0) return "review";
  return c.checkedAt ? "ok" : "unchecked";
}

/** "Mark as fine": a person accepts every finding that is open right now. */
export function markFine(c: HomeCheck, now: string): HomeCheck {
  const open = reasonsOf(c).filter((r) => r.kind !== "not_run");
  const keys = new Set([...(c.accepted ?? []), ...open.map((r) => r.key)]);
  return { ...c, accepted: [...keys], markedFineAt: now };
}

/** The date shown to visitors as "Checked on", or undefined when there is nothing to show. */
export function checkedOnOf(c: HomeCheck): string | undefined {
  if (statusOf(c) !== "ok" || !c.checkedAt) return undefined;
  const when = c.markedFineAt && c.markedFineAt > c.checkedAt ? c.markedFineAt : c.checkedAt;
  return when.slice(0, 10);
}

export const isHidden = (c: HomeCheck) => statusOf(c) === "not_free";

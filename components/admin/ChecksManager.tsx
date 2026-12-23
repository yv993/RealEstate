"use client";

import { useCallback, useEffect, useRef, useState, CSSProperties } from "react";
import Image from "next/image";
import { Loader2, ScanSearch, MessagesSquare, Check, Send } from "lucide-react";
import { formatDay } from "@/lib/checker/date";

type Status = "ok" | "review" | "not_free" | "unchecked";

type HomeRow = {
  id: number;
  title: string;
  location: string;
  img: string;
  test: boolean;
  status: Status;
  reasons: { key: string; kind: string; text: string }[];
  canMarkFine: boolean;
  checkedAt: string | null;
  markedFineAt: string | null;
  askedAt: string | null;
  answer: { state: "free" | "not_free" | "free_from" | "unclear"; from: string | null; at: string } | null;
};

type Snapshot = {
  ai: { connected: boolean; reason: string | null; model: string };
  telegram: { connected: boolean; reason: string | null };
  fixtures: boolean;
  maxHomes: number;
  run: { running: boolean; done: number; total: number; error?: string; finishedAt?: string };
  lastRun: {
    at: string; homes: number; pairs: number; calls: number; failedCalls: number;
    tokensIn: number; tokensOut: number; costUsd: number | null; model: string; seconds: number;
  } | null;
  homes: HomeRow[];
  message?: string;
  failed?: boolean;
};

const STATUS: Record<Status, { label: string; dot: string }> = {
  not_free: { label: "Not free", dot: "#C0392B" },
  review: { label: "Check this", dot: "var(--accent)" },
  unchecked: { label: "Not checked yet", dot: "var(--fg2)" },
  ok: { label: "OK", dot: "var(--success)" },
};
const ORDER: Status[] = ["not_free", "review", "unchecked", "ok"];

const ANSWER: Record<NonNullable<HomeRow["answer"]>["state"], string> = {
  free: "free",
  not_free: "not free",
  free_from: "free from a later date",
  unclear: "not clear",
};

const day = (iso: string | null) => (iso ? formatDay(iso.slice(0, 10)) : "");

export function ChecksManager() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const firstLoad = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/checks", { cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 401 ? "Please sign in again." : "The listing check could not be loaded.");
      setData((await res.json()) as Snapshot);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The listing check could not be loaded.");
    }
  }, []);

  const act = useCallback(async (key: string, body: Record<string, unknown>, quiet = false) => {
    setBusy(key);
    if (!quiet) setNote(null);
    try {
      const res = await fetch("/api/admin/checks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as (Snapshot & { error?: string }) | null;
      if (json?.homes) setData(json);
      const text = json?.message || json?.error || (res.ok ? "" : "That did not work. Try again.");
      // A quiet call (the automatic read on opening) only speaks up when it found something.
      if (text && !(quiet && (json?.failed || text === "No new replies."))) setNote({ text, bad: !res.ok });
    } catch {
      if (!quiet) setNote({ text: "The server could not be reached. Try again.", bad: true });
    } finally {
      setBusy(null);
    }
  }, []);

  // On opening: show the list, then pick up any new Telegram replies once.
  useEffect(() => {
    if (!firstLoad.current) return;
    firstLoad.current = false;
    (async () => {
      await load();
    })();
  }, [load]);

  const telegramOn = data?.telegram.connected ?? false;
  const autoRead = useRef(false);
  useEffect(() => {
    if (telegramOn && !autoRead.current) {
      autoRead.current = true;
      act("read", { action: "read_replies" }, true);
    }
  }, [telegramOn, act]);

  // While a check runs, look again every two seconds.
  const running = data?.run.running ?? false;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [running, load]);

  if (error && !data) return <div style={styles.errorBox} role="alert">{error}</div>;
  if (!data) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: "var(--fg2)" }}>
        <Loader2 size={22} className="spin" />
      </div>
    );
  }

  const counts = ORDER.map((s) => ({ s, n: data.homes.filter((h) => h.status === s).length })).filter((c) => c.n > 0);
  const homes = [...data.homes].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.id - b.id);
  const over = data.homes.length > data.maxHomes;
  const run = data.lastRun;

  return (
    <div>
      <div style={styles.head}>
        <div style={{ minWidth: 0 }}>
          <h1 className="h-section" style={{ fontSize: 26 }}>
            Listing check
          </h1>
          <p className="t-meta" style={{ marginTop: 4, maxWidth: 620 }}>
            The AI reads each home: the text against the facts, the photos against the text, and whether the same home is
            listed twice. You have the last word: &ldquo;Mark as fine&rdquo; overrules it.
          </p>
        </div>
        <div style={styles.actions}>
          <button
            className="btn btn-primary btn-pill"
            style={styles.btn}
            onClick={() => act("run", { action: "run" })}
            disabled={!data.ai.connected || running || busy === "run"}
          >
            {running ? <Loader2 size={16} className="spin" /> : <ScanSearch size={16} />}
            {running ? "Checking…" : "Check all homes"}
          </button>
          <button
            className="btn btn-outline btn-pill"
            style={styles.btn}
            onClick={() => act("read", { action: "read_replies" })}
            disabled={!data.telegram.connected || busy === "read"}
          >
            {busy === "read" ? <Loader2 size={16} className="spin" /> : <MessagesSquare size={16} />}
            Read replies
          </button>
        </div>
      </div>

      <div style={styles.facts}>
        <span style={styles.fact}>
          <i style={{ ...styles.dot, background: data.ai.connected ? "var(--success)" : "var(--fg2)" }} />
          {data.ai.connected ? `AI connected (${data.ai.model})` : `AI not connected. ${data.ai.reason ?? ""}`}
        </span>
        <span style={styles.fact}>
          <i style={{ ...styles.dot, background: data.telegram.connected ? "var(--success)" : "var(--fg2)" }} />
          {data.telegram.connected ? "Telegram connected" : data.telegram.reason}
        </span>
        {data.fixtures && <span style={styles.fact}>Test homes are switched on</span>}
      </div>

      {!data.ai.connected && (
        <p style={styles.infoBox}>
          Nothing can be checked until the AI is connected, and no home is shown as checked. Homes checked earlier keep
          their result.
        </p>
      )}

      <div role="status" aria-live="polite" style={{ minHeight: 0 }}>
        {running && (
          <p style={styles.infoBox}>
            Checking: {data.run.done} of {data.run.total} steps done. You can leave this page; the check goes on.
          </p>
        )}
        {!running && data.run.error && (
          <p style={styles.errorBox}>The last check stopped and saved nothing: {data.run.error}</p>
        )}
        {note && <p style={note.bad ? styles.errorBox : styles.infoBox}>{note.text}</p>}
        {error && <p style={styles.errorBox}>{error}</p>}
      </div>

      {run && (
        <p className="t-meta" style={{ margin: "0 0 16px" }}>
          Last check: {day(run.at)}, {run.homes} homes and {run.pairs} look-alike pairs in {run.seconds} s. {run.calls}{" "}
          questions to the AI{run.failedCalls > 0 ? `, ${run.failedCalls} did not get an answer` : ""}. Size:{" "}
          {run.tokensIn.toLocaleString("en-US")} tokens in, {run.tokensOut.toLocaleString("en-US")} out. Estimated cost:{" "}
          {run.costUsd === null ? "not known for this model" : `$${run.costUsd.toFixed(4)}`} ({run.model}).
        </p>
      )}

      <div style={styles.counts}>
        {counts.map(({ s, n }) => (
          <span key={s} style={styles.pill}>
            <i style={{ ...styles.dot, background: STATUS[s].dot }} />
            {n} {STATUS[s].label.toLowerCase()}
          </span>
        ))}
        {over && (
          <span className="t-meta">
            One check covers {data.maxHomes} of the {data.homes.length} homes{data.fixtures ? ", the test homes first" : ""}.
          </span>
        )}
      </div>

      <ul style={styles.list}>
        {homes.map((h) => (
          <li key={h.id} style={styles.row}>
            <div style={styles.thumb}>
              {/^https?:\/\//.test(h.img) && <Image src={h.img} alt="" fill sizes="88px" style={{ objectFit: "cover" }} />}
            </div>
            <div style={styles.body}>
              <div style={styles.titleLine}>
                <strong style={{ fontSize: 15 }}>{h.title}</strong>
                <span style={styles.pill}>
                  <i style={{ ...styles.dot, background: STATUS[h.status].dot }} />
                  {STATUS[h.status].label}
                </span>
              </div>
              <p className="t-meta" style={{ margin: "2px 0 0", fontSize: 13 }}>
                #{h.id} · {h.location}
                {h.test ? " · test home" : ""}
                {h.checkedAt ? ` · checked ${day(h.checkedAt)}` : ""}
                {h.markedFineAt ? ` · marked as fine ${day(h.markedFineAt)}` : ""}
              </p>
              {h.reasons.length > 0 && (
                <ul style={styles.reasons}>
                  {h.reasons.map((r) => (
                    <li key={r.key}>{r.text}</li>
                  ))}
                </ul>
              )}
              {(h.askedAt || h.answer) && (
                <p className="t-meta" style={{ margin: "6px 0 0", fontSize: 13 }}>
                  {h.askedAt ? `Agent asked ${day(h.askedAt)}. ` : ""}
                  {h.answer
                    ? `Answer ${day(h.answer.at)}: ${ANSWER[h.answer.state]}${h.answer.from ? ` (${formatDay(h.answer.from)})` : ""}.`
                    : "No answer yet."}
                </p>
              )}
            </div>
            <div style={styles.rowActions}>
              {h.canMarkFine && (
                <button
                  className="btn btn-outline btn-pill"
                  style={styles.btn}
                  onClick={() => act(`fine-${h.id}`, { action: "mark_fine", id: h.id })}
                  disabled={busy === `fine-${h.id}`}
                  aria-label={`Mark as fine: ${h.title}`}
                >
                  <Check size={16} />
                  Mark as fine
                </button>
              )}
              <button
                className="btn btn-outline btn-pill"
                style={styles.btn}
                onClick={() => act(`ask-${h.id}`, { action: "ask", id: h.id })}
                disabled={!data.telegram.connected || busy === `ask-${h.id}`}
                aria-label={`Ask the agent if it is still free: ${h.title}`}
              >
                {busy === `ask-${h.id}` ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                Still free?
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const box: CSSProperties = { padding: 14, borderRadius: 12, fontSize: 14, margin: "0 0 16px" };

const styles: Record<string, CSSProperties> = {
  head: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 16 },
  actions: { display: "flex", gap: 10, flexWrap: "wrap" },
  btn: { minHeight: 44 },
  facts: { display: "flex", gap: "8px 20px", flexWrap: "wrap", marginBottom: 16, fontSize: 14, color: "var(--fg1)" },
  fact: { display: "inline-flex", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 999, flexShrink: 0, display: "inline-block" },
  infoBox: { ...box, background: "var(--accent-tint)", border: "1px solid var(--border)", color: "var(--fg1)" },
  errorBox: { ...box, background: "rgba(192,57,43,0.08)", border: "1px solid rgba(192,57,43,0.3)", color: "var(--fg1)" },
  counts: { display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 },
  pill: { display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 600, padding: "5px 11px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--fg1)", whiteSpace: "nowrap" },
  list: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 },
  row: { display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-start", padding: 14, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", boxShadow: "var(--shadow-sm)" },
  thumb: { position: "relative", width: 88, height: 66, borderRadius: 10, overflow: "hidden", background: "var(--border)", flexShrink: 0 },
  body: { flex: "1 1 260px", minWidth: 0 },
  titleLine: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" },
  reasons: { margin: "8px 0 0", paddingLeft: 18, fontSize: 14, lineHeight: 1.5, color: "var(--fg1)", display: "grid", gap: 4 },
  rowActions: { display: "flex", gap: 8, flexWrap: "wrap", marginLeft: "auto" },
};

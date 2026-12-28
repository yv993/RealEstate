"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Sparkles, X, ArrowUp, Headset, ShieldCheck, MapPin, CircleAlert } from "lucide-react";
import { PLAIN } from "@/lib/image";
import { popIn } from "@/lib/move";
import { useCurrency } from "@/lib/currency";
import { formatDay } from "@/lib/checker/date";
import type { HomeCard, Part } from "@/lib/chat/reply";
import { CONTACT_ACTIONS } from "./contacts";

// The adviser chat. The model writes only the sentences; home cards, the compare
// table and the payment box are drawn here from data the server took from the
// site's listings. Nothing is saved: the conversation lives in this component.

type Msg =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; parts: Part[]; raw: string; handOver: boolean }
  | { id: number; role: "notice"; text: string };

type Status = "checking" | "connected" | "off";

const MAX_CHARS = 500;
const MAX_MESSAGES = 20;

const INTRO =
  "Hello. Tell me what you are looking for: to buy or to rent, where, your budget, how many bedrooms. You can write in Armenian, Russian or English.";

const STARTERS = [
  "Flats to rent in Kentron up to $1,500",
  "Houses for sale in Dilijan",
  "What would I pay each month for a $285,000 home?",
];

const PHONE = "(max-width: 600px)";

export function ChatPanel({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>("checking");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const nextId = useRef(1);
  const panelRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const userCount = msgs.filter((m) => m.role === "user").length;
  const atLimit = userCount >= MAX_MESSAGES;
  const canType = status === "connected" && !atLimit;

  // Open = it grows out of the round button in the corner.
  useLayoutEffect(() => {
    if (panelRef.current) popIn(panelRef.current);
  }, []);

  // Ask the server whether the adviser is switched on (a yes or no only).
  useEffect(() => {
    let alive = true;
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => alive && setStatus(d?.connected ? "connected" : "off"))
      .catch(() => alive && setStatus("off"));
    return () => {
      alive = false;
    };
  }, []);

  // Focus: the message box when it can be used, else the close button.
  useEffect(() => {
    if (status === "checking") return;
    (status === "connected" ? inputRef.current : closeRef.current)?.focus();
  }, [status]);

  // Escape closes. On a phone the panel fills the screen, so Tab stays inside it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Only when the keyboard is inside the panel: Escape elsewhere (for example in
        // the photo viewer) belongs to that other thing.
        if (panelRef.current?.contains(document.activeElement)) onClose();
        return;
      }
      if (e.key !== "Tab" || !window.matchMedia(PHONE).matches) return;
      const items = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled])'
      );
      if (!items || items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panelRef.current?.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [msgs, sending, showPeople]);

  // The message box grows with the text, up to about four lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 112) + "px";
  }, [draft]);

  const send = useCallback(
    async (textIn: string) => {
      const text = textIn.trim();
      if (!text || sending || !canType) return;
      if (text.length > MAX_CHARS) return;

      const mine: Msg = { id: nextId.current++, role: "user", text };
      const history = [...msgs, mine];
      setMsgs(history);
      setDraft("");
      setSending(true);

      const turns = history
        .filter((m): m is Exclude<Msg, { role: "notice" }> => m.role !== "notice")
        .map((m) => (m.role === "user" ? { role: "user" as const, text: m.text } : { role: "assistant" as const, text: m.raw }));
      const onHome = /^\/properties\/(\d+)$/.exec(pathname ?? "");

      const fail = (message: string, giveBack: boolean) => {
        setMsgs((list) => [
          ...(giveBack ? list.filter((m) => m.id !== mine.id) : list),
          { id: nextId.current++, role: "notice", text: message },
        ]);
        if (giveBack) setDraft(text);
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ turns, ...(onHome ? { listingId: Number(onHome[1]) } : {}) }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          setMsgs((list) => [
            ...list,
            { id: nextId.current++, role: "assistant", parts: data.parts as Part[], raw: String(data.raw ?? ""), handOver: Boolean(data.handOver) },
          ]);
        } else if (data?.error === "not_connected") {
          setStatus("off");
          fail("The adviser is switched off in this demo.", true);
        } else {
          fail(data?.message || "The adviser could not answer just now. Please try again.", true);
        }
      } catch {
        fail("No connection to the adviser. Please check your internet and try again.", true);
      } finally {
        setSending(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [msgs, sending, canType, pathname]
  );

  // On a phone the panel covers the page, so following a home's link closes it.
  const onCardClick = () => {
    if (window.matchMedia(PHONE).matches) onClose();
  };

  const over = draft.length > MAX_CHARS;

  return (
    <div ref={panelRef} className="chat-panel" role="dialog" aria-labelledby="chat-title" aria-describedby="chat-sub">
      <header className="chat-head">
        <span className="chat-chip" aria-hidden>
          <Sparkles size={18} />
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 id="chat-title" className="chat-title">
            Home adviser
          </h2>
          <p id="chat-sub" className="chat-sub">
            Answers from this site&apos;s listings
          </p>
        </div>
        <button
          type="button"
          className="chat-head-btn chat-head-people"
          onClick={() => setShowPeople((v) => !v)}
          aria-label="Talk to a person"
          aria-expanded={showPeople}
          aria-controls="chat-people"
        >
          <Headset size={16} />
          <span>Talk to a person</span>
        </button>
        <button ref={closeRef} type="button" className="chat-head-btn chat-head-close" onClick={onClose} aria-label="Close the adviser">
          <X size={20} />
        </button>
      </header>

      <div ref={logRef} className="chat-log" role="log" aria-live="polite" aria-relevant="additions" tabIndex={-1}>
        {status === "checking" && <p className="chat-note">Connecting…</p>}

        {status === "off" && (
          <div className="chat-off">
            <span className="chat-chip" aria-hidden>
              <CircleAlert size={18} />
            </span>
            <p className="chat-off-title">The adviser is switched off in this demo.</p>
            <p className="chat-off-text">
              When it is on, it answers questions about the homes on this site. For now, use the search and
              filters, or the contact form:
            </p>
            <People onNavigate={onCardClick} />
          </div>
        )}

        {status === "connected" && (
          <>
            <div className="chat-msg chat-msg-ai">{INTRO}</div>
            {userCount === 0 && (
              <div className="chat-starters" aria-label="Example questions">
                {STARTERS.map((s) => (
                  <button key={s} type="button" className="chat-starter" onClick={() => send(s)} disabled={sending}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {msgs.map((m) => {
          if (m.role === "user") {
            return (
              <div key={m.id} className="chat-msg chat-msg-me">
                {m.text}
              </div>
            );
          }
          if (m.role === "notice") {
            return (
              <p key={m.id} className="chat-note chat-note-warn" role="status">
                <CircleAlert size={14} aria-hidden /> {m.text}
              </p>
            );
          }
          return (
            <div key={m.id} className="chat-turn">
              {m.parts.map((part, i) => (
                <PartView key={i} part={part} onCardClick={onCardClick} />
              ))}
              {m.handOver && <People onNavigate={onCardClick} />}
            </div>
          );
        })}

        {sending && (
          <p className="chat-note chat-typing" role="status">
            Looking through the listings
            <span className="chat-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
          </p>
        )}

        {atLimit && !sending && (
          <div className="chat-turn">
            <p className="chat-note chat-note-warn" role="status">
              <CircleAlert size={14} aria-hidden /> This chat has reached its limit of {MAX_MESSAGES} messages.
            </p>
            <People onNavigate={onCardClick} />
          </div>
        )}

        {showPeople && (
          <div id="chat-people" className="chat-turn">
            <People onNavigate={onCardClick} />
          </div>
        )}
      </div>

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <div className="chat-inputrow">
          <label htmlFor="chat-input" className="chat-sr">
            Your message
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            className="chat-input"
            rows={1}
            value={draft}
            maxLength={MAX_CHARS + 50}
            placeholder={status === "off" ? "The adviser is switched off" : atLimit ? "Message limit reached" : "Write your question…"}
            disabled={!canType}
            aria-invalid={over}
            aria-describedby="chat-hint"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(draft);
              }
            }}
          />
          <button type="submit" className="chat-send" disabled={!canType || sending || !draft.trim() || over} aria-label="Send message">
            <ArrowUp size={20} />
          </button>
        </div>
        <p id="chat-hint" className="chat-hint">
          {draft.length >= MAX_CHARS - 100 ? (
            <span className={over ? "chat-over" : undefined}>
              {draft.length} / {MAX_CHARS} characters{over ? ". Please shorten your message." : ""}
            </span>
          ) : (
            "An AI adviser: it can be wrong. Your messages go to an AI service to write the answer; this site does not save them."
          )}
        </p>
      </form>
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────────

function People({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="chat-people">
      <p className="chat-people-title">Talk to a person</p>
      <div className="chat-people-row">
        {CONTACT_ACTIONS.map((a) => (
          <Link key={a.label} href={a.href} className="chat-person" onClick={onNavigate}>
            <a.Icon size={16} />
            {a.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function PartView({ part, onCardClick }: { part: Part; onCardClick: () => void }) {
  if (part.type === "text") return <div className="chat-msg chat-msg-ai">{part.text}</div>;
  if (part.type === "home") return <HomeCardView home={part.home} onClick={onCardClick} />;
  if (part.type === "compare") return <CompareView homes={part.homes} onClick={onCardClick} />;
  return <PaymentView payment={part.payment} />;
}

function PriceText({ home }: { home: HomeCard }) {
  const { format } = useCurrency();
  return (
    <>
      {format(home.price)}
      {home.listingType === "rent" ? ` / ${home.rentPeriod ?? "month"}` : ""}
    </>
  );
}

function HomeCardView({ home, onClick }: { home: HomeCard; onClick: () => void }) {
  return (
    <Link href={`/properties/${home.id}`} className="chat-home" onClick={onClick}>
      <span className="chat-home-img">
        <Image src={home.img} alt="" fill sizes="96px" placeholder={PLAIN} style={{ objectFit: "cover" }} />
      </span>
      <span className="chat-home-body">
        <span className="chat-home-title">{home.title}</span>
        <span className="chat-home-meta">
          <MapPin size={12} aria-hidden /> {home.location}
        </span>
        <span className="chat-home-meta">
          {home.beds} Bd · {home.baths} Ba · {home.area} m² · {home.listingType === "rent" ? "For rent" : "For sale"}
        </span>
        <span className="chat-home-price">
          <PriceText home={home} />
        </span>
        {home.checkedOn && (
          <span className="chat-home-checked">
            <ShieldCheck size={12} aria-hidden /> Checked on {formatDay(home.checkedOn)}
          </span>
        )}
      </span>
    </Link>
  );
}

function CompareView({ homes, onClick }: { homes: HomeCard[]; onClick: () => void }) {
  const rows: { label: string; cell: (h: HomeCard) => React.ReactNode }[] = [
    { label: "Price", cell: (h) => <PriceText home={h} /> },
    { label: "Place", cell: (h) => h.location },
    { label: "Type", cell: (h) => h.type },
    { label: "Bedrooms", cell: (h) => h.beds },
    { label: "Bathrooms", cell: (h) => h.baths },
    { label: "Area", cell: (h) => `${h.area} m²` },
    { label: "Year built", cell: (h) => h.yearBuilt || "not stated" },
    { label: "Garage", cell: (h) => h.garage },
    { label: "Checked on", cell: (h) => formatDay(h.checkedOn) || "not yet" },
  ];
  return (
    <div className="chat-compare" role="group" aria-label="Comparison of homes">
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="chat-sr">Fact</span>
            </th>
            {homes.map((h) => (
              <th key={h.id} scope="col">
                <Link href={`/properties/${h.id}`} onClick={onClick}>
                  {h.title}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              {homes.map((h) => (
                <td key={h.id}>{r.cell(h)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentView({ payment }: { payment: Extract<Part, { type: "payment" }>["payment"] }) {
  const { format } = useCurrency();
  const lines: [string, number][] = [
    ["Loan amount", payment.loan],
    ["Down payment", payment.down],
    ["Total interest", payment.totalInterest],
    ["Total paid", payment.totalCost],
  ];
  return (
    <div className="chat-pay" role="group" aria-label="Monthly payment estimate">
      <p className="chat-pay-label">Estimated monthly payment</p>
      <p className="chat-pay-big">{format(payment.monthly)}</p>
      <dl className="chat-pay-list">
        {lines.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{format(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="chat-pay-note">
        From your numbers: price {format(payment.price)}, {payment.downPct}% down, {payment.ratePct}% a year, {payment.years} years. A rough
        guide, not a loan offer.
      </p>
    </div>
  );
}

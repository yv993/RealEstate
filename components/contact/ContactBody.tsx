"use client";

import { useEffect, useRef, useState, ReactNode, CSSProperties } from "react";
import { Phone, Mail, MapPin, Check, Info, ArrowUpRight } from "lucide-react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import { useToast } from "@/lib/toast";
import { track } from "@/lib/track";
import { SAMPLE_EMAIL, SAMPLE_PHONE } from "@/lib/site";
import { ConceptNote } from "../ConceptNote";
import { Reveal } from "../motion/Reveal";

type FormState = { name: string; email: string; phone: string; interest: string; message: string };

const METHODS = [
  { Icon: Phone, h: "Call us", t: SAMPLE_PHONE, s: "Sample number" },
  { Icon: Mail, h: "Email us", t: SAMPLE_EMAIL, s: "Sample address" },
  { Icon: MapPin, h: "Visit us", t: "Yerevan, Armenia", s: "Sample location" },
];

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^[+()\d\s-]{6,40}$/; // the same rule as the server's (lib/validation.ts)

/** What is wrong with this value, or undefined when it is fine. */
function problem(k: keyof FormState, value: string): string | undefined {
  const v = value.trim();
  if (k === "name" && !v) return "Please enter your name";
  if (k === "email" && !EMAIL.test(v)) return "Enter a valid email, for example name@mail.com";
  if (k === "phone" && v && !PHONE.test(v)) return "Enter a valid phone number, or leave it empty";
  if (k === "message" && !v) return "Tell us a little about what you need";
}

function Field({ label, err, children }: { label: string; err?: string; children: ReactNode }) {
  return (
    <label style={{ display: "block", marginBottom: 16 }}>
      <span style={ctStyles.fieldLabel}>{label}</span>
      {children}
      {err && (
        <span style={ctStyles.err} role="alert">
          {err}
        </span>
      )}
    </label>
  );
}

export function ContactBody() {
  const [form, setForm] = useState<FormState>({ name: "", email: "", phone: "", interest: "Buying", message: "" });
  const [errors, setErrors] = useState<Partial<FormState>>({});
  // "demo": the form was filled in correctly, but this site has nowhere to send it.
  const [sent, setSent] = useState<false | "delivered" | "demo">(false);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const successRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { toast } = useToast();
  const set = (k: keyof FormState, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    // Drop a message as soon as the text is right, while typing.
    if (errors[k] && !problem(k, v)) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  // Validate a single field on blur (ui-ux-pro-max: validate on blur, not only submit).
  // Not when the visitor is on the way to the send button: a message that comes or goes at that
  // moment moves the button from under the pointer and the click is lost. Submit checks everything.
  const onBlur = (k: keyof FormState) => (e: React.FocusEvent) => {
    if ((e.relatedTarget as HTMLButtonElement | null)?.type === "submit") return;
    setErrors((p) => ({ ...p, [k]: problem(k, form[k]) }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    const er: Partial<FormState> = {};
    for (const k of ["name", "email", "phone", "message"] as const) er[k] = problem(k, form[k]);
    setErrors(er);
    const first = (["name", "email", "phone", "message"] as const).find((k) => er[k]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          message: `[${form.interest}] ${form.message}`,
        }),
      });
      if (!res.ok) throw new Error("Request failed");
      const { delivered } = await res.json();
      setSent(delivered ? "delivered" : "demo");
      if (delivered) track("lead_submitted", { source: "contact", interest: form.interest });
    } catch {
      setSubmitError("Your message was not sent. Please try again in a minute.");
      toast("Your message was not sent.", "error");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!sent || !successRef.current) return;
    // The form is gone and the page is shorter: bring the answer into view and read it out.
    successRef.current.focus({ preventScroll: true });
    successRef.current.scrollIntoView({ block: "center", behavior: "auto" });
    if (!prefersReducedMotion()) {
      gsap.fromTo(
        successRef.current.children,
        { opacity: 0, y: 16, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(1.6)", stagger: 0.08 }
      );
    }
  }, [sent]);

  return (
    <section className="contact-section">
      <div className="contact-grid" style={ctStyles.grid}>
        <Reveal style={ctStyles.left} x={-24}>
          <p className="eyebrow">Get in touch</p>
          <h2 className="h-section" style={{ fontSize: 34 }}>
            Let&apos;s find your next address
          </h2>
          <p className="lead" style={{ marginTop: 14 }}>
            Tell us what you&apos;re looking for: to buy or to rent, the place and the budget. No
            pressure, no clutter, just a calm conversation about what&apos;s next.
          </p>
          <div style={ctStyles.methods}>
            {METHODS.map((m) => (
              <div key={m.h} style={ctStyles.method}>
                <span style={ctStyles.mIcon}>
                  <m.Icon size={20} />
                </span>
                <div>
                  <div className="t-label" style={{ color: "var(--fg2)" }}>{m.h}</div>
                  <div style={{ fontSize: 16, fontWeight: 600, margin: "2px 0" }}>{m.t}</div>
                  <div className="t-meta">{m.s}</div>
                </div>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1} style={ctStyles.formCard} x={24}>
          {sent ? (
            <div ref={successRef} style={ctStyles.success} role="status" tabIndex={-1}>
              <span style={{ ...ctStyles.successIcon, ...(sent === "demo" ? ctStyles.demoIcon : {}) }}>
                {sent === "demo" ? <Info size={28} /> : <Check size={28} />}
              </span>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: 26, margin: "18px 0 8px" }}>
                Thank you, {form.name.trim().split(" ")[0]}.
              </h3>
              <p className="t-meta" style={{ maxWidth: 340, margin: "0 auto", lineHeight: 1.6 }}>
                {sent === "demo"
                  ? "This is a concept site, so your message was not sent to anyone and was not saved. On a real agency's site it would reach the agents now."
                  : "Your message has arrived. Tner is a concept project, so no agent will call you about a home."}
              </p>
              <button
                className="btn btn-outline btn-pill"
                style={{ marginTop: 22 }}
                onClick={() => {
                  setSent(false);
                  setForm({ name: "", email: "", phone: "", interest: "Buying", message: "" });
                }}
              >
                Back to the form
              </button>
            </div>
          ) : (
            <form ref={formRef} onSubmit={submit} noValidate>
              <h3 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 14px" }}>Send us a message</h3>
              <ConceptNote style={{ marginBottom: 20 }}>
                Concept project: Tner is not a real agency. You can try the form, but no agent will answer.
              </ConceptNote>
              <Field label="Full name" err={errors.name}>
                <input className="field" style={ctStyles.input} name="name" autoComplete="name" aria-invalid={!!errors.name} value={form.name} placeholder="Your name" onChange={(e) => set("name", e.target.value)} onBlur={onBlur("name")} />
              </Field>
              <div className="ct-row" style={ctStyles.row2}>
                <Field label="Email" err={errors.email}>
                  <input className="field" style={ctStyles.input} type="email" name="email" autoComplete="email" aria-invalid={!!errors.email} value={form.email} placeholder="you@email.com" onChange={(e) => set("email", e.target.value)} onBlur={onBlur("email")} />
                </Field>
                <Field label="Phone (optional)" err={errors.phone}>
                  <input className="field" style={ctStyles.input} type="tel" name="phone" autoComplete="tel" aria-invalid={!!errors.phone} value={form.phone} placeholder="+374 00 000 000" onChange={(e) => set("phone", e.target.value)} onBlur={onBlur("phone")} />
                </Field>
              </div>
              <div role="group" aria-labelledby="ct-interest" style={{ marginBottom: 16 }}>
                <span id="ct-interest" style={ctStyles.fieldLabel}>I&apos;m interested in</span>
                <div style={ctStyles.segs}>
                  {["Buying", "Renting", "Selling", "Just looking"].map((o) => (
                    <button
                      type="button"
                      key={o}
                      aria-pressed={form.interest === o}
                      onClick={() => set("interest", o)}
                      style={{ ...ctStyles.seg, ...(form.interest === o ? ctStyles.segOn : {}) }}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Message" err={errors.message}>
                <textarea
                  className="field"
                  style={{ ...ctStyles.input, minHeight: 110, resize: "vertical", fontFamily: "var(--font-sans)" }}
                  name="message"
                  aria-invalid={!!errors.message}
                  value={form.message}
                  placeholder="What are you looking for?"
                  onChange={(e) => set("message", e.target.value)}
                  onBlur={onBlur("message")}
                />
              </Field>
              {submitError && (
                <span style={{ ...ctStyles.err, marginBottom: 10 }} role="alert">
                  {submitError}
                </span>
              )}
              <button type="submit" disabled={sending} className="btn btn-primary btn-pill" style={{ width: "100%", justifyContent: "center", marginTop: 6, opacity: sending ? 0.7 : 1 }}>
                {sending ? "Sending…" : "Send Message"}
                <ArrowUpRight size={16} />
              </button>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}

const ctStyles: Record<string, CSSProperties> = {
  grid: { display: "grid", gridTemplateColumns: "1fr 1.05fr", gap: 56, alignItems: "start" },
  left: { paddingTop: 6 },
  methods: { display: "flex", flexDirection: "column", gap: 22, marginTop: 34 },
  method: { display: "flex", gap: 16, alignItems: "flex-start" },
  mIcon: { width: 48, height: 48, borderRadius: 12, background: "var(--accent-tint)", color: "var(--accent)", display: "grid", placeItems: "center", flexShrink: 0 },
  formCard: { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: 34, boxShadow: "var(--shadow-md)" },
  fieldLabel: { display: "block", fontSize: 13, fontWeight: 600, color: "var(--fg1)", marginBottom: 7 },
  input: { width: "100%", fontSize: 14.5 },
  row2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 },
  segs: { display: "flex", gap: 8, flexWrap: "wrap" },
  seg: { padding: "9px 15px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--surface)", fontFamily: "var(--font-sans)", fontSize: 13.5, fontWeight: 500, color: "var(--fg2)", cursor: "pointer", transition: "all 200ms var(--ease)" },
  segOn: { background: "var(--accent-tint)", border: "1px solid var(--accent)", color: "var(--accent-hover)" },
  err: { display: "block", fontSize: 12.5, color: "var(--danger)", marginTop: 6 },
  success: { textAlign: "center", padding: "40px 10px", outline: "none" },
  demoIcon: { background: "var(--accent-tint)", color: "var(--accent-hover)" },
  successIcon: { width: 64, height: 64, borderRadius: 999, background: "var(--success)", color: "#fff", display: "inline-grid", placeItems: "center" },
};

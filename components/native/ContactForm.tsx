"use client";

// The contact form: the one way to reach the site's owner. It posts to the
// site's own Worker, which stores the message in its database, and the status
// line under the button says whether the message was stored.
import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

type Strings = ReturnType<typeof uiStringsFor>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ContactForm({
  strings,
  path,
}: {
  strings: Strings;
  path: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [note, setNote] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!EMAIL_RE.test(email)) {
      setState("error");
      setNote(strings.errorEmail);
      return;
    }
    if (message.length < 4) {
      setState("error");
      setNote(strings.errorMessage);
      return;
    }
    setState("sending");
    setNote(null);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          message,
          name: String(data.get("name") ?? "").trim(),
          path,
        }),
      });
      const json = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      if (response.ok && json && json.ok) {
        setState("sent");
        setNote(strings.sentMessage);
        form.reset();
      } else {
        setState("error");
        setNote(strings.sendErrorMessage);
      }
    } catch {
      setState("error");
      setNote(strings.sendErrorMessage);
    }
  }

  return (
    <form className="ss-panel ss-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <div className="ss-form-field">
        <label htmlFor="contact-name">{strings.nameLabel}</label>
        <input
          id="contact-name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder={strings.namePlaceholder}
        />
      </div>
      <div className="ss-form-field">
        <label htmlFor="contact-email">{strings.emailLabel}</label>
        <input id="contact-email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="ss-form-field">
        <label htmlFor="contact-message">{strings.messageLabel}</label>
        <textarea
          id="contact-message"
          name="message"
          required
          placeholder={strings.messagePlaceholder}
        />
      </div>
      <button className="ss-primary" type="submit" aria-busy={state === "sending"}>
        {state === "sending" ? strings.sendingLabel : strings.submitLabel}
      </button>
      <p
        className="ss-form-status"
        data-shipsite-status
        role="status"
        aria-live="polite"
        data-ok={state === "sent" ? "true" : undefined}
      >
        {note ?? ""}
      </p>
    </form>
  );
}

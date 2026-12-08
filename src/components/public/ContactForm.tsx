"use client";

import { CheckCircle2, LifeBuoy, Send } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactElement } from "react";
import { useAuthentication } from "@/components/auth/AuthProvider";
import { AsyncButtonContent } from "@/components/ui/async-button-content";
import { Select } from "@/components/ui/select";
import { sendContactMessage, type ContactTopic } from "@/lib/support";

const TOPICS: { label: string; value: ContactTopic }[] = [
  { label: "General question", value: "GENERAL" },
  { label: "A listing", value: "LISTING" },
  { label: "Payments", value: "PAYMENTS" },
  { label: "My account", value: "ACCOUNT" },
  { label: "Report a problem", value: "PROBLEM" },
];

const FIELD =
  "mt-2 w-full rounded-lg border border-border bg-bg px-4 py-3 font-body text-base text-primary outline-none transition-all duration-200 ease-in-out placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30";

const LABEL = "font-body text-sm font-bold text-primary";

export default function ContactForm(): ReactElement {
  const role = useAuthentication().user?.role ?? null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<ContactTopic | "">("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  // A signed in person's conversation belongs in their inbox, where the history lives
  if (role) {
    return (
      <div className="rounded-2xl bg-bg p-6 shadow-sm sm:p-8">
        <LifeBuoy size={22} className="text-accent-alt" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-bold text-primary">
          You are signed in
        </h2>
        <p className="mt-2 font-body text-base leading-7 text-muted">
          Write to us from your support inbox. Replies show up there and by
          email, and you can attach screenshots.
        </p>
        <Link
          href={`/${role.toLowerCase()}/support`}
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-body font-bold text-white transition-colors duration-200 hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Open support inbox
        </Link>
      </div>
    );
  }

  if (reference) {
    return (
      <div className="rounded-2xl bg-bg p-6 shadow-sm sm:p-8" role="status">
        <CheckCircle2 size={24} className="text-green-700" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-bold text-primary">
          Message sent
        </h2>
        <p className="mt-2 font-body text-base leading-7 text-muted">
          We will reply to <strong className="text-primary">{email}</strong>.
          Quote this reference if you write again:
        </p>
        <p className="mt-4 inline-block rounded-lg bg-surface-soft px-4 py-2 font-accent text-base font-bold tracking-[0.12em] text-primary">
          {reference}
        </p>
      </div>
    );
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();

    if (!topic) {
      setError("Choose what it is about.");
      return;
    }

    setError("");
    setIsSending(true);
    const result = await sendContactMessage({
      name: name.trim(),
      email: email.trim(),
      topic,
      message: message.trim(),
      website,
    }).finally(() => setIsSending(false));

    if (!result.data) {
      setError(result.message ?? "Your message could not be sent.");
      return;
    }

    setReference(result.data);
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="grid gap-5 rounded-2xl bg-bg p-6 shadow-sm sm:p-8"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={LABEL}>Name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={100}
            autoComplete="name"
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className={LABEL}>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@example.com"
            className={FIELD}
          />
        </label>
      </div>

      <div>
        <span className={LABEL}>What is it about?</span>
        <Select
          ariaLabel="What is it about?"
          className={FIELD}
          placeholder="Choose a topic"
          options={TOPICS}
          value={topic}
          onValueChange={(value) => setTopic(value as ContactTopic)}
        />
      </div>

      <label className="block">
        <span className={LABEL}>Message</span>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
          maxLength={5000}
          rows={6}
          placeholder="Tell us what you need. Include a listing link if it is about a home."
          className={FIELD}
        />
      </label>

      {/* People never see this; bots fill in every field they find */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      {error ? (
        <p
          className="rounded-xl bg-red-50 p-4 font-body text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSending}
        aria-busy={isSending}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-body font-bold text-white transition-colors duration-200 hover:bg-accent hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-wait disabled:opacity-70 sm:justify-self-start"
      >
        <AsyncButtonContent isPending={isSending} pendingLabel="Sending…">
          <Send size={16} aria-hidden="true" />
          Send message
        </AsyncButtonContent>
      </button>
    </form>
  );
}

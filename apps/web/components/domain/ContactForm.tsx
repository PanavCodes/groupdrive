"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Lock, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

const TOPIC_OPTIONS = [
  { value: "buyer_support", label: "Buyer Support" },
  { value: "dealer_partnership", label: "Dealer Onboarding" },
  { value: "pool_question", label: "Pool Request" },
  { value: "grievance", label: "DPDP Grievance" },
  { value: "press", label: "Media & Press" },
] as const;

export function ContactForm() {
  const { pushToast } = useToast();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phoneInput, setPhoneInput] = React.useState("");
  const [topic, setTopic] = React.useState<(typeof TOPIC_OPTIONS)[number]["value"]>("buyer_support");
  const [citySlug, setCitySlug] = React.useState("mumbai");
  const [message, setMessage] = React.useState("");
  const [dpdpConsent, setDpdpConsent] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitted, setSubmitted] = React.useState<{
    referenceCode: string;
    phoneMasked: string | null;
  } | null>(null);

  const resetForm = () => {
    setSubmitted(null);
    setName("");
    setEmail("");
    setPhoneInput("");
    setMessage("");
    setDpdpConsent(false);
    setError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!dpdpConsent) {
      setFieldErrors({ dpdpConsent: "Please acknowledge our privacy notice before submitting." });
      setError("Privacy acknowledgment is required to submit this inquiry.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phoneInput,
          topic,
          citySlug,
          message,
          dpdpConsent: true,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        referenceCode?: string;
        phoneMasked?: string | null;
        error?: string;
        errors?: Array<{ field: string; message: string }>;
      };

      if (!res.ok || !json.ok || !json.referenceCode) {
        const nextFieldErrors: Record<string, string> = {};
        if (Array.isArray(json.errors)) {
          for (const issue of json.errors) {
            if (issue.field && !nextFieldErrors[issue.field]) {
              nextFieldErrors[issue.field] = issue.message;
            }
          }
        }
        setFieldErrors(nextFieldErrors);
        setError(json.error ?? "Unable to submit your inquiry right now.");
        return;
      }

      setSubmitted({
        referenceCode: json.referenceCode,
        phoneMasked: json.phoneMasked ?? null,
      });
      pushToast({
        title: `Inquiry logged (${json.referenceCode})`,
        description: "Our ops desk replies within 1 business day.",
        tone: "success",
      });
    } catch {
      setError("Network error saving your inquiry. Your message was not submitted — please retry.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-[var(--accent)]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <Badge variant="success">Persisted &amp; Queued</Badge>
          </div>
          <CardTitle className="mt-2">Message received — reference {submitted.referenceCode}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-[var(--muted)]">
          <p className="leading-relaxed">
            Your note has been securely logged in the GroupDrive operations queue under ticket{" "}
            <span className="font-mono font-semibold text-[var(--text)]">{submitted.referenceCode}</span>
            . Our team reviews every ticket within 24 hours and resolves within 48 hours.
          </p>
          {submitted.phoneMasked ? (
            <p className="text-xs">
              Callback number recorded encrypted: <span className="font-semibold text-[var(--text)]">{submitted.phoneMasked}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={resetForm}>
              Send another inquiry
            </Button>
            <Button asChild>
              <Link href="/cars">Explore Cars</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send a Verified Message to GroupDrive Ops</CardTitle>
        <p className="text-xs text-[var(--muted)]">
          Unlike generic contact widgets, every message here generates a tracked ops ticket and encrypted phone callback if requested.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact-name">
                Full Name <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="contact-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Siddharth Patil"
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "contact-name-err" : undefined}
                required
              />
              {fieldErrors.name ? (
                <p id="contact-name-err" role="alert" className="text-xs text-[var(--danger)]">
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact-email">
                Email Address <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "contact-email-err" : undefined}
                required
              />
              {fieldErrors.email ? (
                <p id="contact-email-err" role="alert" className="text-xs text-[var(--danger)]">
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="contact-phone">+91 Mobile (optional)</Label>
              <Input
                id="contact-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+91 98200 12345"
                aria-invalid={Boolean(fieldErrors.phoneInput)}
                aria-describedby={fieldErrors.phoneInput ? "contact-phone-err" : undefined}
              />
              {fieldErrors.phoneInput ? (
                <p id="contact-phone-err" role="alert" className="text-xs text-[var(--danger)]">
                  {fieldErrors.phoneInput}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact-topic">Topic</Label>
              <Select
                value={topic}
                onValueChange={(v) => setTopic(v as (typeof TOPIC_OPTIONS)[number]["value"])}
              >
                <SelectTrigger id="contact-topic" aria-label="Inquiry topic">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TOPIC_OPTIONS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contact-city">City</Label>
              <Select value={citySlug} onValueChange={setCitySlug}>
                <SelectTrigger id="contact-city" aria-label="Relevant city">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mumbai">Mumbai MMR</SelectItem>
                  <SelectItem value="pune">Pune (Next)</SelectItem>
                  <SelectItem value="delhi-ncr">Delhi NCR</SelectItem>
                  <SelectItem value="ahmedabad">Ahmedabad</SelectItem>
                  <SelectItem value="bengaluru">Bengaluru</SelectItem>
                  <SelectItem value="other">Other City</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-message">
              Message <span aria-hidden="true">*</span>
            </Label>
            <textarea
              id="contact-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share which car model, showroom question, or dealer onboarding detail you need help with..."
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={fieldErrors.message ? "contact-message-err" : undefined}
              className="flex w-full rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
              required
            />
            {fieldErrors.message ? (
              <p id="contact-message-err" role="alert" className="text-xs text-[var(--danger)]">
                {fieldErrors.message}
              </p>
            ) : null}
          </div>

          <label className="flex items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={dpdpConsent}
              onChange={(e) => setDpdpConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              I agree under India&apos;s DPDP Act 2023 to GroupDrive logging this support request and
              encrypting any +91 mobile number I enter. See our{" "}
              <Link href="/privacy" className="font-semibold text-[var(--accent)] hover:underline">
                Privacy Notice
              </Link>
              .
            </span>
          </label>

          {error ? (
            <p role="alert" className="rounded-[var(--r-sm)] border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-2 text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Stored in audited Postgres · Never sold to third parties</span>
            </p>
            <Button type="submit" size="lg" disabled={loading}>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Submitting Inquiry..." : "Send Inquiry"}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

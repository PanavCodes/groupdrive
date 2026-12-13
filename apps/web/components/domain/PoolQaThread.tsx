"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface PoolQuestionView {
  id: string;
  authorHandle: string;
  role: "buyer" | "dealer" | "admin";
  body: string;
  createdAt: Date;
}

const SUGGESTED_QUESTIONS = [
  "What is the delivery SLA for white or grey shades?",
  "Can buyers arrange their own zero-dep insurance?",
  "Are corporate or exchange bonuses stackable on top of the tier discount?",
];

export function PoolQaThread({
  poolId,
  questions,
  canPost,
}: {
  poolId: string;
  questions: PoolQuestionView[];
  canPost: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [body, setBody] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (/(?:\+?91[\s-]*)?[6-9]\d{4}[\s-]?\d{5}/.test(body)) {
      setError("Do not share phone numbers here. Use verified masked calling after award.");
      return;
    }
    if (/chat\.whatsapp\.com/i.test(body)) {
      setError("External WhatsApp group links are blocked to protect buyer privacy.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/pools/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poolId, body }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to post question");
        return;
      }
      setBody("");
      pushToast({ title: "Posted to anonymous pool Q&A", tone: "success" });
      router.refresh();
    } catch {
      setError("Network error while posting question");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Anonymous Pool Q&amp;A</CardTitle>
          <p className="text-xs text-[var(--muted)] mt-1">
            Replaces WhatsApp group chats. Buyer handles are anonymised; phone numbers and group links are blocked.
          </p>
        </div>
        <Badge variant="accent">
          <Shield className="h-3 w-3" aria-hidden="true" />
          <span>No Phone Exposure</span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {questions.length === 0 ? (
          <EmptyState
            title="No questions posted yet"
            description="Ask about delivery timelines, colour allocations, or self-arranged insurance."
          />
        ) : (
          <ul className="space-y-3">
            {questions.map((q) => (
              <li
                key={q.id}
                className="flex gap-3 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3"
              >
                <Avatar label={q.authorHandle} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text)]">{q.authorHandle}</span>
                    {q.role === "dealer" ? <Badge variant="info">Verified Dealer</Badge> : null}
                  </div>
                  <p className="text-sm text-[var(--text)]">{q.body}</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {canPost ? (
          <form onSubmit={onSubmit} className="space-y-3 pt-3 border-t border-[var(--border)]">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[var(--muted)]">
                Quick anonymous prompts (click to populate):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((qText) => (
                  <button
                    key={qText}
                    type="button"
                    onClick={() => {
                      setBody(qText);
                      setError(null);
                    }}
                    className="rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] text-[var(--text)] hover:border-[var(--border-strong)] cursor-pointer transition-colors text-left"
                  >
                    {qText}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="qa-input">Ask a question or post dealer clarification</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="qa-input"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Ask about delivery waitlists, accessories, or insurance..."
                  error={error ?? undefined}
                  minLength={3}
                  maxLength={1000}
                />
                <Button type="submit" disabled={submitting || body.trim().length < 3}>
                  {submitting ? "Posting..." : "Post Question"}
                </Button>
              </div>
              {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
            </div>
          </form>
        ) : (
          <p className="text-xs text-[var(--muted)] border-t border-[var(--border)] pt-3">
            Sign in with +91 OTP to participate in pool Q&amp;A.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

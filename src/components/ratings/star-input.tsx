"use client";

import { Button } from "@/components/ui/button";

const starWords = ["", "Poor", "Below average", "Okay", "Good", "Excellent"];

// Ratings at or below this need a second tap to submit, per Javi Dec 2026: he meant to give
// 5 stars and hit 1 by accident, and nothing asked him to double-check.
export const LOW_RATING_MAX = 2;

export function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Overall rating</p>
      <div className="flex items-center gap-3">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={`text-3xl leading-none transition-colors ${n <= value ? "text-gold" : "text-rule-2"}`}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
              aria-pressed={n === value}
            >
              ★
            </button>
          ))}
        </div>
        <span className={`text-[13px] font-bold ${value <= LOW_RATING_MAX ? "text-crit" : "text-ink-2"}`}>
          {value} star{value === 1 ? "" : "s"}: {starWords[value]}
        </span>
      </div>
    </div>
  );
}

// Shown in place of the normal submit button once a coach tries to submit a low rating.
export function LowRatingCheck({
  stars,
  teamName,
  saving,
  onChange,
}: {
  stars: number;
  teamName: string;
  saving: boolean;
  onChange: () => void;
}) {
  return (
    <div className="space-y-2 rounded-control border border-crit/40 bg-crit-bg p-3">
      <p className="text-[13px] font-semibold text-ink">
        Are you sure? You&apos;re giving {teamName} {stars} star{stars === 1 ? "" : "s"}. This lowers their reliability
        score on the board.
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onChange} disabled={saving}>
          Change rating
        </Button>
        <Button type="submit" variant="danger" className="flex-1" disabled={saving}>
          {saving ? "Submitting…" : `Yes, submit ${stars} star${stars === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
}

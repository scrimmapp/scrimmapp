"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { contestRatingAction } from "@/lib/actions/ratings";
import { CONTEST_REASONS, type ContestReason } from "@/lib/rating-contest";
import { formatDate } from "@/lib/format";

export interface ReceivedRating {
  id: string;
  stars: number;
  comment: string | null;
  contested: boolean;
  raterTeamName: string;
  raterCoachName: string;
  matchDate: string;
}

function ContestDialog({ rating, onClose }: { rating: ReceivedRating; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState<ContestReason | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !reason) return;
    setSaving(true);
    setError(null);
    const result = await contestRatingAction(rating.id, reason, note);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSent(true);
    router.refresh();
  }

  return (
    <Dialog open onClose={onClose} title="Contest / Report Rating">
      {sent ? (
        <div className="space-y-3">
          <p className="text-[14px] text-ink-2">
            Thanks, we&apos;ve got it. The ScrimmApp team will review this rating and follow up if we need anything.
          </p>
          <Button type="button" variant="accent" className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <p className="text-[12px] font-semibold text-crit">{error}</p>}
          <p className="text-[13px] text-ink-2">
            {rating.stars} star{rating.stars === 1 ? "" : "s"} from {rating.raterTeamName} (Coach {rating.raterCoachName}),{" "}
            {formatDate(rating.matchDate)}. What&apos;s wrong with it?
          </p>
          <div className="space-y-1.5">
            {(Object.keys(CONTEST_REASONS) as ContestReason[]).map((key) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-control border border-rule-2 bg-paper px-3 py-2.5 text-[14px] font-semibold text-ink-2 has-[:checked]:border-pitch has-[:checked]:bg-pitch-bg has-[:checked]:text-pitch-ink"
              >
                <input
                  type="radio"
                  name="reason"
                  value={key}
                  checked={reason === key}
                  onChange={() => setReason(key)}
                  className="accent-pitch"
                />
                {CONTEST_REASONS[key]}
              </label>
            ))}
          </div>
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">Details (optional)</p>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything that helps us review it." />
          </div>
          <Button type="submit" variant="accent" className="w-full" disabled={saving || !reason}>
            {saving ? "Sending…" : "Send report"}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

export function RatingsReceived({ ratings }: { ratings: ReceivedRating[] }) {
  const [contesting, setContesting] = useState<ReceivedRating | null>(null);

  if (ratings.length === 0) return null;

  return (
    <Card className="space-y-2 p-3.5">
      <h2 className="font-display text-base font-bold text-ink">Ratings received</h2>
      <ul className="divide-y divide-rule">
        {ratings.map((r) => (
          <li key={r.id} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-semibold text-ink">
                <span className="text-gold" aria-label={`${r.stars} stars`}>
                  {"★".repeat(r.stars)}
                  <span className="text-rule-2">{"★".repeat(5 - r.stars)}</span>
                </span>{" "}
                {r.raterTeamName}
              </span>
              {r.contested ? (
                <span className="shrink-0 text-[12px] font-semibold text-muted">Under review</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setContesting(r)}
                  className="shrink-0 text-[12px] font-semibold text-muted underline underline-offset-2 hover:text-crit"
                >
                  Contest / Report
                </button>
              )}
            </div>
            <p className="text-[12px] text-muted">
              Coach {r.raterCoachName} · {formatDate(r.matchDate)}
            </p>
            {r.comment && <p className="text-[13px] text-ink-2">&ldquo;{r.comment}&rdquo;</p>}
          </li>
        ))}
      </ul>
      {contesting && <ContestDialog key={contesting.id} rating={contesting} onClose={() => setContesting(null)} />}
    </Card>
  );
}

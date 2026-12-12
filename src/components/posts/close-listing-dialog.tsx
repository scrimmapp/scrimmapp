"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { closeListingAction } from "@/lib/actions/listings";
import { markRatingPrompted } from "@/components/ratings/pending-rating-prompt";
import type { Inquirer } from "@/components/posts/confirm-match-dialog";

// Step 1 of two-sided closing (Javi Dec 2026): "Who did you book or play with?". On confirm the
// post closes and onClosed hands the new rating target back so the card can open the rating
// screen right away.
export function CloseListingDialog({
  listingId,
  inquirers,
  open,
  onClose,
  onClosed,
}: {
  listingId: string;
  inquirers: Inquirer[];
  open: boolean;
  onClose: () => void;
  onClosed: (target: { connectionId: string; opponentTeamName: string }) => void;
}) {
  const [selected, setSelected] = useState<string | null>(inquirers.length === 1 ? inquirers[0].profileId : null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !selected) return;
    setSaving(true);
    setError(null);
    const result = await closeListingAction(listingId, selected);
    setSaving(false);
    if (result.error || !result.connectionId) {
      setError(result.error ?? "Something went wrong. Please try again.");
      return;
    }
    // The rating screen opens right here, so the global pop-up shouldn't also fire for it.
    markRatingPrompted(result.connectionId);
    const picked = inquirers.find((i) => i.profileId === selected);
    onClosed({ connectionId: result.connectionId, opponentTeamName: result.opponentTeamName ?? picked?.teamName ?? "your opponent" });
  }

  return (
    <Dialog open={open} onClose={onClose} title="Who did you book or play with?">
      {inquirers.length === 0 ? (
        <p className="text-[13px] text-ink-2">
          No coach has messaged you about this post yet, so there&apos;s no one to pick. If the game fell through,
          use Cancel instead.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && <p className="text-[12px] font-semibold text-crit">{error}</p>}
          <p className="text-[13px] text-ink-2">
            Pick your opponent. Your post closes and you&apos;ll rate them next. We&apos;ll let them know so they can
            rate you back.
          </p>
          <div className="space-y-1.5">
            {inquirers.map((i) => (
              <label
                key={i.connectionId}
                className="flex cursor-pointer items-center gap-2 rounded-control border border-rule-2 bg-paper px-3 py-2.5 text-[14px] font-semibold text-ink-2 has-[:checked]:border-pitch has-[:checked]:bg-pitch-bg has-[:checked]:text-pitch-ink"
              >
                <input
                  type="radio"
                  name="opponent"
                  value={i.profileId}
                  checked={selected === i.profileId}
                  onChange={() => setSelected(i.profileId)}
                  className="accent-pitch"
                />
                <span>
                  {i.teamName}{" "}
                  <span className="text-muted">
                    (Coach {i.coachName}
                    {i.city ? ` · ${i.city}` : ""})
                  </span>
                </span>
              </label>
            ))}
          </div>
          <Button type="submit" variant="accent" className="w-full" disabled={saving || !selected}>
            {saving ? "Closing…" : "Close post & rate"}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

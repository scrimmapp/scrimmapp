"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RateOpponentDialog } from "@/components/posts/rate-opponent-dialog";
import { RateHostDialog } from "@/components/inbox/rate-host-dialog";
import { CloseMatchingPosts, type OpenPost } from "@/components/ratings/close-matching-posts";
import { formatDate } from "@/lib/format";
import type { PendingRating } from "@/db/queries";

const STORAGE_PREFIX = "scrimmapp:rating-prompted:";

// The prompt shows once per browser session for each pending rating ("whenever a coach logs
// in or opens ScrimmApp", per Javi Dec 2026), so it doesn't nag on every page change.
export function markRatingPrompted(connectionId: string) {
  try {
    sessionStorage.setItem(STORAGE_PREFIX + connectionId, "1");
  } catch {
    // Private mode or storage disabled: worst case the prompt shows again.
  }
}

function wasPrompted(connectionId: string) {
  try {
    return sessionStorage.getItem(STORAGE_PREFIX + connectionId) === "1";
  } catch {
    return false;
  }
}

export type { OpenPost };

// Uber-style pending-rating pop-up, mounted once in the root layout for signed-in coaches.
export function PendingRatingPrompt({ pending, openPosts }: { pending: PendingRating[]; openPosts: OpenPost[] }) {
  const [current, setCurrent] = useState<PendingRating | null>(null);
  const [rating, setRating] = useState<PendingRating | null>(null);

  const pendingKey = pending.map((p) => p.connectionId).join(",");

  useEffect(() => {
    if (current || rating) return;
    const next = pending.find((p) => !wasPrompted(p.connectionId));
    if (!next) return;
    markRatingPrompted(next.connectionId);
    // sessionStorage only exists in the browser, so this has to run after hydration: the
    // effect is syncing from that external store, which is what effects are for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrent(next);
    // Keyed on the pending ids so a login or a newly confirmed match re-checks, without
    // re-running on every unrelated layout refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey]);

  return (
    <>
      <Dialog open={current !== null} onClose={() => setCurrent(null)} title="Rate your last scrimmage">
        {current && (
          <div className="space-y-3">
            <div className="rounded-control border border-pitch/40 bg-pitch-bg p-3">
              {current.isOwner ? (
                <p className="text-base font-semibold text-pitch-ink">
                  How did your scrimmage with {current.otherTeamName} go?
                </p>
              ) : (
                <p className="text-base font-semibold text-pitch-ink">
                  Coach {current.otherCoachName} confirmed your scrimmage!
                </p>
              )}
              <p className="mt-0.5 text-[13px] text-ink-2">
                {current.isOwner ? `Coach ${current.otherCoachName}` : current.otherTeamName} ·{" "}
                {formatDate(current.matchDate)}
              </p>
            </div>

            {/* The opponent side may still have their own post up for the same game. */}
            {!current.isOwner && <CloseMatchingPosts openPosts={openPosts} matchDate={current.matchDate} />}

            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={() => setCurrent(null)}>
                Later
              </Button>
              <Button
                type="button"
                variant="accent"
                className="flex-1"
                onClick={() => {
                  setRating(current);
                  setCurrent(null);
                }}
              >
                Rate {current.isOwner ? "opponent" : "host"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {rating &&
        (rating.isOwner ? (
          <RateOpponentDialog
            key={rating.connectionId}
            connectionId={rating.connectionId}
            opponentTeamName={rating.otherTeamName}
            open
            onClose={() => setRating(null)}
          />
        ) : (
          <RateHostDialog
            key={rating.connectionId}
            connectionId={rating.connectionId}
            hostTeamName={rating.otherTeamName}
            open
            onClose={() => setRating(null)}
          />
        ))}
    </>
  );
}

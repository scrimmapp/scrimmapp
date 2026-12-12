"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { closeOwnListingAsPlayedAction } from "@/lib/actions/listings";
import { formatDate } from "@/lib/format";

export interface OpenPost {
  id: string;
  teamName: string;
  matchDate: string;
}

function daysApart(a: string, b: string) {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86_400_000;
}

// The opponent's half of two-sided closing (Javi Dec 2026): if they still have their own post
// up for roughly the same date, close it in one tap. Renders nothing when there's none.
export function CloseMatchingPosts({ openPosts, matchDate }: { openPosts: OpenPost[]; matchDate: string }) {
  const router = useRouter();
  const [closedIds, setClosedIds] = useState<string[]>([]);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const matching = openPosts.filter((p) => !closedIds.includes(p.id) && daysApart(p.matchDate, matchDate) <= 7);
  if (matching.length === 0 && closedIds.length === 0) return null;

  async function closePost(id: string) {
    setClosingId(id);
    setError(null);
    const result = await closeOwnListingAsPlayedAction(id);
    setClosingId(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setClosedIds((ids) => [...ids, id]);
    router.refresh();
  }

  return (
    <div className="space-y-1.5">
      {matching.length > 0 ? (
        <p className="text-[13px] font-semibold text-ink-2">Still have a post up for this game? Close it:</p>
      ) : (
        <p className="text-[13px] font-semibold text-good">Your post is closed ✓</p>
      )}
      {error && <p className="text-[12px] font-semibold text-crit">{error}</p>}
      {matching.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between gap-2 rounded-control border border-rule-2 bg-paper px-3 py-2"
        >
          <span className="text-[13px] font-semibold text-ink">
            {p.teamName} · {formatDate(p.matchDate)}
          </span>
          <Button type="button" variant="secondary" size="sm" disabled={closingId !== null} onClick={() => closePost(p.id)}>
            {closingId === p.id ? "Closing…" : "Close post"}
          </Button>
        </div>
      ))}
    </div>
  );
}

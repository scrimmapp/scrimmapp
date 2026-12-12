import { Star } from "lucide-react";

// Per Javi Dec 2026: one accidental low score shouldn't define a new coach, so the average
// stays hidden (shown as "New Coach") until this many ratings are in.
export const MIN_RATINGS_TO_SHOW = 3;

// Fractional fill (e.g. a 2.5 average shades exactly two and a half stars) rather than
// rounding to a whole star, per Javi Sep 2026. Each star stacks an outline base with a
// gold-filled copy clipped to that star's share of the score.
export function CoachStars({
  reliabilityScore,
  ratingsCount,
  size = 9,
}: {
  reliabilityScore: number;
  ratingsCount: number;
  size?: number;
}) {
  if (ratingsCount < MIN_RATINGS_TO_SHOW) {
    return (
      <span className="shrink-0 rounded-pill border border-pitch/40 bg-pitch-bg px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-pitch-ink">
        New Coach
      </span>
    );
  }

  return (
    <span className="flex shrink-0 items-center gap-1">
      <span className="flex items-center gap-px">
        {[0, 1, 2, 3, 4].map((i) => {
          const fraction = Math.max(0, Math.min(1, reliabilityScore - i));
          return (
            <span key={i} className="relative inline-block shrink-0" style={{ width: size, height: size }}>
              <Star size={size} strokeWidth={1.5} className="absolute inset-0 text-rule-2" />
              {fraction > 0 && (
                <span className="absolute inset-0 overflow-hidden" style={{ width: `${fraction * 100}%` }}>
                  <Star size={size} strokeWidth={0} className="fill-gold text-gold" />
                </span>
              )}
            </span>
          );
        })}
      </span>
      <span className="text-ink-2">{reliabilityScore.toFixed(1)}</span>
    </span>
  );
}

// Reasons a coach can give when contesting a rating they received, per Javi Dec 2026.
export const CONTEST_REASONS = {
  accidental: "Accidental rating",
  no_match: "Match didn't happen",
  inaccurate: "Inaccurate",
} as const;

export type ContestReason = keyof typeof CONTEST_REASONS;

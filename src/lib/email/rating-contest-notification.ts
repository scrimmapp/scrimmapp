import { sendTemplateEmail } from "./send-email";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Per Javi Dec 2026: contested ratings go to this inbox for a manual review.
const REVIEW_INBOX = "info@scrimmapp.com";

export async function sendRatingContestEmail({
  ratingId,
  reasonLabel,
  note,
  stars,
  ratedCoach,
  ratedEmail,
  raterCoach,
  raterTeam,
  listingTeamName,
  matchDate,
}: {
  ratingId: string;
  reasonLabel: string;
  note: string | null;
  stars: number;
  ratedCoach: string;
  ratedEmail: string;
  raterCoach: string;
  raterTeam: string;
  listingTeamName: string;
  matchDate: string;
}): Promise<void> {
  const html = `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #111827;">
      <p>A coach contested a rating on ScrimmApp.</p>
      <p><strong>Reason:</strong> ${escapeHtml(reasonLabel)}</p>
      ${note ? `<blockquote style="margin: 12px 0; padding: 10px 14px; border-left: 3px solid #1e7a45; background: #f6f8fb; color: #44506a;">${escapeHtml(note)}</blockquote>` : ""}
      <p><strong>Rating:</strong> ${stars} star${stars === 1 ? "" : "s"}</p>
      <p><strong>Rated coach:</strong> ${escapeHtml(ratedCoach)} (${escapeHtml(ratedEmail)})</p>
      <p><strong>Left by:</strong> ${escapeHtml(raterCoach)}, ${escapeHtml(raterTeam)}</p>
      <p><strong>Scrimmage:</strong> ${escapeHtml(listingTeamName)} listing, ${escapeHtml(matchDate)}</p>
      <p style="color: #71809b; font-size: 12px;">Rating ID: ${escapeHtml(ratingId)}</p>
    </div>
  `.trim();

  await sendTemplateEmail({
    to: REVIEW_INBOX,
    subject: `Rating contested: ${reasonLabel} (${ratedCoach})`,
    html,
    template: "rating_contest",
    relatedType: "rating",
    relatedId: ratingId,
  });
}

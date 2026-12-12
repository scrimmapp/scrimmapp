import { sendTemplateEmail } from "./send-email";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Sent to the opponent the moment the host closes their post and names them, per Javi Dec
// 2026 (two-sided closing): the host rates right away in the app, this brings the other side in.
export async function sendMatchConfirmedEmail({
  to,
  recipientCoachName,
  hostCoachName,
  hostTeamName,
  connectionId,
}: {
  to: string;
  recipientCoachName: string;
  hostCoachName: string;
  hostTeamName: string;
  connectionId: string;
}): Promise<void> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const url = `${siteUrl}/inbox/${connectionId}`;

  const html = `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; color: #111827;">
      <p>Hi ${escapeHtml(recipientCoachName)},</p>
      <p><strong>Coach ${escapeHtml(hostCoachName)}</strong> (${escapeHtml(hostTeamName)}) confirmed your scrimmage on ScrimmApp!</p>
      <p>Tap below to close your listing and rate your opponent. It takes about 10 seconds and helps other coaches know who they're scheduling with.</p>
      <p><a href="${url}" style="color: #1e7a45; font-weight: bold;">Close &amp; rate &rarr;</a></p>
      <p style="color: #71809b; font-size: 12px;">ScrimmApp, the scrimmage marketplace and season planner.</p>
    </div>
  `.trim();

  await sendTemplateEmail({
    to,
    subject: `Coach ${hostCoachName} confirmed your scrimmage!`,
    html,
    template: "match_confirmed",
    relatedType: "connection",
    relatedId: connectionId,
  });
}

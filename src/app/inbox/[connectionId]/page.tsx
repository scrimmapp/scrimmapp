import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getThreadForProfile, getRatingByConnectionAndRater, listOpenPostsForOwner } from "@/db/queries";
import { formatMessageTimestamp } from "@/lib/format";
import { genderToDisplay, levelToDisplay } from "@/db/mappers";
import { MarkThreadReadOnMount } from "@/components/inbox/mark-thread-read-on-mount";
import { ReplyForm } from "@/components/inbox/reply-form";
import { RateHostButton } from "@/components/inbox/rate-host-button";
import { CloseMatchingPosts } from "@/components/ratings/close-matching-posts";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  title: "Conversation | ScrimmApp",
  description: "A coach-to-coach conversation on ScrimmApp.",
  path: "/inbox",
  noIndex: true,
});

export default async function ThreadPage({ params }: PageProps<"/inbox/[connectionId]">) {
  const { connectionId } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const thread = await getThreadForProfile(connectionId, user.id);
  if (!thread) notFound();

  // Coach A (the listing owner) rates from /posts. This is the visiting/matched opponent's
  // symmetric counterpart, per Javi's two-way rating request: prompted here once the match is
  // marked completed, since the thread is the natural shared surface for the non-owner side.
  const isMatchedOpponent = thread.listing?.status === "completed" && thread.listing.matchedProfileId === user.id;
  const alreadyRatedHost = isMatchedOpponent ? Boolean(await getRatingByConnectionAndRater(connectionId, user.id)) : false;
  // Their own still-open posts within a week of this game, the likely "same match" posts.
  const matchDate = thread.listing?.matchDate;
  const openPosts =
    isMatchedOpponent && matchDate
      ? (await listOpenPostsForOwner(user.id)).filter(
          (p) => Math.abs(Date.parse(p.matchDate) - Date.parse(matchDate)) <= 7 * 86_400_000,
        )
      : [];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-4" style={{ minHeight: "calc(100dvh - 2.75rem)" }}>
      <MarkThreadReadOnMount connectionId={connectionId} />

      <div className="flex items-center gap-2 border-b border-rule pb-2">
        <Link href="/inbox" className="field-caption rounded-control p-1 hover:bg-surface-2 hover:text-gold">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex-1">
          <h1 className="field-heading font-display text-base font-extrabold tracking-tight">
            {thread.otherProfile?.teamName ?? "Unknown team"}
          </h1>
          <p className="field-caption text-[13px]">
            {thread.otherProfile?.coachName}
            {thread.otherProfile?.clubName ? ` · ${thread.otherProfile.clubName}` : ""}
            {thread.otherProfile?.city ? ` · ${thread.otherProfile.city}` : ""}
          </p>
          <p className="field-caption text-[13px]">
            {thread.listing ? `Re: ${thread.listing.teamName} listing` : "Listing no longer available"}
          </p>
        </div>
        {isMatchedOpponent && alreadyRatedHost && <span className="text-[12px] font-semibold text-good">Rated ✓</span>}
      </div>

      {/* The confirmed opponent's side of two-sided closing (Javi Dec 2026). */}
      {isMatchedOpponent && thread.listing && (!alreadyRatedHost || openPosts.length > 0) && (
        <div className="mt-2 space-y-2 rounded-card border border-l-4 border-rule border-l-gold bg-gold/10 p-3">
          <p className="text-base font-bold text-ink">
            Coach {thread.otherProfile?.coachName ?? "your opponent"} confirmed your scrimmage!
          </p>
          {!alreadyRatedHost && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] text-ink-2">Rate how it went, it takes about 10 seconds.</p>
              <RateHostButton connectionId={connectionId} hostTeamName={thread.otherProfile?.teamName ?? "the host"} />
            </div>
          )}
          <CloseMatchingPosts openPosts={openPosts} matchDate={thread.listing.matchDate} />
        </div>
      )}

      {thread.otherTeams.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-rule py-2">
          {thread.otherTeams.map((t) => (
            <span
              key={t.id}
              className="rounded-pill border border-rule-2 bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-ink-2"
            >
              {t.teamName} · {genderToDisplay(t.gender)} {t.ageGroup} · {levelToDisplay(t.level)} {t.subLevel}
            </span>
          ))}
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto py-4">
        {thread.messages.map((m) => {
          const isMine = m.senderId === user.id;
          return (
            <div key={m.id} className={cn("flex flex-col", isMine ? "items-end" : "items-start")}>
              <div
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap break-words rounded-card px-3 py-2 text-base leading-relaxed",
                  isMine ? "bg-pitch text-pitch-contrast" : "border border-rule bg-surface text-ink",
                )}
              >
                {m.body}
              </div>
              <span className="mt-1 text-[12px] text-muted">{formatMessageTimestamp(m.createdAt)}</span>
            </div>
          );
        })}
      </div>

      <ReplyForm connectionId={connectionId} />
    </div>
  );
}

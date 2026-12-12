import { and, desc, eq, inArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../client";
import { ratings, connections, listings, profiles } from "../schema";

// One rating per (connection, rater) by DB constraint, so this tells the UI whether the
// current coach has already rated this specific arranged match.
export function getRatingByConnectionAndRater(connectionId: string, raterId: string) {
  return db
    .select()
    .from(ratings)
    .where(and(eq(ratings.connectionId, connectionId), eq(ratings.raterId, raterId)))
    .then((rows) => rows[0]);
}

export interface PendingRating {
  connectionId: string;
  listingId: string;
  listingTeamName: string;
  matchDate: string;
  // True when this coach owns the listing (rates the visiting opponent), false when they were
  // the matched opponent (rates the host). Picks which rating dialog to open.
  isOwner: boolean;
  otherTeamName: string;
  otherCoachName: string;
}

// Completed listings this coach is party to (as owner or matched opponent) with the arranged
// connection resolved, that this coach hasn't rated yet. Powers the "you have a scrimmage to
// rate" nav badge (Javi Sep 2026) and the pending-rating pop-up (Javi Dec 2026).
export async function listPendingRatingsForProfile(profileId: string): Promise<PendingRating[]> {
  const owner = alias(profiles, "owner_profile");
  const opponent = alias(profiles, "opponent_profile");

  const candidates = await db
    .select({
      connectionId: connections.id,
      listingId: listings.id,
      listingTeamName: listings.teamName,
      matchDate: listings.matchDate,
      ownerId: listings.ownerId,
      ownerTeamName: owner.teamName,
      ownerCoachName: owner.coachName,
      opponentTeamName: opponent.teamName,
      opponentCoachName: opponent.coachName,
    })
    .from(listings)
    .innerJoin(
      connections,
      and(
        eq(connections.listingId, listings.id),
        or(
          and(eq(connections.fromProfileId, listings.ownerId), eq(connections.toProfileId, listings.matchedProfileId)),
          and(eq(connections.toProfileId, listings.ownerId), eq(connections.fromProfileId, listings.matchedProfileId)),
        ),
      ),
    )
    .innerJoin(owner, eq(owner.id, listings.ownerId))
    .innerJoin(opponent, eq(opponent.id, listings.matchedProfileId))
    .where(and(eq(listings.status, "completed"), or(eq(listings.ownerId, profileId), eq(listings.matchedProfileId, profileId))))
    .orderBy(desc(listings.matchDate));

  if (candidates.length === 0) return [];

  const alreadyRated = await db
    .select({ connectionId: ratings.connectionId })
    .from(ratings)
    .where(
      and(
        eq(ratings.raterId, profileId),
        inArray(ratings.connectionId, candidates.map((c) => c.connectionId)),
      ),
    );
  const ratedSet = new Set(alreadyRated.map((r) => r.connectionId));

  return candidates
    .filter((c) => !ratedSet.has(c.connectionId))
    .map((c) => {
      const isOwner = c.ownerId === profileId;
      return {
        connectionId: c.connectionId,
        listingId: c.listingId,
        listingTeamName: c.listingTeamName,
        matchDate: c.matchDate,
        isOwner,
        otherTeamName: isOwner ? c.opponentTeamName : c.ownerTeamName,
        otherCoachName: isOwner ? c.opponentCoachName : c.ownerCoachName,
      };
    });
}

// Ratings other coaches have left for this coach, newest first, for the profile page's
// "Ratings received" list (where the Contest / Report link lives).
export function listRatingsReceived(profileId: string) {
  const rater = alias(profiles, "rater_profile");
  return db
    .select({
      id: ratings.id,
      stars: ratings.stars,
      comment: ratings.comment,
      createdAt: ratings.createdAt,
      contestedAt: ratings.contestedAt,
      raterTeamName: rater.teamName,
      raterCoachName: rater.coachName,
      listingTeamName: listings.teamName,
      matchDate: listings.matchDate,
    })
    .from(ratings)
    .innerJoin(rater, eq(rater.id, ratings.raterId))
    .innerJoin(connections, eq(connections.id, ratings.connectionId))
    .innerJoin(listings, eq(listings.id, connections.listingId))
    .where(eq(ratings.rateeId, profileId))
    .orderBy(desc(ratings.createdAt));
}

import { LOCATION_TBD_VALUE } from "@/lib/taxonomy";
import type { Listing } from "@/lib/types";

export function hasNoField(listing: Pick<Listing, "location">) {
  return listing.location === LOCATION_TBD_VALUE;
}

// One-line place for cards and search snippets. With no field yet, the team's home city is the
// only location signal an opponent has, so it leads.
export function listingPlaceLabel(listing: Pick<Listing, "location" | "homeCity" | "isHosting">) {
  if (!hasNoField(listing)) return listing.location;
  const status = listing.isHosting ? "Field TBD" : "Willing to travel";
  return listing.homeCity ? `${listing.homeCity} · ${status}` : status;
}

"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { db } from "@/db/client";
import { coachTeams } from "@/db/schema";
import { countTeamsForProfile } from "@/db/queries";
import { genderToDb, levelToDb } from "@/db/mappers";
import type { Gender, Level } from "@/lib/types";
import { containsProfanity } from "@/lib/moderation/profanity-filter";
import { MAX_LEN, tooLong } from "@/lib/limits";

const MAX_TEAMS_PER_COACH = 3;

function readTeam(formData: FormData) {
  const text = (key: string) => String(formData.get(key) || "").trim();
  const teamName = text("teamName");
  const subLevel = text("subLevel");
  const homeCity = text("homeCity");
  const ageGroup = text("ageGroup");

  if (!teamName) return { error: "Team name is required." } as const;
  if (tooLong([[teamName, MAX_LEN.name], [subLevel, MAX_LEN.short], [homeCity, MAX_LEN.short], [ageGroup, MAX_LEN.short]])) {
    return { error: "One of the fields is too long. Please shorten it and try again." } as const;
  }
  if ([teamName, subLevel, homeCity].some(containsProfanity)) {
    return { error: "That team contains language that isn't allowed here." } as const;
  }

  return {
    values: {
      teamName,
      gender: genderToDb(formData.get("gender") as Gender),
      ageGroup,
      level: levelToDb(formData.get("level") as Level),
      subLevel,
      homeCity: homeCity || null,
    },
  } as const;
}

export async function addTeamAction(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You need to be signed in." };

  const parsed = readTeam(formData);
  if ("error" in parsed) return parsed;

  const existingCount = await countTeamsForProfile(user.id);
  if (existingCount >= MAX_TEAMS_PER_COACH) {
    return { error: `You can list up to ${MAX_TEAMS_PER_COACH} teams. Remove one to add another.` };
  }

  await db.insert(coachTeams).values({ profileId: user.id, ...parsed.values });

  revalidatePath("/profile");
  revalidatePath("/board");
  return {};
}

export async function updateTeamAction(teamId: string, formData: FormData): Promise<{ error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You need to be signed in." };

  const parsed = readTeam(formData);
  if ("error" in parsed) return parsed;

  const updated = await db
    .update(coachTeams)
    .set(parsed.values)
    .where(and(eq(coachTeams.id, teamId), eq(coachTeams.profileId, user.id)))
    .returning({ id: coachTeams.id });
  if (updated.length === 0) return { error: "That team no longer exists." };

  revalidatePath("/profile");
  revalidatePath("/board");
  return {};
}

export async function deleteTeamAction(teamId: string): Promise<{ error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You need to be signed in." };

  await db.delete(coachTeams).where(and(eq(coachTeams.id, teamId), eq(coachTeams.profileId, user.id)));

  revalidatePath("/profile");
  revalidatePath("/board");
  return {};
}

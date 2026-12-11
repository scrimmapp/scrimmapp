"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addTeamAction, deleteTeamAction, updateTeamAction } from "@/lib/actions/coach-teams";
import { ageGroupsFor, subLevelsFor } from "@/lib/taxonomy";
import { genderToDisplay, levelToDisplay } from "@/db/mappers";
import type { Gender, Level } from "@/lib/types";
import type { coachTeams } from "@/db/schema";

type TeamRow = typeof coachTeams.$inferSelect;

const MAX_TEAMS = 3;

export function TeamsManager({ teams }: { teams: TeamRow[] }) {
  const router = useRouter();
  // null: no form open; "new": adding; otherwise the id of the team being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function handleRemove(teamId: string) {
    if (removingId) return;
    setRemovingId(teamId);
    await deleteTeamAction(teamId);
    setRemovingId(null);
    router.refresh();
  }

  function handleSaved() {
    setEditing(null);
    router.refresh();
  }

  return (
    <Card className="space-y-2.5 p-3.5">
      <div className="flex items-center justify-between border-b border-rule pb-2">
        <h2 className="font-display text-sm font-bold text-ink">Your Teams</h2>
        {teams.length < MAX_TEAMS && editing === null && (
          <Button variant="secondary" size="sm" onClick={() => setEditing("new")}>
            + Add Team
          </Button>
        )}
      </div>

      {teams.length === 0 && editing === null && (
        <p className="text-[12px] text-muted">
          Add up to {MAX_TEAMS} teams you coach. Saved teams fill in the posting form for you in one tap.
        </p>
      )}

      {teams.map((t) =>
        editing === t.id ? (
          <TeamForm key={t.id} team={t} onCancel={() => setEditing(null)} onSaved={handleSaved} />
        ) : (
          <div key={t.id} className="flex items-center justify-between gap-2 rounded-control border border-rule bg-paper px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-ink">{t.teamName}</p>
              <p className="text-[11px] text-muted">
                {genderToDisplay(t.gender)} {t.ageGroup} · {levelToDisplay(t.level)} · {t.subLevel}
                {t.homeCity ? ` · ${t.homeCity}` : ""}
              </p>
              {!t.homeCity && <p className="text-[11px] font-semibold text-warn">Add a home city</p>}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="sm" onClick={() => setEditing(t.id)} disabled={editing !== null}>
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => handleRemove(t.id)} disabled={removingId === t.id}>
                {removingId === t.id ? "Removing…" : "Remove"}
              </Button>
            </div>
          </div>
        ),
      )}

      {editing === "new" && <TeamForm onCancel={() => setEditing(null)} onSaved={handleSaved} />}
    </Card>
  );
}

function TeamForm({ team, onCancel, onSaved }: { team?: TeamRow; onCancel: () => void; onSaved: () => void }) {
  const initialLevel = team ? levelToDisplay(team.level) : "Club";
  const initialGender = team ? genderToDisplay(team.gender) : "Boys";
  const [level, setLevel] = useState<Level>(initialLevel);
  const [gender, setGender] = useState<Gender>(initialGender);
  const [subLevel, setSubLevel] = useState(team?.subLevel ?? subLevelsFor("Club", "Boys")[0]);
  const [ageGroup, setAgeGroup] = useState(team?.ageGroup ?? ageGroupsFor("Club")[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A team saved with a custom league typed via "Other" on a listing won't be in the list;
  // keep it selectable rather than silently swapping it for the first default.
  const subLevelOptions = subLevelsFor(level, gender);
  const options = subLevelOptions.includes(subLevel) ? subLevelOptions : [subLevel, ...subLevelOptions];

  function handleLevelChange(next: Level) {
    setLevel(next);
    setSubLevel(subLevelsFor(next, gender)[0]);
    setAgeGroup(ageGroupsFor(next)[0]);
  }

  function handleGenderChange(next: Gender) {
    setGender(next);
    setSubLevel(subLevelsFor(level, next)[0]);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = team ? await updateTeamAction(team.id, formData) : await addTeamAction(formData);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onSaved();
  }

  const idp = team ? `team-${team.id}` : "team-new";

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-control border border-rule p-2.5">
      {error && <p className="text-[12px] font-semibold text-crit">{error}</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Field label="Team name" htmlFor={`${idp}-teamName`}>
          <Input id={`${idp}-teamName`} name="teamName" defaultValue={team?.teamName} placeholder="e.g. Irvine Strikers U14B" required />
        </Field>
        <Field label="Home city" htmlFor={`${idp}-homeCity`}>
          <Input id={`${idp}-homeCity`} name="homeCity" defaultValue={team?.homeCity ?? ""} placeholder="e.g. Irvine" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Gender" htmlFor={`${idp}-gender`}>
          <Select id={`${idp}-gender`} name="gender" value={gender} onChange={(e) => handleGenderChange(e.target.value as Gender)}>
            <option value="Boys">Boys</option>
            <option value="Girls">Girls</option>
          </Select>
        </Field>
        <Field label="Age group" htmlFor={`${idp}-ageGroup`}>
          <Select id={`${idp}-ageGroup`} name="ageGroup" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)}>
            {ageGroupsFor(level).map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Level" htmlFor={`${idp}-level`}>
          <Select id={`${idp}-level`} name="level" value={level} onChange={(e) => handleLevelChange(e.target.value as Level)}>
            <option value="Club">Club</option>
            <option value="High School">High School</option>
            <option value="Rec">Rec</option>
            <option value="Futsal">Futsal</option>
          </Select>
        </Field>
        <Field label="Sub-tier / division" htmlFor={`${idp}-subLevel`}>
          <Select id={`${idp}-subLevel`} name="subLevel" value={subLevel} onChange={(e) => setSubLevel(e.target.value)}>
            {options.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="flex gap-2 pt-1">
        <Button type="button" variant="secondary" className="flex-1 normal-case" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="accent" className="flex-[2]" disabled={saving}>
          {saving ? "Saving…" : team ? "Save Team" : "Add Team"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea, Checkbox } from "@/components/ui/input";
import { LocationAutocomplete } from "@/components/ui/location-autocomplete";
import { Button } from "@/components/ui/button";
import { updateListingAction } from "@/lib/actions/listings";
import {
  ageGroupsFor,
  competitivePreferenceOptions,
  LOCATION_TBD_VALUE,
  OTHER_SUB_LEVEL,
  refFeeOptions,
  subLevelsFor,
  timeWindowOptions,
  travelRadiusOptions,
} from "@/lib/taxonomy";
import type { Gender, Level, Listing } from "@/lib/types";

export function EditListingDialog({
  listing,
  open,
  onClose,
}: {
  listing: Listing;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [level, setLevel] = useState<Level>(listing.level);
  const [gender, setGender] = useState<Gender>(listing.gender);
  // A listing's sub-level might already be a custom value typed in last time (not one of the
  // default options and not literally "Other"); treat that the same as picking "Other" so the
  // dropdown and fill-in both show the real value instead of a blank, unmatched <select>.
  const isCustomSubLevel = !subLevelsFor(listing.level, listing.gender).includes(listing.subLevel);
  const [subLevel, setSubLevel] = useState(isCustomSubLevel ? OTHER_SUB_LEVEL : listing.subLevel);
  const [customSubLevel, setCustomSubLevel] = useState(isCustomSubLevel ? listing.subLevel : "");
  const [age, setAge] = useState(listing.age);
  const [locationTBD, setLocationTBD] = useState(listing.location === LOCATION_TBD_VALUE);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handleLevelChange(next: Level) {
    setLevel(next);
    setSubLevel(subLevelsFor(next, gender)[0]);
    setAge(ageGroupsFor(next)[0]);
  }

  function handleGenderChange(next: Gender) {
    setGender(next);
    setSubLevel(subLevelsFor(level, next)[0]);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;

    const formData = new FormData(e.currentTarget);
    if (subLevel === OTHER_SUB_LEVEL) {
      const trimmed = customSubLevel.trim();
      if (!trimmed) {
        setError("Enter the name of the league or division.");
        return;
      }
      formData.set("subLevel", trimmed);
      if (posthog.__loaded) {
        posthog.capture("custom_league_entered", { value: trimmed, level, gender });
      }
    }

    setSaving(true);
    setError(null);

    const result = await updateListingAction(listing.id, formData);
    setSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    router.refresh();
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Edit Scrimmage Listing" className="max-w-2xl">
      <form key={listing.id} onSubmit={handleSubmit} className="space-y-2.5">
        {error && (
          <p className="rounded-control border border-crit/30 bg-crit-bg px-3 py-2 text-[12px] font-semibold text-crit">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Team name & club" htmlFor="edit-teamName">
            <Input id="edit-teamName" name="teamName" defaultValue={listing.teamName} required />
          </Field>
          <Field label="League level" htmlFor="edit-level">
            <Select id="edit-level" name="level" value={level} onChange={(e) => handleLevelChange(e.target.value as Level)}>
              <option value="Club">Club Soccer</option>
              <option value="High School">High School Program</option>
              <option value="Rec">Recreational / AYSO</option>
              <option value="Futsal">Futsal</option>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Competitive level preference" htmlFor="edit-competitivePreference">
            <Select id="edit-competitivePreference" name="competitivePreference" defaultValue={listing.competitivePreference}>
              {competitivePreferenceOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <Field label="Gender" htmlFor="edit-gender">
            <Select id="edit-gender" name="gender" value={gender} onChange={(e) => handleGenderChange(e.target.value as Gender)}>
              <option value="Boys">Boys</option>
              <option value="Girls">Girls</option>
            </Select>
          </Field>
          <Field label="Age group" htmlFor="edit-age">
            <Select id="edit-age" name="age" value={age} onChange={(e) => setAge(e.target.value)}>
              {ageGroupsFor(level).map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
          </Field>
          <Field label="Sub-tier / division" htmlFor="edit-subLevel">
            <Select id="edit-subLevel" name="subLevel" value={subLevel} onChange={(e) => setSubLevel(e.target.value)}>
              {subLevelsFor(level, gender).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </div>

        {subLevel === OTHER_SUB_LEVEL && (
          <div className="grid grid-cols-1 gap-2.5">
            <Field label="Name your league or division" htmlFor="edit-customSubLevel">
              <Input
                id="edit-customSubLevel"
                value={customSubLevel}
                onChange={(e) => setCustomSubLevel(e.target.value)}
                placeholder="e.g. SoCal Premier League"
                required
              />
            </Field>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <Field label="Preferred date" htmlFor="edit-date">
            <Input id="edit-date" name="date" type="date" defaultValue={listing.date} required />
          </Field>
          <Field label="Time window" htmlFor="edit-time">
            <Select id="edit-time" name="time" defaultValue={listing.time}>
              {timeWindowOptions.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Willing to travel" htmlFor="edit-travelRadius">
            <Select id="edit-travelRadius" name="travelRadius" defaultValue={listing.travelRadius}>
              {travelRadiusOptions.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Facility / venue" htmlFor="edit-location">
            {locationTBD ? (
              <>
                <Input value="Field TBD, not yet secured" disabled />
                <input type="hidden" name="location" value={LOCATION_TBD_VALUE} />
              </>
            ) : (
              <LocationAutocomplete name="location" defaultValue={listing.location} required />
            )}
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-ink-2">
              <Checkbox checked={locationTBD} onChange={(e) => setLocationTBD(e.target.checked)} />
              Field not secured yet, mark as TBD
            </label>
          </Field>
          <Field label="Field / pitch # (optional)" htmlFor="edit-fieldNumber">
            <Input id="edit-fieldNumber" name="fieldNumber" defaultValue={listing.fieldNumber} placeholder="e.g. Stadium Pitch, Field 15" />
          </Field>
          <Field label="Home city" htmlFor="edit-homeCity">
            <Input id="edit-homeCity" name="homeCity" defaultValue={listing.homeCity} placeholder="e.g. Irvine" />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Referee fee allocation" htmlFor="edit-refFee">
            <Select id="edit-refFee" name="refFee" defaultValue={listing.refFee}>
              {refFeeOptions.map((r) => (
                <option key={r} value={r}>
                  {r === "Host Pays Ref"
                    ? "Host Pays Official"
                    : r === "Visitor Pays"
                      ? "Visitor Pays Official"
                      : r === "No Ref"
                        ? "No Referee (Self-Officiated)"
                        : r}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Home uniform color (optional)" htmlFor="edit-homeColor">
            <Input id="edit-homeColor" name="homeColor" defaultValue={listing.homeColor} placeholder="e.g. White (light colors)" />
          </Field>
          <Field label="Away uniform color (optional)" htmlFor="edit-awayColor">
            <Input id="edit-awayColor" name="awayColor" defaultValue={listing.awayColor} placeholder="e.g. Navy (dark colors)" />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <Field label="Notes (optional)" htmlFor="edit-notes">
            <Textarea id="edit-notes" name="notes" rows={2} defaultValue={listing.notes} />
          </Field>
          <div className="flex flex-col justify-center gap-2 rounded-control border border-rule bg-paper p-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="isHosting" defaultChecked={listing.isHosting} />
              We have field time secured (hosting)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="hasFieldFee" defaultChecked={listing.hasFieldFee} />
              Requires field rental fee share
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="hydrationStation" defaultChecked={listing.hydrationStation} />
              Hydration station
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="canopiesForOpponent" defaultChecked={listing.canopiesForOpponent} />
              Canopies included for opponent
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="isRecorded" defaultChecked={listing.isRecorded} />
              Game is recorded
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="lightsAvailable" defaultChecked={listing.lightsAvailable} />
              Lights available
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
              <Checkbox name="athleticTrainer" defaultChecked={listing.athleticTrainer} />
              Athletic trainer on-site
            </label>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="secondary" className="flex-1 normal-case" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" className="flex-[2]" disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

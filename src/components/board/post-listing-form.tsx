"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import posthog from "posthog-js";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { LocationAutocomplete } from "@/components/ui/location-autocomplete";
import { Button } from "@/components/ui/button";
import { createListingAction } from "@/lib/actions/listings";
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
import { cn } from "@/lib/cn";
import type { Gender, Level, RefFee, TimeWindow } from "@/lib/types";

export interface SavedTeam {
  id: string;
  teamName: string;
  level: Level;
  gender: Gender;
  ageGroup: string;
  subLevel: string;
  homeCity: string | null;
}

type DatePick = "thisSat" | "thisSun" | "nextSat" | "custom";

const HOST_RADIUS = "Host Pitch Only (0 mi)";
const awayRadiusOptions = travelRadiusOptions.filter((r) => r !== HOST_RADIUS);

const refFeeLabels: Record<RefFee, string> = {
  "50/50 Split": "50/50 Split",
  "Host Pays Ref": "Host Pays",
  "Visitor Pays": "Visitor Pays",
  "No Ref": "No Ref (Self-Officiated)",
};

const amenityChips: { name: string; label: string }[] = [
  { name: "hasFieldFee", label: "Field rental fee share" },
  { name: "hydrationStation", label: "Hydration / water" },
  { name: "lightsAvailable", label: "Lights available" },
  { name: "athleticTrainer", label: "Athletic trainer on-site" },
  { name: "canopiesForOpponent", label: "Canopies for opponent" },
  { name: "isRecorded", label: "Game recorded" },
];

function toLocalISO(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The upcoming Saturday/Sunday counting today, so "This Sat" on a Saturday means today.
function upcoming(dayOfWeek: number, extraWeeks = 0) {
  const d = new Date();
  d.setDate(d.getDate() + ((dayOfWeek - d.getDay() + 7) % 7) + extraWeeks * 7);
  return d;
}

function datePickDate(pick: Exclude<DatePick, "custom">) {
  if (pick === "thisSat") return upcoming(6);
  if (pick === "thisSun") return upcoming(0);
  return upcoming(6, 1);
}

function shortDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function teamFields(team: SavedTeam | undefined) {
  if (!team) {
    return { teamName: "", level: "Club" as Level, gender: "Boys" as Gender, age: ageGroupsFor("Club")[6], subLevel: subLevelsFor("Club", "Boys")[0], customSubLevel: "", homeCity: "" };
  }
  const known = subLevelsFor(team.level, team.gender).includes(team.subLevel);
  return {
    teamName: team.teamName,
    level: team.level,
    gender: team.gender,
    age: team.ageGroup,
    subLevel: known ? team.subLevel : OTHER_SUB_LEVEL,
    customSubLevel: known ? "" : team.subLevel,
    homeCity: team.homeCity ?? "",
  };
}

export function PostListingForm({
  isLoggedIn,
  teams = [],
  profileCity,
}: {
  isLoggedIn: boolean;
  teams?: SavedTeam[];
  profileCity?: string | null;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const initial = teamFields(teams[0]);
  const [teamName, setTeamName] = useState(initial.teamName);
  const [level, setLevel] = useState<Level>(initial.level);
  const [gender, setGender] = useState<Gender>(initial.gender);
  const [age, setAge] = useState(initial.age);
  const [subLevel, setSubLevel] = useState(initial.subLevel);
  const [customSubLevel, setCustomSubLevel] = useState(initial.customSubLevel);
  const [homeCity, setHomeCity] = useState(initial.homeCity || profileCity || "");
  const [showTeamDetails, setShowTeamDetails] = useState(teams.length === 0);
  const [hosting, setHosting] = useState(true);
  const [locationTBD, setLocationTBD] = useState(false);
  const [datePick, setDatePick] = useState<DatePick>("thisSat");
  const [time, setTime] = useState<TimeWindow>("Morning");
  const [refFee, setRefFee] = useState<RefFee>("50/50 Split");
  const [competitivePreference, setCompetitivePreference] = useState("Similar");
  const [justPosted, setJustPosted] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showAuthGate, setShowAuthGate] = useState(false);

  function applyTeam(id: string) {
    setTeamId(id);
    const f = teamFields(teams.find((t) => t.id === id));
    setTeamName(f.teamName);
    setLevel(f.level);
    setGender(f.gender);
    setAge(f.age);
    setSubLevel(f.subLevel);
    setCustomSubLevel(f.customSubLevel);
    setHomeCity(f.homeCity || profileCity || "");
    setShowTeamDetails(!id);
  }

  function handleLevelChange(next: Level) {
    setLevel(next);
    setSubLevel(subLevelsFor(next, gender)[0]);
    setAge(ageGroupsFor(next)[0]);
  }

  function handleGenderChange(next: Gender) {
    setGender(next);
    setSubLevel(subLevelsFor(level, next)[0]);
  }

  function handleContinue() {
    if (!isLoggedIn) {
      setShowAuthGate(true);
      return;
    }
    const form = formRef.current;
    if (!form) return;
    // A collapsed team section still holds required inputs; open it so the browser can point
    // at whichever one is empty instead of failing silently on a hidden field.
    if (!form.checkValidity()) {
      setShowTeamDetails(true);
      requestAnimationFrame(() => form.reportValidity());
      return;
    }
    if (subLevel === OTHER_SUB_LEVEL && !customSubLevel.trim()) {
      setShowTeamDetails(true);
      setError("Enter the name of the league or division.");
      return;
    }
    setError(null);
    setStep(2);
    window.scrollTo({ top: (form.getBoundingClientRect().top + window.scrollY) - 80, behavior: "smooth" });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    if (!isLoggedIn) {
      setShowAuthGate(true);
      return;
    }

    const form = e.currentTarget;
    const formData = new FormData(form);

    if (subLevel === OTHER_SUB_LEVEL) {
      const trimmed = customSubLevel.trim();
      if (!trimmed) {
        setStep(1);
        setShowTeamDetails(true);
        setError("Enter the name of the league or division.");
        return;
      }
      formData.set("subLevel", trimmed);
      // Lets Javi see which custom leagues coaches type in and how often, to decide which ones
      // to promote to the permanent dropdown.
      if (posthog.__loaded) {
        posthog.capture("custom_league_entered", { value: trimmed, level, gender });
      }
    }

    formData.set("date", datePick === "custom" ? String(formData.get("customDate") || "") : toLocalISO(datePickDate(datePick)));

    setSubmitting(true);
    setError(null);
    const result = await createListingAction(formData);
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setJustPosted(teamName);
    form.reset();
    applyTeam(teamId);
    setStep(1);
    setHosting(true);
    setLocationTBD(false);
    setDatePick("thisSat");
    setTime("Morning");
    setRefFee("50/50 Split");
    setCompetitivePreference("Similar");
    setTimeout(() => setJustPosted(null), 5000);
  }

  const selectedTeam = teams.find((t) => t.id === teamId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
    >
    <Card className="relative mx-auto max-w-3xl overflow-hidden p-3.5 md:p-4">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-pitch/10 blur-3xl" />

      <div className="mb-1.5 text-center">
        <span className="inline-flex rounded-pill border border-pitch/25 bg-pitch-bg px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-pitch-ink">
          Step {step} of 2
        </span>
        <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-ink">
          {step === 1 ? "Post a Scrimmage Request" : "Optional: Help Secure Your Scrimmage"}
        </h2>
      </div>

      <AnimatePresence>
        {justPosted && (
          <Banner key="posted" tone="good" icon={<CheckCircle2 size={14} strokeWidth={2.5} />}>
            Published. {justPosted} is now live on the board.
          </Banner>
        )}
        {error && (
          <Banner key="error" tone="crit" icon={<AlertCircle size={14} strokeWidth={2.5} />}>
            {error}
          </Banner>
        )}
        {showAuthGate && (
          <motion.div
            key="auth"
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col gap-2 overflow-hidden rounded-control border border-gold/30 bg-gold-bg px-3 py-2 text-[13px] font-semibold text-gold-ink sm:flex-row sm:items-center sm:justify-between"
          >
            <span>Create a free account to publish your listing.</span>
            <span className="flex shrink-0 gap-1.5">
              <Link href="/login" className="rounded-control border border-gold/40 px-2.5 py-1 text-[12px] font-bold hover:bg-gold/10">
                Log In
              </Link>
              <Link href="/signup" className="rounded-control bg-gold px-2.5 py-1 text-[12px] font-bold text-gold-contrast hover:brightness-105">
                Sign Up
              </Link>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
        {/* Both steps stay mounted so step 1's answers are still in the form when step 2 submits. */}
        <div className={cn("space-y-3", step !== 1 && "hidden")}>
          <Section title="Who is playing?">
            {teams.length > 0 && (
              <Select aria-label="Your team" value={teamId} onChange={(e) => applyTeam(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.teamName}</option>
                ))}
                <option value="">Another team (enter details)</option>
              </Select>
            )}

            {selectedTeam && !showTeamDetails && (
              <div className="flex items-center justify-between gap-2 rounded-control border border-rule bg-paper px-2.5 py-1.5 text-[12px]">
                <span className="font-semibold text-ink-2">
                  {gender} {age} · {level} · {subLevel === OTHER_SUB_LEVEL ? customSubLevel : subLevel}
                </span>
                <button type="button" onClick={() => setShowTeamDetails(true)} className="shrink-0 font-bold text-pitch hover:underline">
                  Change
                </button>
              </div>
            )}

            <div className={cn("space-y-2.5", !showTeamDetails && "hidden")}>
              <Field label="Team name & club" htmlFor="teamName">
                <Input id="teamName" name="teamName" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="e.g. Irvine Strikers FC" required />
              </Field>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="League level" htmlFor="level">
                  <Select id="level" name="level" value={level} onChange={(e) => handleLevelChange(e.target.value as Level)}>
                    <option value="Club">Club</option>
                    <option value="High School">High School</option>
                    <option value="Rec">Rec / AYSO</option>
                    <option value="Futsal">Futsal</option>
                  </Select>
                </Field>
                <Field label="Gender" htmlFor="gender">
                  <Select id="gender" name="gender" value={gender} onChange={(e) => handleGenderChange(e.target.value as Gender)}>
                    <option value="Boys">Boys</option>
                    <option value="Girls">Girls</option>
                  </Select>
                </Field>
                <Field label="Age group" htmlFor="age">
                  <Select id="age" name="age" value={age} onChange={(e) => setAge(e.target.value)}>
                    {ageGroupsFor(level).map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Sub-tier / division" htmlFor="subLevel">
                  <Select id="subLevel" name="subLevel" value={subLevel} onChange={(e) => setSubLevel(e.target.value)}>
                    {subLevelsFor(level, gender).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              {subLevel === OTHER_SUB_LEVEL && (
                <Field label="Name your league or division" htmlFor="customSubLevel">
                  <Input id="customSubLevel" value={customSubLevel} onChange={(e) => setCustomSubLevel(e.target.value)} placeholder="e.g. SoCal Premier League" />
                </Field>
              )}
            </div>

            <Field label="Home city" htmlFor="homeCity">
              <Input id="homeCity" name="homeCity" value={homeCity} onChange={(e) => setHomeCity(e.target.value)} placeholder="e.g. Irvine" />
            </Field>
          </Section>

          <Section title="Field status">
            <PillGroup
              options={[
                { value: "host", label: "Hosting (have field)" },
                { value: "away", label: "Willing to travel" },
              ]}
              value={hosting ? "host" : "away"}
              onChange={(v) => setHosting(v === "host")}
              columns={2}
            />
            {hosting ? (
              <>
                <input type="hidden" name="isHosting" value="on" />
                <input type="hidden" name="travelRadius" value={HOST_RADIUS} />
                <Field label="Facility / venue" htmlFor="location">
                  {locationTBD ? (
                    <>
                      <Input value="Field TBD, not yet secured" disabled />
                      <input type="hidden" name="location" value={LOCATION_TBD_VALUE} />
                    </>
                  ) : (
                    <LocationAutocomplete name="location" placeholder="Start typing, e.g. Great Park, Irvine CA" required />
                  )}
                </Field>
                <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-2">
                  <input type="checkbox" className="h-4 w-4 accent-pitch" checked={locationTBD} onChange={(e) => setLocationTBD(e.target.checked)} />
                  Field not locked in yet, mark as TBD
                </label>
                <Field label="Field / pitch # (optional)" htmlFor="fieldNumber">
                  <Input id="fieldNumber" name="fieldNumber" placeholder="e.g. Field 15" />
                </Field>
              </>
            ) : (
              <>
                <input type="hidden" name="location" value={LOCATION_TBD_VALUE} />
                <p className="text-[12px] text-muted">
                  Traveling from <span className="font-bold text-ink-2">{homeCity || "your home city"}</span>. Opponents with a field will reach out.
                </p>
                <Field label="How far will you travel?" htmlFor="travelRadius">
                  <Select id="travelRadius" name="travelRadius" defaultValue="Up to 25 miles">
                    {awayRadiusOptions.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </Select>
                </Field>
              </>
            )}
          </Section>

          <Section title="When?">
            <PillGroup
              options={(["thisSat", "thisSun", "nextSat"] as const).map((p): { value: string; label: ReactNode } => ({
                value: p,
                label: (
                  <span suppressHydrationWarning>
                    {p === "thisSat" ? "This Sat" : p === "thisSun" ? "This Sun" : "Next Sat"}
                    <span className="block text-[11px] font-semibold opacity-75" suppressHydrationWarning>
                      {shortDate(datePickDate(p))}
                    </span>
                  </span>
                ),
              })).concat([{ value: "custom", label: <span>Pick date<span className="block text-[11px] font-semibold opacity-75">Custom</span></span> }])}
              value={datePick}
              onChange={(v) => setDatePick(v as DatePick)}
              columns={4}
            />
            {datePick === "custom" && (
              <Input name="customDate" type="date" min={toLocalISO(new Date())} aria-label="Custom date" required />
            )}
            <input type="hidden" name="time" value={time} />
            <PillGroup
              options={timeWindowOptions.map((t) => ({ value: t, label: t }))}
              value={time}
              onChange={(v) => setTime(v as TimeWindow)}
              columns={3}
            />
          </Section>

          <Section title="Referee fee">
            <input type="hidden" name="refFee" value={refFee} />
            <PillGroup
              options={refFeeOptions.map((r) => ({ value: r, label: refFeeLabels[r] }))}
              value={refFee}
              onChange={(v) => setRefFee(v as RefFee)}
              columns={2}
            />
          </Section>

          <Button type="button" variant="accent" size="lg" className="w-full" onClick={handleContinue}>
            Continue
          </Button>
        </div>

        <div className={cn("space-y-3", step !== 2 && "hidden")}>
          <p className="text-center text-[12px] text-muted">All optional. Extra details help the other coach say yes faster.</p>

          <Section title="Looking for">
            <input type="hidden" name="competitivePreference" value={competitivePreference} />
            <PillGroup
              options={competitivePreferenceOptions.map((c) => ({ value: c, label: `${c} opponent` }))}
              value={competitivePreference}
              onChange={setCompetitivePreference}
              columns={3}
            />
          </Section>

          <Section title="Uniforms">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Home color" htmlFor="homeColor">
                <Input id="homeColor" name="homeColor" placeholder="e.g. White" />
              </Field>
              <Field label="Away color" htmlFor="awayColor">
                <Input id="awayColor" name="awayColor" placeholder="e.g. Navy" />
              </Field>
            </div>
          </Section>

          <Section title="Quick details">
            <div className="flex flex-wrap gap-1.5">
              {amenityChips.map((c) => (
                <label key={c.name} className="cursor-pointer">
                  <input type="checkbox" name={c.name} className="peer sr-only" />
                  <span className="inline-flex min-h-9 items-center rounded-pill border border-rule-2 bg-surface px-3 text-[12px] font-semibold text-ink-2 transition-colors peer-checked:border-pitch peer-checked:bg-pitch-bg peer-checked:text-pitch-ink peer-focus-visible:ring-2 peer-focus-visible:ring-pitch/30">
                    {c.label}
                  </span>
                </label>
              ))}
            </div>
          </Section>

          <Field label="Notes" htmlFor="notes">
            <Textarea id="notes" name="notes" rows={2} placeholder="Match format, expectations, anything else worth flagging." />
          </Field>

          <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
            <Button type="button" variant="ghost" size="lg" onClick={() => setStep(1)} aria-label="Back to step 1">
              <ArrowLeft size={16} />
            </Button>
            <Button type="submit" variant="secondary" size="lg" className="normal-case" disabled={submitting}>
              Skip & Publish
            </Button>
            <Button type="submit" variant="accent" size="lg" disabled={submitting}>
              {submitting ? "Publishing…" : "Publish"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
    </motion.div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}

function PillGroup({
  options,
  value,
  onChange,
  columns,
}: {
  options: { value: string; label: ReactNode }[];
  value: string;
  onChange: (value: string) => void;
  columns: 2 | 3 | 4;
}) {
  return (
    <div className={cn("grid gap-1.5", columns === 2 && "grid-cols-2", columns === 3 && "grid-cols-3", columns === 4 && "grid-cols-2 sm:grid-cols-4")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 rounded-control border px-2 py-1.5 text-[13px] font-bold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch/30",
            value === o.value ? "border-pitch bg-pitch-bg text-pitch-ink" : "border-rule-2 bg-surface text-ink-2 hover:bg-surface-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Banner({ tone, icon, children }: { tone: "good" | "crit"; icon: ReactNode; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0, marginBottom: 0 }}
      animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "flex items-center gap-2 overflow-hidden rounded-control border px-3 py-1.5 text-[13px] font-semibold",
        tone === "good" ? "border-good/30 bg-good-bg text-good" : "border-crit/30 bg-crit-bg text-crit",
      )}
    >
      <span className="flex shrink-0">{icon}</span>
      {children}
    </motion.div>
  );
}

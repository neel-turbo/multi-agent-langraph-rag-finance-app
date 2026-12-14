import { useEffect, useState, type FormEvent } from "react";

import type { UserProfile } from "../shared/types.js";
import { langgraph } from "../hooks/langgraph.js";

/** Must match where plan() in supervisorGraph.ts reads the profile from. */
const namespace = (userId: string): string[] => ["users", userId];
const KEY = "profile";

const RISK_LEVELS = ["low", "moderate", "high"] as const;

/**
 * The long-term profile every chat starts from: risk level, time horizon and country.
 * Saved in the LangGraph store, so it carries across conversations.
 */
export default function ProfileForm({ userId }: { userId: string }) {
  const [risk, setRisk] = useState("");
  const [horizon, setHorizon] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    langgraph.store
      .getItem(namespace(userId), KEY)
      .then((item) => {
        if (cancelled || !item) return;
        const profile = item.value as UserProfile;
        setRisk(profile.risk ?? "");
        setHorizon(profile.horizonYears != null ? String(profile.horizonYears) : "");
        setJurisdiction(profile.jurisdiction ?? "");
      })
      .catch((err: unknown) => !cancelled && setStatus(`Couldn't load profile (${(err as Error).message}).`));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const profile: UserProfile = {};
    if (risk) profile.risk = risk;
    const years = Number(horizon);
    if (horizon && Number.isFinite(years) && years > 0) profile.horizonYears = years;
    if (jurisdiction.trim()) profile.jurisdiction = jurisdiction.trim().toUpperCase();

    setStatus("Saving…");
    try {
      await langgraph.store.putItem(namespace(userId), KEY, profile, { index: false });
      setStatus("Saved. New questions will use it.");
    } catch (err) {
      setStatus(`Couldn't save (${(err as Error).message}).`);
    }
  };

  return (
    <details className="profile-form">
      <summary>Your profile</summary>
      <form onSubmit={save}>
        <label>
          Risk level
          <select value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option value="">Not set</option>
            {RISK_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level[0].toUpperCase() + level.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Time horizon (years)
          <input
            type="number"
            min={1}
            max={60}
            value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
            placeholder="e.g. 10"
          />
        </label>
        <label>
          Country
          <input
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
            placeholder="e.g. IN, US"
            maxLength={2}
          />
        </label>
        <button type="submit">Save profile</button>
        {status && (
          <p className="muted small" aria-live="polite">
            {status}
          </p>
        )}
      </form>
    </details>
  );
}

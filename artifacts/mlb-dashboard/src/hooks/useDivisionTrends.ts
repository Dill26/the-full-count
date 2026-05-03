import { useState, useEffect, useRef } from "react";
import { getDivisionRivals, MLB_TEAMS, TEAM_COLORS } from "@/lib/teams";

export interface RivalPoint {
  gameNumber: number;
  winPct: number;
}

export interface RivalTrend {
  teamId: number;
  name: string;
  abbreviation: string;
  color: string;
  points: RivalPoint[];
}

function processSchedule(
  json: Record<string, unknown>,
  teamId: number
): RivalPoint[] {
  const allGames = (
    (json.dates as { date: string; games: Record<string, unknown>[] }[]) ?? []
  ).flatMap((d) => (d.games ?? []).map((g) => ({ ...g, _date: d.date })));

  const finalGames = allGames.filter((g) => {
    const status = g.status as { abstractGameState?: string } | undefined;
    if (status?.abstractGameState !== "Final") return false;
    const teams = g.teams as
      | { home: { score?: unknown }; away: { score?: unknown } }
      | undefined;
    return (
      typeof teams?.home?.score === "number" &&
      typeof teams?.away?.score === "number"
    );
  });

  const byPk = new Map<number, Record<string, unknown>>();
  for (const g of finalGames) {
    const pk = g.gamePk as number;
    const existing = byPk.get(pk);
    if (!existing || (g._date as string) > (existing._date as string)) {
      byPk.set(pk, g);
    }
  }

  const sorted = Array.from(byPk.values()).sort((a, b) => {
    const d =
      (a._date as string) < (b._date as string)
        ? -1
        : (a._date as string) > (b._date as string)
        ? 1
        : 0;
    return d !== 0 ? d : (a.gamePk as number) - (b.gamePk as number);
  });

  let wins = 0;
  let losses = 0;

  return sorted.map((g, idx) => {
    const teams = g.teams as {
      home: { team: { id: number }; score: number };
      away: { team: { id: number }; score: number };
    };
    const isHome = teams.home.team.id === teamId;
    const teamScore = isHome ? teams.home.score : teams.away.score;
    const oppScore = isHome ? teams.away.score : teams.home.score;
    if (teamScore > oppScore) wins++;
    else losses++;
    const total = wins + losses;
    return { gameNumber: idx + 1, winPct: total > 0 ? wins / total : 0.5 };
  });
}

/**
 * Lazily fetches division rival trends only when `enabled` is true.
 * Caches the result for the current teamId — toggling enabled off/on
 * does NOT re-fetch. Cache resets automatically when teamId changes.
 */
export function useDivisionTrends(teamId: number | null, enabled: boolean) {
  const [rivals, setRivals] = useState<RivalTrend[]>([]);
  const [loading, setLoading] = useState(false);
  // Tracks which teamId has already been fetched so we don't re-fetch on toggle
  const fetchedForRef = useRef<number | null>(null);

  // Clear cache + rivals whenever the selected team changes
  useEffect(() => {
    fetchedForRef.current = null;
    setRivals([]);
    setLoading(false);
  }, [teamId]);

  // Fetch only when enabled, and only if not already cached for this teamId
  useEffect(() => {
    if (!teamId || !enabled) return;
    if (fetchedForRef.current === teamId) return; // already in state

    const rivalIds = getDivisionRivals(teamId);
    if (rivalIds.length === 0) return;

    let cancelled = false;
    fetchedForRef.current = teamId;
    setLoading(true);

    const today = new Date().toISOString().slice(0, 10);

    Promise.all(
      rivalIds.map((id) =>
        fetch(
          `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${id}&season=2026&gameType=R&startDate=2026-03-01&endDate=${today}`
        )
          .then((r) => r.json())
          .then((json) => {
            const team = MLB_TEAMS.find((t) => t.id === id);
            return {
              teamId: id,
              name: team?.name ?? String(id),
              abbreviation: team?.abbreviation ?? String(id),
              color: TEAM_COLORS[id] ?? "#888888",
              points: processSchedule(json, id),
            };
          })
          .catch(() => {
            const team = MLB_TEAMS.find((t) => t.id === id);
            return {
              teamId: id,
              name: team?.name ?? String(id),
              abbreviation: team?.abbreviation ?? String(id),
              color: TEAM_COLORS[id] ?? "#888888",
              points: [] as RivalPoint[],
            };
          })
      )
    ).then((results) => {
      if (!cancelled) {
        setRivals(results.filter((r) => r.points.length > 0));
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [teamId, enabled]);

  return { rivals, loading };
}

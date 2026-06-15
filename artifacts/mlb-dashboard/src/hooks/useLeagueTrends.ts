import { useState, useEffect } from "react";
import { MLB_TEAMS } from "@/lib/teams";

export interface TeamL10 {
  teamId: number;
  teamName: string;
  wins: number;
  losses: number;
}

export interface PlayerStat {
  playerId: number;
  playerName: string;
  teamName: string;
  value: string;
}

export interface LeagueTrendsData {
  hottestTeams: TeamL10[];
  coldestTeams: TeamL10[];
  hrLeaders: PlayerStat[];
  avgLeaders: PlayerStat[];
  opsLeaders: PlayerStat[];
  eraLeaders: PlayerStat[];
  hrLaggards: PlayerStat[];
  avgLaggards: PlayerStat[];
  opsLaggards: PlayerStat[];
  eraLaggards: PlayerStat[];
}

export function getMostRecentSeason(): number {
  const now = new Date();
  const month = now.getMonth();
  const day = now.getDate();
  if (month < 2 || (month === 2 && day < 20)) return now.getFullYear() - 1;
  return now.getFullYear();
}

async function fetchStandingsL10(season: number): Promise<{ hottest: TeamL10[]; coldest: TeamL10[] }> {
  const res = await fetch(
    `https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
  );
  if (!res.ok) throw new Error("Failed to fetch standings");
  const data = await res.json();

  const teams: TeamL10[] = [];
  for (const division of data.records ?? []) {
    for (const teamRecord of division.teamRecords ?? []) {
      // The standard standings response includes splitRecords with a "lastTen" entry —
      // this is MLB's official L10 record, not a manual calculation.
      const splitRecords: Array<{ type: string; wins: number; losses: number }> =
        teamRecord.records?.splitRecords ?? [];
      const l10 = splitRecords.find((r) => r.type === "lastTen");
      if (!l10) continue;
      // The standings API returns short names (e.g. "Yankees") — resolve the
      // full name from MLB_TEAMS by ID so Dashboard's exact-match lookup works.
      const fullName = MLB_TEAMS.find((t) => t.id === teamRecord.team.id)?.name
        ?? teamRecord.team.name;
      teams.push({
        teamId: teamRecord.team.id,
        teamName: fullName,
        wins: l10.wins,
        losses: l10.losses,
      });
    }
  }

  // Sort all 30 teams by L10 wins (desc), then fewest L10 losses as tiebreak
  const sorted = [...teams].sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  // Top 5 = hottest; bottom 5 reversed so coldest (#1) = fewest wins
  return {
    hottest: sorted.slice(0, 5),
    coldest: sorted.slice(-5).reverse(),
  };
}

function formatHitValue(sortStat: string, stat: Record<string, string>): string {
  if (sortStat === "avg" || sortStat === "obp" || sortStat === "slg") {
    return stat[sortStat] ?? "";
  }
  if (sortStat === "ops") {
    const n = parseFloat(stat.ops ?? "");
    return isNaN(n) ? "" : n.toFixed(3).replace(/^0\./, ".");
  }
  return String(stat[sortStat] ?? "");
}

async function fetchHittingStat(
  season: number,
  sortStat: string,
  order: "asc" | "desc",
  playerPool: "All" | "qualified",
  limit: number
): Promise<PlayerStat[]> {
  const res = await fetch(
    `https://statsapi.mlb.com/api/v1/stats?stats=season&group=hitting&season=${season}&playerPool=${playerPool}&sortStat=${sortStat}&order=${order}&limit=${limit}`
  );
  if (!res.ok) throw new Error("Failed to fetch hitting stats");
  const data = await res.json();
  return (data.stats?.[0]?.splits ?? []).map(
    (s: { player: { fullName: string }; team: { name: string }; stat: Record<string, string> }) => ({
      playerId: 0,
      playerName: s.player?.fullName,
      teamName: s.team?.name,
      value: formatHitValue(sortStat, s.stat ?? {}),
    })
  );
}

async function fetchPitchingStat(
  season: number,
  order: "asc" | "desc",
  limit: number
): Promise<PlayerStat[]> {
  const res = await fetch(
    `https://statsapi.mlb.com/api/v1/stats?stats=season&group=pitching&season=${season}&playerPool=qualified&sortStat=era&order=${order}&limit=${limit}`
  );
  if (!res.ok) throw new Error("Failed to fetch pitching stats");
  const data = await res.json();
  return (data.stats?.[0]?.splits ?? []).map(
    (s: { player: { fullName: string }; team: { name: string }; stat: { era: string } }) => ({
      playerId: 0,
      playerName: s.player?.fullName,
      teamName: s.team?.name,
      value: s.stat?.era,
    })
  );
}

export function useLeagueTrends() {
  const [data, setData] = useState<LeagueTrendsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const season = getMostRecentSeason();

    Promise.all([
      fetchStandingsL10(season),
      fetchHittingStat(season, "homeRuns", "desc", "All", 5),
      fetchHittingStat(season, "avg", "desc", "qualified", 5),
      fetchHittingStat(season, "ops", "desc", "qualified", 5),
      fetchPitchingStat(season, "asc", 5),
      fetchHittingStat(season, "homeRuns", "asc", "qualified", 5),
      fetchHittingStat(season, "avg", "asc", "qualified", 5),
      fetchHittingStat(season, "ops", "asc", "qualified", 5),
      fetchPitchingStat(season, "desc", 5),
    ])
      .then(([standings, hrLeaders, avgLeaders, opsLeaders, eraLeaders, hrLaggards, avgLaggards, opsLaggards, eraLaggards]) => {
        setData({
          hottestTeams: standings.hottest,
          coldestTeams: standings.coldest,
          hrLeaders,
          avgLeaders,
          opsLeaders,
          eraLeaders,
          hrLaggards,
          avgLaggards,
          opsLaggards,
          eraLaggards,
        });
      })
      .catch(() => setError("Failed to load league data. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  return { data, loading, error };
}

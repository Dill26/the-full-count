import { useState, useEffect, useRef } from "react";
import { MLB_TEAMS } from "@/lib/teams";

export interface PlayerSuggestion {
  id: number;
  fullName: string;
  teamName: string;
}

export interface PlayerDetails {
  id: number;
  fullName: string;
  teamName: string;
  position: string;
  primaryPositionType: string;
  hittingStats: HittingStats | null;
  pitchingStats: PitchingStats | null;
}

export interface HittingStats {
  avg: string;
  homeRuns: number;
  rbi: number;
  obp: string;
  slg: string;
  ops: string;
  gamesPlayed: number;
}

export interface PitchingStats {
  era: string;
  wins: number;
  losses: number;
  whip: string;
  strikeOuts: number;
  inningsPitched: string;
  gamesStarted: number;
}

function getTeamName(teamId: number): string {
  return MLB_TEAMS.find((t) => t.id === teamId)?.name ?? "Unknown Team";
}

function getMostRecentSeason(): number {
  const now = new Date();
  const month = now.getMonth(); // 0-indexed: 0=Jan, 2=Mar
  const day = now.getDate();
  // Switch to the new season year on March 20. MLB Opening Day has never
  // fallen before March 20 in the modern era, so this is a safe cutoff.
  if (month < 2 || (month === 2 && day < 20)) {
    return now.getFullYear() - 1;
  }
  return now.getFullYear();
}

export function usePlayerSearch() {
  const [allPlayers, setAllPlayers] = useState<PlayerSuggestion[]>([]);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlayerSuggestion[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerDetails | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load full player roster once on mount
  useEffect(() => {
    const season = getMostRecentSeason();
    fetch(
      `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id,fullName,currentTeam`
    )
      .then((r) => r.json())
      .then((data) => {
        const players: PlayerSuggestion[] = (data.people ?? []).map(
          (p: { id: number; fullName: string; currentTeam?: { id: number } }) => ({
            id: p.id,
            fullName: p.fullName,
            teamName: p.currentTeam?.id ? getTeamName(p.currentTeam.id) : "",
          })
        );
        setAllPlayers(players);
      })
      .catch(() => {
        // non-fatal — search will just return nothing
      });
  }, []);

  // Debounced search filter
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = setTimeout(() => {
      const q = query.toLowerCase();
      const results = allPlayers
        .filter((p) => p.fullName.toLowerCase().includes(q))
        .slice(0, 8);
      setSuggestions(results);
    }, 150);
  }, [query, allPlayers]);

  async function selectPlayer(player: PlayerSuggestion) {
    setQuery(player.fullName);
    setSuggestions([]);
    setLoadingStats(true);
    setStatsError(null);
    setSelectedPlayer(null);

    const season = getMostRecentSeason();

    try {
      const [infoRes, hittingRes, pitchingRes] = await Promise.all([
        fetch(`https://statsapi.mlb.com/api/v1/people/${player.id}?hydrate=currentTeam`),
        fetch(
          `https://statsapi.mlb.com/api/v1/people/${player.id}/stats?stats=season&season=${season}&group=hitting`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/people/${player.id}/stats?stats=season&season=${season}&group=pitching`
        ),
      ]);

      const [infoData, hittingData, pitchingData] = await Promise.all([
        infoRes.json(),
        hittingRes.json(),
        pitchingRes.json(),
      ]);

      const info = infoData.people?.[0];
      const hStat = hittingData.stats?.[0]?.splits?.[0]?.stat ?? null;
      const pStat = pitchingData.stats?.[0]?.splits?.[0]?.stat ?? null;

      const posCode = info?.primaryPosition?.abbreviation ?? info?.primaryPosition?.code ?? "";
      const posType = info?.primaryPosition?.type ?? "";

      const hittingStats: HittingStats | null =
        hStat && hStat.avg
          ? {
              avg: hStat.avg,
              homeRuns: hStat.homeRuns,
              rbi: hStat.rbi,
              obp: hStat.obp,
              slg: hStat.slg,
              ops: hStat.ops,
              gamesPlayed: hStat.gamesPlayed,
            }
          : null;

      const pitchingStats: PitchingStats | null =
        pStat && pStat.era
          ? {
              era: pStat.era,
              wins: pStat.wins,
              losses: pStat.losses,
              whip: pStat.whip,
              strikeOuts: pStat.strikeOuts,
              inningsPitched: pStat.inningsPitched,
              gamesStarted: pStat.gamesStarted,
            }
          : null;

      setSelectedPlayer({
        id: player.id,
        fullName: info?.fullName ?? player.fullName,
        teamName: info?.currentTeam?.name ?? player.teamName,
        position: posCode,
        primaryPositionType: posType,
        hittingStats,
        pitchingStats,
      });
    } catch {
      setStatsError("Failed to load player stats. Please try again.");
    } finally {
      setLoadingStats(false);
    }
  }

  function clearPlayer() {
    setQuery("");
    setSuggestions([]);
    setSelectedPlayer(null);
    setStatsError(null);
  }

  return {
    query,
    setQuery,
    suggestions,
    allPlayers,
    selectedPlayer,
    loadingStats,
    statsError,
    selectPlayer,
    clearPlayer,
    playersLoaded: allPlayers.length > 0,
  };
}

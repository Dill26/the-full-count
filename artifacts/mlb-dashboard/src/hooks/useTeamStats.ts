import { useState, useEffect } from "react";

export interface TeamStats {
  wins: number | null;
  losses: number | null;
  avg: string | null;
  homeRuns: number | null;
  era: string | null;
  strikeOuts: number | null;
  runDifferential: number | null;
}

export function useTeamStats(teamId: number | null) {
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) {
      setStats(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setStats(null);

    async function fetchStats() {
      try {
        const season = 2026;

        const [hittingRes, pitchingRes, standingsRes] = await Promise.all([
          fetch(
            `https://statsapi.mlb.com/api/v1/teams/${teamId}/stats?stats=season&group=hitting&season=${season}&sportId=1`
          ),
          fetch(
            `https://statsapi.mlb.com/api/v1/teams/${teamId}/stats?stats=season&group=pitching&season=${season}&sportId=1`
          ),
          fetch(
            `https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=${season}&standingsType=regularSeason`
          ),
        ]);

        if (!hittingRes.ok || !pitchingRes.ok || !standingsRes.ok) {
          throw new Error("API error");
        }

        const [hittingData, pitchingData, standingsData] = await Promise.all([
          hittingRes.json(),
          pitchingRes.json(),
          standingsRes.json(),
        ]);

        const hitting = hittingData.stats?.[0]?.splits?.[0]?.stat ?? null;
        const pitching = pitchingData.stats?.[0]?.splits?.[0]?.stat ?? null;

        let wins: number | null = null;
        let losses: number | null = null;
        let runDifferential: number | null = null;
        for (const division of standingsData.records ?? []) {
          for (const teamRecord of division.teamRecords ?? []) {
            if (teamRecord.team?.id === teamId) {
              wins = teamRecord.wins ?? null;
              losses = teamRecord.losses ?? null;
              runDifferential = teamRecord.runDifferential ?? null;
              break;
            }
          }
          if (wins !== null) break;
        }

        setStats({
          wins,
          losses,
          avg: hitting?.avg ?? null,
          homeRuns: hitting?.homeRuns ?? null,
          era: pitching?.era ?? null,
          strikeOuts: pitching?.strikeOuts ?? null,
          runDifferential,
        });
      } catch (err) {
        setError("Failed to load team stats.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [teamId]);

  return { stats, loading, error };
}

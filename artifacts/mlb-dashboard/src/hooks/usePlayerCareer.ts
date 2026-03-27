import { useState, useEffect } from "react";

export interface HitYear {
  season: string;
  homeRuns: number;
  avg: number;
  rbi: number;
  obp: number;
  slg: number;
  gamesPlayed: number;
  hits: number;
  atBats: number;
}

export interface PitchYear {
  season: string;
  era: number;
  strikeOuts: number;
  whip: number;
  wins: number;
  inningsPitched: number;
  gamesPlayed: number;
  gamesStarted: number;
  earnedRuns: number;
  totalOuts: number;
  walksAndHits: number;
}

export interface PlayerCareer {
  hitYears: HitYear[];
  pitchYears: PitchYear[];
}

function parseIP(ip: string | undefined): number {
  if (!ip) return 0;
  const parts = ip.split(".");
  const full = parseInt(parts[0] ?? "0", 10);
  const thirds = parseInt(parts[1] ?? "0", 10);
  return full + thirds / 3;
}

function parseRate(r: string | undefined): number {
  if (!r || r === "-.--" || r === ".---") return 0;
  return parseFloat(r);
}

export function usePlayerCareer(playerId: number | null) {
  const [career, setCareer] = useState<PlayerCareer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!playerId) {
      setCareer(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setCareer(null);

    async function fetchCareer() {
      try {
        const [hitRes, pitchRes] = await Promise.all([
          fetch(
            `https://statsapi.mlb.com/api/v1/people/${playerId}/stats?stats=yearByYear&group=hitting&sportId=1&leagueListId=mlb_hist`
          ),
          fetch(
            `https://statsapi.mlb.com/api/v1/people/${playerId}/stats?stats=yearByYear&group=pitching&sportId=1&leagueListId=mlb_hist`
          ),
        ]);

        const [hitData, pitchData] = await Promise.all([
          hitRes.json(),
          pitchRes.json(),
        ]);

        // Group hitting splits by season, aggregating multi-team seasons
        const hitMap = new Map<string, HitYear>();
        for (const split of hitData.stats?.[0]?.splits ?? []) {
          const yr = split.season as string;
          if (!yr) continue;
          const s = split.stat ?? {};
          const existing = hitMap.get(yr);
          if (existing) {
            existing.homeRuns += s.homeRuns ?? 0;
            existing.rbi += s.rbi ?? 0;
            existing.gamesPlayed += s.gamesPlayed ?? 0;
            existing.hits += s.hits ?? 0;
            existing.atBats += s.atBats ?? 0;
          } else {
            hitMap.set(yr, {
              season: yr,
              homeRuns: s.homeRuns ?? 0,
              avg: parseRate(s.avg),
              rbi: s.rbi ?? 0,
              obp: parseRate(s.obp),
              slg: parseRate(s.slg),
              gamesPlayed: s.gamesPlayed ?? 0,
              hits: s.hits ?? 0,
              atBats: s.atBats ?? 0,
            });
          }
        }
        // Recalculate avg from aggregated hits/AB for multi-team seasons
        for (const hy of hitMap.values()) {
          if (hy.atBats > 0) {
            hy.avg = Math.round((hy.hits / hy.atBats) * 1000) / 1000;
          }
        }

        // Group pitching splits by season
        const pitchMap = new Map<string, PitchYear>();
        for (const split of pitchData.stats?.[0]?.splits ?? []) {
          const yr = split.season as string;
          if (!yr) continue;
          const s = split.stat ?? {};
          const ipDecimal = parseIP(s.inningsPitched);
          const existing = pitchMap.get(yr);
          if (existing) {
            existing.strikeOuts += s.strikeOuts ?? 0;
            existing.wins += s.wins ?? 0;
            existing.inningsPitched += ipDecimal;
            existing.gamesPlayed += s.gamesPlayed ?? 0;
            existing.gamesStarted += s.gamesStarted ?? 0;
            existing.earnedRuns += s.earnedRuns ?? 0;
            existing.totalOuts += Math.round(ipDecimal * 3);
            existing.walksAndHits += (s.baseOnBalls ?? 0) + (s.hits ?? 0);
          } else {
            pitchMap.set(yr, {
              season: yr,
              era: parseRate(s.era),
              strikeOuts: s.strikeOuts ?? 0,
              whip: parseRate(s.whip),
              wins: s.wins ?? 0,
              inningsPitched: ipDecimal,
              gamesPlayed: s.gamesPlayed ?? 0,
              gamesStarted: s.gamesStarted ?? 0,
              earnedRuns: s.earnedRuns ?? 0,
              totalOuts: Math.round(ipDecimal * 3),
              walksAndHits: (s.baseOnBalls ?? 0) + (s.hits ?? 0),
            });
          }
        }
        // Recalculate ERA and WHIP from aggregated data
        for (const py of pitchMap.values()) {
          if (py.totalOuts > 0) {
            py.era = Math.round((py.earnedRuns / (py.totalOuts / 3)) * 9 * 100) / 100;
            py.whip = Math.round((py.walksAndHits / (py.totalOuts / 3)) * 100) / 100;
          }
        }

        const sortByYear = (a: { season: string }, b: { season: string }) =>
          parseInt(a.season) - parseInt(b.season);

        setCareer({
          hitYears: Array.from(hitMap.values())
            .filter((y) => y.atBats > 0 || y.gamesPlayed > 0)
            .sort(sortByYear),
          pitchYears: Array.from(pitchMap.values())
            .filter((y) => y.totalOuts > 0 || y.gamesPlayed > 0)
            .sort(sortByYear),
        });
      } catch (err) {
        console.error(err);
        setError("Failed to load career stats.");
      } finally {
        setLoading(false);
      }
    }

    fetchCareer();
  }, [playerId]);

  return { career, loading, error };
}

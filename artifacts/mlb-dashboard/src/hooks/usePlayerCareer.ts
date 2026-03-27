import { useState, useEffect } from "react";

export interface HitYear {
  season: string;
  teamId: number;
  teamName: string;
  homeRuns: number;
  avg: number;
  rbi: number;
  obp: number;
  slg: number;
  ops: number;
  gamesPlayed: number;
  hits: number;
  atBats: number;
}

export interface PitchYear {
  season: string;
  teamId: number;
  teamName: string;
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

        // Track which team had the most games per season (for traded players)
        const hitTeamGP = new Map<string, Map<number, { id: number; name: string; gp: number }>>();
        const hitMap = new Map<string, HitYear>();

        for (const split of hitData.stats?.[0]?.splits ?? []) {
          const yr = split.season as string;
          if (!yr) continue;
          // Skip combined "2 Teams" totals rows the API sometimes inserts for traded players
          if ((split.numTeams ?? 1) > 1) continue;
          const s = split.stat ?? {};
          const teamId: number = split.team?.id ?? 0;
          const teamName: string = split.team?.name ?? "";
          const gp: number = s.gamesPlayed ?? 0;

          // Team tracking
          if (!hitTeamGP.has(yr)) hitTeamGP.set(yr, new Map());
          const tmap = hitTeamGP.get(yr)!;
          const existing = tmap.get(teamId);
          tmap.set(teamId, existing
            ? { ...existing, gp: existing.gp + gp }
            : { id: teamId, name: teamName, gp }
          );

          // Stat aggregation
          const hy = hitMap.get(yr);
          if (hy) {
            hy.homeRuns += s.homeRuns ?? 0;
            hy.rbi += s.rbi ?? 0;
            hy.gamesPlayed += gp;
            hy.hits += s.hits ?? 0;
            hy.atBats += s.atBats ?? 0;
          } else {
            hitMap.set(yr, {
              season: yr,
              teamId,
              teamName,
              homeRuns: s.homeRuns ?? 0,
              avg: parseRate(s.avg),
              rbi: s.rbi ?? 0,
              obp: parseRate(s.obp),
              slg: parseRate(s.slg),
              ops: parseRate(s.ops),
              gamesPlayed: gp,
              hits: s.hits ?? 0,
              atBats: s.atBats ?? 0,
            });
          }
        }

        // Assign primary team (most games) and recalculate AVG
        for (const [yr, hy] of hitMap.entries()) {
          const tmap = hitTeamGP.get(yr);
          if (tmap) {
            let best = { id: hy.teamId, name: hy.teamName, gp: 0 };
            for (const t of tmap.values()) {
              if (t.gp > best.gp) best = t;
            }
            hy.teamId = best.id;
            hy.teamName = best.name;
          }
          if (hy.atBats > 0) {
            hy.avg = Math.round((hy.hits / hy.atBats) * 1000) / 1000;
          }
          hy.ops = Math.round((hy.obp + hy.slg) * 1000) / 1000;
        }

        // --- Pitching ---
        const pitchTeamGP = new Map<string, Map<number, { id: number; name: string; gp: number }>>();
        const pitchMap = new Map<string, PitchYear>();

        for (const split of pitchData.stats?.[0]?.splits ?? []) {
          const yr = split.season as string;
          if (!yr) continue;
          // Skip combined "2 Teams" totals rows the API sometimes inserts for traded players
          if ((split.numTeams ?? 1) > 1) continue;
          const s = split.stat ?? {};
          const teamId: number = split.team?.id ?? 0;
          const teamName: string = split.team?.name ?? "";
          const gp: number = s.gamesPlayed ?? 0;
          const ipDecimal = parseIP(s.inningsPitched);

          // Team tracking
          if (!pitchTeamGP.has(yr)) pitchTeamGP.set(yr, new Map());
          const tmap = pitchTeamGP.get(yr)!;
          const existing = tmap.get(teamId);
          tmap.set(teamId, existing
            ? { ...existing, gp: existing.gp + gp }
            : { id: teamId, name: teamName, gp }
          );

          // Stat aggregation
          const py = pitchMap.get(yr);
          if (py) {
            py.strikeOuts += s.strikeOuts ?? 0;
            py.wins += s.wins ?? 0;
            py.inningsPitched += ipDecimal;
            py.gamesPlayed += gp;
            py.gamesStarted += s.gamesStarted ?? 0;
            py.earnedRuns += s.earnedRuns ?? 0;
            py.totalOuts += Math.round(ipDecimal * 3);
            py.walksAndHits += (s.baseOnBalls ?? 0) + (s.hits ?? 0);
          } else {
            pitchMap.set(yr, {
              season: yr,
              teamId,
              teamName,
              era: parseRate(s.era),
              strikeOuts: s.strikeOuts ?? 0,
              whip: parseRate(s.whip),
              wins: s.wins ?? 0,
              inningsPitched: ipDecimal,
              gamesPlayed: gp,
              gamesStarted: s.gamesStarted ?? 0,
              earnedRuns: s.earnedRuns ?? 0,
              totalOuts: Math.round(ipDecimal * 3),
              walksAndHits: (s.baseOnBalls ?? 0) + (s.hits ?? 0),
            });
          }
        }

        // Assign primary team and recalculate ERA/WHIP
        for (const [yr, py] of pitchMap.entries()) {
          const tmap = pitchTeamGP.get(yr);
          if (tmap) {
            let best = { id: py.teamId, name: py.teamName, gp: 0 };
            for (const t of tmap.values()) {
              if (t.gp > best.gp) best = t;
            }
            py.teamId = best.id;
            py.teamName = best.name;
          }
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

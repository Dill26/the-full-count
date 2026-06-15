import { useState, useEffect } from "react";

export interface TeamRankings {
  record: string;
  avg: string;
  hr: string;
  era: string;
  ks: string;
  runDiff: string;
}

// Standard competition ranking: rank = number of teams strictly better + 1.
// Ties receive the T- prefix.
function rankValue(allValues: number[], target: number, ascending: boolean): string {
  if (!allValues.length || isNaN(target)) return "—";
  const betterCount = allValues.filter((v) =>
    ascending ? v < target : v > target
  ).length;
  const rank = betterCount + 1;
  const tied = allValues.filter((v) => v === target).length > 1;
  return tied ? `T-${rank}` : `#${rank}`;
}

export function useTeamRankings(teamId: number | null) {
  const [rankings, setRankings] = useState<TeamRankings | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!teamId) {
      setRankings(null);
      return;
    }

    setLoading(true);
    setRankings(null);

    const season = 2026;

    Promise.all([
      fetch(
        `https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=${season}&standingsType=regularSeason`
      ).then((r) => r.json()),
      fetch(
        `https://statsapi.mlb.com/api/v1/teams/stats?season=${season}&stats=season&group=hitting&sportId=1`
      ).then((r) => r.json()),
      fetch(
        `https://statsapi.mlb.com/api/v1/teams/stats?season=${season}&stats=season&group=pitching&sportId=1`
      ).then((r) => r.json()),
    ])
      .then(([standingsData, hittingData, pitchingData]) => {
        // ── Standings: win % and run differential ──────────────────────────
        const allWinPcts: number[] = [];
        const allRunDiffs: number[] = [];
        let targetWinPct = NaN;
        let targetRunDiff = NaN;

        for (const div of standingsData.records ?? []) {
          for (const tr of div.teamRecords ?? []) {
            const id: number = tr.team?.id;
            const w: number = tr.wins ?? 0;
            const l: number = tr.losses ?? 0;
            const pct = w + l > 0 ? w / (w + l) : 0;
            const rd: number = tr.runDifferential ?? 0;
            allWinPcts.push(pct);
            allRunDiffs.push(rd);
            if (id === teamId) {
              targetWinPct = pct;
              targetRunDiff = rd;
            }
          }
        }

        // ── Hitting: team AVG and HR ────────────────────────────────────────
        const hittingSplits: any[] = hittingData.stats?.[0]?.splits ?? [];
        const allAvgs: number[] = [];
        const allHRs: number[] = [];
        let targetAvg = NaN;
        let targetHR = NaN;

        for (const split of hittingSplits) {
          const id: number = split.team?.id;
          const avg = parseFloat(split.stat?.avg ?? "");
          const hr: number = split.stat?.homeRuns ?? NaN;
          if (!isNaN(avg)) allAvgs.push(avg);
          if (!isNaN(hr)) allHRs.push(hr);
          if (id === teamId) {
            targetAvg = avg;
            targetHR = hr;
          }
        }

        // ── Pitching: ERA and K's ───────────────────────────────────────────
        const pitchingSplits: any[] = pitchingData.stats?.[0]?.splits ?? [];
        const allEras: number[] = [];
        const allKs: number[] = [];
        let targetEra = NaN;
        let targetKs = NaN;

        for (const split of pitchingSplits) {
          const id: number = split.team?.id;
          const era = parseFloat(split.stat?.era ?? "");
          const ks: number = split.stat?.strikeOuts ?? NaN;
          if (!isNaN(era)) allEras.push(era);
          if (!isNaN(ks)) allKs.push(ks);
          if (id === teamId) {
            targetEra = era;
            targetKs = ks;
          }
        }

        setRankings({
          record:  rankValue(allWinPcts,  targetWinPct,  false), // highest win% = #1
          avg:     rankValue(allAvgs,     targetAvg,     false), // highest avg  = #1
          hr:      rankValue(allHRs,      targetHR,      false), // most HRs     = #1
          era:     rankValue(allEras,     targetEra,     true),  // lowest ERA   = #1
          ks:      rankValue(allKs,       targetKs,      false), // most K's     = #1
          runDiff: rankValue(allRunDiffs, targetRunDiff, false), // best RD      = #1
        });
      })
      .catch(() => setRankings(null))
      .finally(() => setLoading(false));
  }, [teamId]);

  return { rankings, loading };
}

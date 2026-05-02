import { useState, useEffect } from "react";

export interface GamePoint {
  gameNumber: number;
  winPct: number;
  wins: number;
  losses: number;
  result: "W" | "L";
  teamScore: number;
  oppScore: number;
  isHome: boolean;
  opponent: string;
  date: string;
}

export interface WinLossTrendData {
  points: GamePoint[];
  currentWins: number;
  currentLosses: number;
}

export function useWinLossTrend(teamId: number | null) {
  const [data, setData] = useState<WinLossTrendData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    const today = new Date().toISOString().slice(0, 10);

    fetch(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${teamId}&season=2026&gameType=R&startDate=2026-03-01&endDate=${today}`
    )
      .then((r) => {
        if (!r.ok) throw new Error("fetch failed");
        return r.json();
      })
      .then((json) => {
        if (cancelled) return;

        // Flatten all games across all dates, tagging each with its date string
        const allGames: Record<string, unknown>[] = (json.dates ?? []).flatMap(
          (d: { date: string; games: Record<string, unknown>[] }) =>
            (d.games ?? []).map((g) => ({ ...g, _date: d.date }))
        );

        // Only process completed games with valid scores
        // (postponed games can appear as "Final" with undefined scores — exclude them)
        const finalGames = allGames.filter((g) => {
          if (
            (g.status as { abstractGameState: string })?.abstractGameState !==
            "Final"
          )
            return false;
          const teams = g.teams as {
            home: { score?: number };
            away: { score?: number };
          };
          return (
            typeof teams?.home?.score === "number" &&
            typeof teams?.away?.score === "number"
          );
        });

        // Deduplicate by gamePk — a rescheduled game can appear twice; keep the
        // entry on its actual played date (latest _date for that gamePk).
        const byPk = new Map<number, Record<string, unknown>>();
        for (const g of finalGames) {
          const pk = g.gamePk as number;
          const existing = byPk.get(pk);
          if (
            !existing ||
            (g._date as string) > (existing._date as string)
          ) {
            byPk.set(pk, g);
          }
        }

        // Sort by actual game date first, then gamePk as a tiebreaker for
        // doubleheaders. Pure gamePk order does NOT match chronological order.
        const sorted = Array.from(byPk.values()).sort((a, b) => {
          const dateDiff =
            (a._date as string) < (b._date as string)
              ? -1
              : (a._date as string) > (b._date as string)
              ? 1
              : 0;
          return dateDiff !== 0
            ? dateDiff
            : (a.gamePk as number) - (b.gamePk as number);
        });

        let wins = 0;
        let losses = 0;

        const points: GamePoint[] = sorted.map((g, idx) => {
          const teams = g.teams as {
            home: { team: { id: number; name: string }; score?: number };
            away: { team: { id: number; name: string }; score?: number };
          };

          const isHome = teams.home.team.id === teamId;
          const teamSide = isHome ? teams.home : teams.away;
          const oppSide = isHome ? teams.away : teams.home;

          const teamScore = teamSide.score ?? 0;
          const oppScore = oppSide.score ?? 0;
          const isWin = teamScore > oppScore;

          if (isWin) wins++;
          else losses++;

          const total = wins + losses;

          return {
            gameNumber: idx + 1,
            winPct: total > 0 ? wins / total : 0.5,
            wins,
            losses,
            result: isWin ? "W" : "L",
            teamScore,
            oppScore,
            isHome,
            opponent: oppSide.team.name ?? "Unknown",
            date: (g._date as string) ?? "",
          };
        });

        setData({ points, currentWins: wins, currentLosses: losses });
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load season schedule.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [teamId]);

  return { data, loading, error };
}

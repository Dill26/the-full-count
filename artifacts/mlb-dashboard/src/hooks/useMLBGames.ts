import { useState, useEffect } from "react";

interface Game {
  gamePk: number;
  gameDate: string;
  teams: {
    away: { team: { id: number; name: string }; score?: number };
    home: { team: { id: number; name: string }; score?: number };
  };
  status: { abstractGameState: string };
}

export function useMLBGames(teamId: number | null) {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) {
      setGames([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setGames([]);

    async function fetchGames() {
      try {
        const fmt = (d: Date) => d.toISOString().slice(0, 10);

        // Look back up to 400 days to capture the most recent season
        // regardless of current date (handles off-season, spring training, etc.)
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(endDate.getDate() - 400);

        // Include regular season (R), postseason rounds (F,D,L,W,P), and spring training (S)
        const gameTypes = "R,S,F,D,L,W,P";

        const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${teamId}&startDate=${fmt(startDate)}&endDate=${fmt(endDate)}&gameType=${gameTypes}&hydrate=linescore`;

        const res = await fetch(url);
        if (!res.ok) throw new Error(`API error: ${res.status}`);

        const data = await res.json();

        const allGames: Game[] = [];
        for (const date of data.dates ?? []) {
          for (const game of date.games ?? []) {
            allGames.push(game);
          }
        }

        const finalGames = allGames
          .filter((g) => g.status.abstractGameState === "Final")
          .sort((a, b) => new Date(b.gameDate).getTime() - new Date(a.gameDate).getTime())
          .slice(0, 5);

        setGames(finalGames);
      } catch (err) {
        setError("Failed to load games. Please try again.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchGames();
  }, [teamId]);

  return { games, loading, error };
}

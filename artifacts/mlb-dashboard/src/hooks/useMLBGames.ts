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

        // Determine the current MLB season year using the same March 20 cutoff
        // used by the rest of the app: before March 20 = prior year, else current year.
        const now = new Date();
        const month = now.getMonth();
        const day = now.getDate();
        const season =
          month < 2 || (month === 2 && day < 20)
            ? now.getFullYear() - 1
            : now.getFullYear();

        // Scope the window strictly to the current season so no prior-season
        // or spring training games bleed through.
        const startDate = `${season}-01-01`;
        const endDate = fmt(now);

        // gameTypes=R,F,D,L,W: regular season + all playoff rounds,
        // excludes spring training (S) and exhibition (E).
        const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${teamId}&startDate=${startDate}&endDate=${endDate}&gameTypes=R,F,D,L,W`;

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

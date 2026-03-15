import { useState, useEffect } from "react";

export interface CareerLeader {
  rank: number;
  playerId: number;
  playerName: string;
  teamName: string;
  isActive: boolean;
  careerValue: number;
  record: number;
  gap: number;
  pct: number;
}

export interface CareerCategory {
  id: string;
  label: string;
  record: number;
  recordHolder: string;
  leaders: CareerLeader[];
}

const CATEGORIES = [
  {
    id: "hr",
    label: "Career Home Runs",
    record: 762,
    recordHolder: "Barry Bonds",
    leaderCategory: "homeRuns",
    statGroup: "hitting",
  },
  {
    id: "hits",
    label: "Career Hits",
    record: 4256,
    recordHolder: "Pete Rose",
    leaderCategory: "hits",
    statGroup: "hitting",
  },
  {
    id: "k",
    label: "Career Strikeouts (Pitcher)",
    record: 5714,
    recordHolder: "Nolan Ryan",
    leaderCategory: "strikeouts",
    statGroup: "pitching",
  },
  {
    id: "rbi",
    label: "Career RBI",
    record: 2297,
    recordHolder: "Hank Aaron",
    leaderCategory: "rbi",
    statGroup: "hitting",
  },
] as const;

function getMostRecentSeason(): number {
  const now = new Date();
  return now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
}

export function useRecordWatch() {
  const [categories, setCategories] = useState<CareerCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    async function fetchAll() {
      const season = getMostRecentSeason();

      // Fetch active player IDs for this season (single lightweight call)
      const rosterRes = await fetch(
        `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id`
      );
      const rosterData = await rosterRes.json();
      const activeIds = new Set<number>(
        (rosterData.people ?? []).map((p: { id: number }) => p.id)
      );

      // Fetch career leaders for all 4 categories in parallel
      const categoryResults = await Promise.all(
        CATEGORIES.map(async (cat) => {
          const url = `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cat.leaderCategory}&leaderGameTypes=R&statGroup=${cat.statGroup}&statType=career&sportId=1&limit=50`;
          const res = await fetch(url);
          const data = await res.json();
          const rawLeaders = data.leagueLeaders?.[0]?.leaders ?? [];

          const SIXTY_PCT = cat.record * 0.6;

          // Mark active/retired, filter, then sort and cap
          const enriched = rawLeaders
            .map((l: { rank: number; value: string; person: { id: number; fullName: string }; team?: { name: string } }) => {
              const id = l.person?.id;
              const isActive = activeIds.has(id);
              const val = Number(l.value);
              return {
                playerId: id,
                playerName: l.person?.fullName ?? "",
                teamName: l.team?.name ?? "",
                isActive,
                careerValue: val,
                record: cat.record,
                gap: cat.record - val,
                pct: Math.min(val / cat.record, 1),
              };
            })
            .filter((p: { isActive: boolean; careerValue: number }) =>
              p.isActive || p.careerValue >= SIXTY_PCT
            );

          // Sort: active first (by value desc), then retired (by value desc)
          const active = enriched
            .filter((p: { isActive: boolean }) => p.isActive)
            .sort((a: { careerValue: number }, b: { careerValue: number }) => b.careerValue - a.careerValue);

          const retired = enriched
            .filter((p: { isActive: boolean }) => !p.isActive)
            .sort((a: { careerValue: number }, b: { careerValue: number }) => b.careerValue - a.careerValue)
            .slice(0, 2); // max 2 retired

          const combined = [...active, ...retired].slice(0, 5);

          const leaders: CareerLeader[] = combined.map((p, i) => ({
            rank: i + 1,
            ...p,
          }));

          return {
            id: cat.id,
            label: cat.label,
            record: cat.record,
            recordHolder: cat.recordHolder,
            leaders,
          } as CareerCategory;
        })
      );

      setCategories(categoryResults);
    }

    fetchAll()
      .catch(() => setError("Failed to load record data. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  return { categories, loading, error };
}

import { useState, useEffect } from "react";

export interface CareerLeader {
  allTimeRank: number;
  isEstimatedRank: boolean;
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

interface CategoryConfig {
  id: string;
  label: string;
  record: number;
  recordHolder: string;
  careerLeaderCategory: string;
  seasonLeaderCategory: string;
  statGroup: "hitting" | "pitching";
  statKey: string;
  minActiveThreshold: number;
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: "hr",
    label: "Career Home Runs",
    record: 762,
    recordHolder: "Barry Bonds",
    careerLeaderCategory: "homeRuns",
    seasonLeaderCategory: "homeRuns",
    statGroup: "hitting",
    statKey: "homeRuns",
    minActiveThreshold: 150,
  },
  {
    id: "hits",
    label: "Career Hits",
    record: 4256,
    recordHolder: "Pete Rose",
    careerLeaderCategory: "hits",
    seasonLeaderCategory: "hits",
    statGroup: "hitting",
    statKey: "hits",
    minActiveThreshold: 1500,
  },
  {
    id: "k",
    label: "Career Strikeouts (Pitcher)",
    record: 5714,
    recordHolder: "Nolan Ryan",
    careerLeaderCategory: "strikeouts",
    seasonLeaderCategory: "strikeouts",
    statGroup: "pitching",
    statKey: "strikeOuts",
    minActiveThreshold: 1500,
  },
  {
    id: "rbi",
    label: "Career RBI",
    record: 2297,
    recordHolder: "Hank Aaron",
    careerLeaderCategory: "rbi",
    seasonLeaderCategory: "runsBattedIn",
    statGroup: "hitting",
    statKey: "rbi",
    minActiveThreshold: 500,
  },
];

function getMostRecentSeason(): number {
  const now = new Date();
  return now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
}

interface EnrichedPlayer {
  playerId: number;
  playerName: string;
  teamName: string;
  careerValue: number;
  allTimeRank: number;
  isEstimatedRank: boolean;
  isActive: boolean;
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

      // Load active roster IDs
      const rosterRes = await fetch(
        `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id`
      );
      const rosterData = await rosterRes.json();
      const activeIds = new Set<number>(
        (rosterData.people ?? []).map((p: { id: number }) => p.id)
      );

      const results = await Promise.all(
        CATEGORIES.map((cfg) => processCategory(cfg, activeIds, season))
      );

      setCategories(results);
    }

    async function processCategory(
      cfg: CategoryConfig,
      activeIds: Set<number>,
      season: number
    ): Promise<CareerCategory> {
      // Fetch all-time career leaders and current season leaders in parallel
      const [careerRes, seasonRes] = await Promise.all([
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.careerLeaderCategory}&leaderGameTypes=R&statGroup=${cfg.statGroup}&statType=career&sportId=1&limit=200`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.seasonLeaderCategory}&season=${season}&sportId=1&limit=100${cfg.statGroup === "pitching" ? "&statGroup=pitching" : ""}`
        ),
      ]);
      const [careerData, seasonData] = await Promise.all([
        careerRes.json(),
        seasonRes.json(),
      ]);

      const careerEntries: {
        rank: number;
        value: string;
        person: { id: number; fullName: string };
        team?: { name: string };
      }[] = careerData.leagueLeaders?.[0]?.leaders ?? [];

      // Build map: playerId → {careerValue, exactRank, name, team}
      const careerMap = new Map<
        number,
        { careerValue: number; allTimeRank: number; playerName: string; teamName: string }
      >();

      // Sorted values from the career list for rank estimation
      const sortedCareerValues: number[] = [];

      careerEntries.forEach((l) => {
        const id = l.person?.id;
        const val = Number(l.value);
        careerMap.set(id, {
          careerValue: val,
          allTimeRank: l.rank,
          playerName: l.person?.fullName ?? "",
          teamName: l.team?.name ?? "",
        });
        sortedCareerValues.push(val);
      });
      sortedCareerValues.sort((a, b) => b - a);

      // Estimate rank for a player not in the career top list
      function estimateRank(val: number): number {
        return sortedCareerValues.filter((v) => v > val).length + 1;
      }

      // Find active season leaders not in the career top list
      const seasonLeaders: {
        person: { id: number; fullName: string };
        team?: { name: string };
      }[] = seasonData.leagueLeaders?.[0]?.leaders ?? [];

      const missingActiveIds: number[] = [];
      const seasonTeamMap = new Map<number, string>();

      seasonLeaders.forEach((l) => {
        const id = l.person?.id;
        if (!id) return;
        seasonTeamMap.set(id, l.team?.name ?? "");
        if (activeIds.has(id) && !careerMap.has(id)) {
          missingActiveIds.push(id);
        }
      });

      // Batch-fetch career stats for active players not in the career list
      if (missingActiveIds.length > 0) {
        const BATCH = 50;
        for (let i = 0; i < missingActiveIds.length; i += BATCH) {
          const chunk = missingActiveIds.slice(i, i + BATCH);
          const url = `https://statsapi.mlb.com/api/v1/people?personIds=${chunk.join(",")}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bcareer%5D)`;
          const bRes = await fetch(url);
          const bData = await bRes.json();
          (bData.people ?? []).forEach(
            (p: {
              id: number;
              fullName: string;
              stats?: { splits?: { stat?: Record<string, unknown> }[] }[];
            }) => {
              const stat = p.stats?.[0]?.splits?.[0]?.stat;
              const val = Number(stat?.[cfg.statKey] ?? 0);
              if (val >= cfg.minActiveThreshold) {
                careerMap.set(p.id, {
                  careerValue: val,
                  allTimeRank: estimateRank(val),
                  playerName: p.fullName,
                  teamName: seasonTeamMap.get(p.id) ?? "",
                });
              }
            }
          );
        }
      }

      // Build enriched list with active/retired flag
      const allPlayers: EnrichedPlayer[] = Array.from(careerMap.entries()).map(
        ([id, entry]) => ({
          playerId: id,
          playerName: entry.playerName,
          teamName: entry.teamName,
          careerValue: entry.careerValue,
          allTimeRank: entry.allTimeRank,
          isEstimatedRank: !careerEntries.some((l) => l.person?.id === id),
          isActive: activeIds.has(id),
        })
      );

      // Top 2 retired: the 2 retired players with the highest career values
      // (lowest all-time rank numbers = highest value)
      const top2Retired = allPlayers
        .filter((p) => !p.isActive)
        .sort((a, b) => a.allTimeRank - b.allTimeRank)
        .slice(0, 2);

      // Top 3 active: active players with 150+/1500+/etc career totals, by career value desc
      const top3Active = allPlayers
        .filter((p) => p.isActive && p.careerValue >= cfg.minActiveThreshold)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 3);

      // Merge and sort by all-time rank (mixed, no grouping)
      const display = [...top2Retired, ...top3Active].sort(
        (a, b) => a.allTimeRank - b.allTimeRank
      );

      const leaders: CareerLeader[] = display.map((p) => ({
        allTimeRank: p.allTimeRank,
        isEstimatedRank: p.isEstimatedRank,
        playerId: p.playerId,
        playerName: p.playerName,
        teamName: p.teamName,
        isActive: p.isActive,
        careerValue: p.careerValue,
        record: cfg.record,
        gap: cfg.record - p.careerValue,
        pct: Math.min(p.careerValue / cfg.record, 1),
      }));

      return {
        id: cfg.id,
        label: cfg.label,
        record: cfg.record,
        recordHolder: cfg.recordHolder,
        leaders,
      };
    }

    fetchAll()
      .catch(() => setError("Failed to load record data. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  return { categories, loading, error };
}

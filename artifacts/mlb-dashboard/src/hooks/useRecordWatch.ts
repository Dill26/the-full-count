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

interface CategoryConfig {
  id: string;
  label: string;
  record: number;
  recordHolder: string;
  careerLeaderCategory: string;
  seasonLeaderCategory: string;
  statGroup: "hitting" | "pitching";
  statKey: string;
  minActive: number;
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
    minActive: 150,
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
    minActive: 1500,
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
    minActive: 1500,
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
    minActive: 500,
  },
];

function getMostRecentSeason(): number {
  const now = new Date();
  return now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
}

interface PlayerEntry {
  playerId: number;
  playerName: string;
  teamName: string;
  careerValue: number;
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

      // Load active roster IDs for the season
      const rosterRes = await fetch(
        `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id`
      );
      const rosterData = await rosterRes.json();
      const activeIds = new Set<number>(
        (rosterData.people ?? []).map((p: { id: number }) => p.id)
      );

      // Process all 4 categories in parallel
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
      // 1. Fetch all-time career leaders (API max ~101 entries)
      const [careerRes, seasonRes] = await Promise.all([
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.careerLeaderCategory}&leaderGameTypes=R&statGroup=${cfg.statGroup}&statType=career&sportId=1&limit=200`
        ),
        // 2. Fetch current-season leaders to catch active players not in the career top 101
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.seasonLeaderCategory}&season=${season}&sportId=1&limit=100${cfg.statGroup === "pitching" ? "&statGroup=pitching" : ""}`
        ),
      ]);

      const [careerData, seasonData] = await Promise.all([
        careerRes.json(),
        seasonRes.json(),
      ]);

      // Build a map of playerId → career entry from the all-time list
      const careerEntries = careerData.leagueLeaders?.[0]?.leaders ?? [];
      const careerMap = new Map<number, PlayerEntry>();
      let recordHolderPlayerId = -1;

      careerEntries.forEach(
        (l: { rank: number; value: string; person: { id: number; fullName: string }; team?: { name: string } }) => {
          const id = l.person?.id;
          const val = Number(l.value);
          if (l.rank === 1) recordHolderPlayerId = id;
          careerMap.set(id, {
            playerId: id,
            playerName: l.person?.fullName ?? "",
            teamName: l.team?.name ?? "",
            careerValue: val,
          });
        }
      );

      // Find season leaders (active players) whose IDs are NOT yet in the career map
      const seasonLeaders = seasonData.leagueLeaders?.[0]?.leaders ?? [];
      const missingActiveIds: number[] = [];
      const seasonTeamMap = new Map<number, string>();

      seasonLeaders.forEach(
        (l: { person: { id: number; fullName: string }; team?: { name: string } }) => {
          const id = l.person?.id;
          if (!id) return;
          seasonTeamMap.set(id, l.team?.name ?? "");
          if (!careerMap.has(id) && activeIds.has(id)) {
            missingActiveIds.push(id);
          }
        }
      );

      // 3. Batch-fetch career stats for active players not in the career top list
      if (missingActiveIds.length > 0) {
        const BATCH = 50;
        const hydrateGroup = cfg.statGroup;
        for (let i = 0; i < missingActiveIds.length; i += BATCH) {
          const chunk = missingActiveIds.slice(i, i + BATCH);
          const url = `https://statsapi.mlb.com/api/v1/people?personIds=${chunk.join(",")}&hydrate=stats(group=%5B${hydrateGroup}%5D,type=%5Bcareer%5D)`;
          const bRes = await fetch(url);
          const bData = await bRes.json();
          (bData.people ?? []).forEach(
            (p: { id: number; fullName: string; stats?: { splits?: { stat?: Record<string, unknown> }[] }[] }) => {
              const stat = p.stats?.[0]?.splits?.[0]?.stat;
              const val = Number(stat?.[cfg.statKey] ?? 0);
              if (val >= cfg.minActive) {
                careerMap.set(p.id, {
                  playerId: p.id,
                  playerName: p.fullName,
                  teamName: seasonTeamMap.get(p.id) ?? "",
                  careerValue: val,
                });
              }
            }
          );
        }
      }

      // 4. Build enriched list: mark active/retired, apply filters
      const sixtyPct = cfg.record * 0.6;
      const all = Array.from(careerMap.values())
        .filter((e) => e.playerId !== recordHolderPlayerId) // exclude the record holder
        .map((e) => ({
          ...e,
          isActive: activeIds.has(e.playerId),
        }))
        .filter((e) =>
          (e.isActive && e.careerValue >= cfg.minActive) ||
          (!e.isActive && e.careerValue >= sixtyPct)
        );

      // Active: top 3 by career value; retired: top 2 by career value
      const active = all
        .filter((e) => e.isActive)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 3);

      const retired = all
        .filter((e) => !e.isActive)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 2);

      const leaders: CareerLeader[] = [...active, ...retired].map((e, i) => ({
        rank: i + 1,
        playerId: e.playerId,
        playerName: e.playerName,
        teamName: e.teamName,
        isActive: e.isActive,
        careerValue: e.careerValue,
        record: cfg.record,
        gap: cfg.record - e.careerValue,
        pct: Math.min(e.careerValue / cfg.record, 1),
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

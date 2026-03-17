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
    minActiveThreshold: 100,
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
    minActiveThreshold: 1000,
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

function cleanName(name: string): string {
  return name
    .replace(/,?\s+Jr\.?$/i, "")
    .replace(/,?\s+Sr\.?$/i, "")
    .replace(/\s+III$/i, "")
    .replace(/\s+II$/i, "")
    .trim();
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

      // 40-man roster — baseline "active" pool
      const rosterRes = await fetch(
        `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id`
      );
      const rosterData = await rosterRes.json();
      const rosterIds = new Set<number>(
        (rosterData.people ?? []).map((p: { id: number }) => p.id)
      );

      // "Played this season" = appeared in regular-season stat leaders.
      // statGroup=hitting required to get batting stats, not fielding.
      const [hitLeadRes, hrLeadRes, pitchLeadRes] = await Promise.all([
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=hits&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=homeRuns&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=strikeouts&season=${season}&sportId=1&limit=500&statGroup=pitching&leaderGameTypes=R`),
      ]);
      const [hitLeadData, hrLeadData, pitchLeadData] = await Promise.all([
        hitLeadRes.json(),
        hrLeadRes.json(),
        pitchLeadRes.json(),
      ]);

      const playedThisSeasonIds = new Set<number>();
      for (const data of [hitLeadData, hrLeadData, pitchLeadData]) {
        (data.leagueLeaders?.[0]?.leaders ?? []).forEach(
          (l: { person: { id: number } }) => playedThisSeasonIds.add(l.person?.id)
        );
      }

      function isActiveChaser(id: number): boolean {
        return rosterIds.has(id) && playedThisSeasonIds.has(id);
      }

      const results = await Promise.all(
        CATEGORIES.map((cfg) =>
          processCategory(cfg, isActiveChaser, playedThisSeasonIds, season)
        )
      );

      setCategories(results);
    }

    async function processCategory(
      cfg: CategoryConfig,
      isActiveChaser: (id: number) => boolean,
      playedThisSeasonIds: Set<number>,
      season: number
    ): Promise<CareerCategory> {
      type LeaderEntry = {
        rank: number;
        value: string;
        person: { id: number; fullName: string };
        team?: { name: string };
      };

      // Fetch the all-time career leaders list and this season's leaders in parallel.
      //
      // KEY FACT: The MLB Stats API career endpoint (statType=career, leaderGameTypes=R)
      // already returns correct REGULAR-SEASON-ONLY career totals inclusive of the
      // most recently completed season. These values are authoritative and must NOT
      // be supplemented with additional season stats — doing so causes double-counting.
      const [careerRes, seasonRes] = await Promise.all([
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.careerLeaderCategory}&leaderGameTypes=R&statGroup=${cfg.statGroup}&statType=career&sportId=1&limit=500`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.seasonLeaderCategory}&season=${season}&sportId=1&limit=300&statGroup=${cfg.statGroup}&leaderGameTypes=R`
        ),
      ]);
      const [careerData, seasonData] = await Promise.all([
        careerRes.json(),
        seasonRes.json(),
      ]);

      const careerEntries: LeaderEntry[] = careerData.leagueLeaders?.[0]?.leaders ?? [];

      const careerMap = new Map<
        number,
        {
          careerValue: number;
          allTimeRank: number;
          playerName: string;
          teamName: string;
          exact: boolean;
        }
      >();

      // Sorted career values used to estimate rank for players outside the top-N list
      const sortedCareerValues: number[] = [];

      careerEntries.forEach((l) => {
        const id = l.person?.id;
        const val = Number(l.value);
        careerMap.set(id, {
          careerValue: val,         // Correct RS career total — do not add season stats
          allTimeRank: l.rank,      // Correct API-provided rank
          playerName: cleanName(l.person?.fullName ?? ""),
          teamName: l.team?.name ?? "",
          exact: true,
        });
        sortedCareerValues.push(val);
      });
      sortedCareerValues.sort((a, b) => b - a);

      // Estimate rank for a player not in the career all-time list.
      // The career list caps at ~100 entries, so players ranked outside that range
      // receive an estimated rank based on comparison to those 100 reference values.
      function estimateRank(val: number): number {
        return sortedCareerValues.filter((v) => v > val).length + 1;
      }

      // Find active players from the season leaders who are not in the career leaders list.
      // These are players whose career total falls below the API's top-N cutoff.
      const seasonLeaders: LeaderEntry[] = seasonData.leagueLeaders?.[0]?.leaders ?? [];
      const missingIds: number[] = [];
      const seasonTeamMap = new Map<number, string>();

      seasonLeaders.forEach((l) => {
        const id = l.person?.id;
        if (!id) return;
        seasonTeamMap.set(id, l.team?.name ?? "");
        if (!careerMap.has(id)) missingIds.push(id);
      });

      // For players not in the top-N career list, fetch their career totals individually.
      //
      // IMPORTANT: The people endpoint type=[career] also returns complete RS career
      // totals (same as the career leaders endpoint). We use ONLY this value — we do
      // NOT add season stats on top. Both the career leaders API and the people career
      // endpoint already include all completed seasons.
      type PersonPayload = {
        id: number;
        fullName: string;
        stats?: { splits?: { stat?: Record<string, unknown> }[] }[];
      };

      if (missingIds.length > 0) {
        const BATCH = 50;
        for (let i = 0; i < missingIds.length; i += BATCH) {
          const chunk = missingIds.slice(i, i + BATCH);
          const careerBatch = await fetch(
            `https://statsapi.mlb.com/api/v1/people?personIds=${chunk.join(",")}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bcareer%5D,gameType=R)`
          ).then((r) => r.json());

          (careerBatch.people ?? []).forEach((p: PersonPayload) => {
            const stat = p.stats?.[0]?.splits?.[0]?.stat;
            // This is the complete RS career total — do not add season stats
            const careerTotal = Number(stat?.[cfg.statKey] ?? 0);
            if (careerTotal >= cfg.minActiveThreshold) {
              careerMap.set(p.id, {
                careerValue: careerTotal,
                allTimeRank: estimateRank(careerTotal),
                playerName: cleanName(p.fullName),
                teamName: seasonTeamMap.get(p.id) ?? "",
                exact: false,
              });
            }
          });
        }
      }

      // Enrich with active/retired status
      const allPlayers: EnrichedPlayer[] = Array.from(careerMap.entries()).map(
        ([id, entry]) => ({
          playerId: id,
          playerName: entry.playerName,
          teamName: entry.teamName,
          careerValue: entry.careerValue,
          allTimeRank: entry.allTimeRank,
          isEstimatedRank: !entry.exact,
          isActive: isActiveChaser(id),
        })
      );

      // Top 2 retired legends by rank
      const top2Retired = allPlayers
        .filter((p) => !p.isActive)
        .sort((a, b) => a.allTimeRank - b.allTimeRank)
        .slice(0, 2);

      // Top 3 active chasers by career total
      const top3Active = allPlayers
        .filter((p) => p.isActive && p.careerValue >= cfg.minActiveThreshold)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 3);

      // Merge and sort by rank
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

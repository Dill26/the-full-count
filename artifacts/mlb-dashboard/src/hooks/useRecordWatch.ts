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
  statGroup: "hitting" | "pitching" | "fielding";
  statKey: string;
  minActiveThreshold: number;
}

// Ordered for 3×3 grid with grid-auto-flow: column
//   Items 0-2  → left column  (Batting)
//   Items 3-5  → middle column (Pitching)
//   Items 6-8  → right column  (Other)
const CATEGORIES: CategoryConfig[] = [
  // ── LEFT COLUMN: Batting ──────────────────────────────────────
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
  // ── MIDDLE COLUMN: Pitching ───────────────────────────────────
  {
    id: "k",
    label: "Career Strikeouts",
    record: 5714,
    recordHolder: "Nolan Ryan",
    careerLeaderCategory: "strikeouts",
    seasonLeaderCategory: "strikeouts",
    statGroup: "pitching",
    statKey: "strikeOuts",
    minActiveThreshold: 1500,
  },
  {
    id: "wins",
    label: "Career Wins",
    record: 511,
    recordHolder: "Cy Young",
    careerLeaderCategory: "wins",
    seasonLeaderCategory: "wins",
    statGroup: "pitching",
    statKey: "wins",
    minActiveThreshold: 100,
  },
  {
    id: "ip",
    label: "Career Innings Pitched",
    record: 7356,
    recordHolder: "Cy Young",
    careerLeaderCategory: "inningsPitched",
    seasonLeaderCategory: "inningsPitched",
    statGroup: "pitching",
    statKey: "inningsPitched",
    minActiveThreshold: 1000,
  },
  // ── RIGHT COLUMN: Other ───────────────────────────────────────
  {
    id: "sb",
    label: "Career Stolen Bases",
    record: 1406,
    recordHolder: "Rickey Henderson",
    careerLeaderCategory: "stolenBases",
    seasonLeaderCategory: "stolenBases",
    statGroup: "hitting",
    statKey: "stolenBases",
    minActiveThreshold: 100,
  },
  {
    id: "gp",
    label: "Career Games Played",
    record: 3562,
    recordHolder: "Pete Rose",
    careerLeaderCategory: "gamesPlayed",
    seasonLeaderCategory: "gamesPlayed",
    statGroup: "hitting",
    statKey: "gamesPlayed",
    minActiveThreshold: 1000,
  },
  {
    id: "errors",
    label: "Career Errors",
    record: 1096,
    recordHolder: "Herman Long",
    careerLeaderCategory: "errors",
    seasonLeaderCategory: "errors",
    statGroup: "fielding",
    statKey: "errors",
    minActiveThreshold: 75,
  },
];

function getMostRecentSeason(): number {
  const now = new Date();
  const month = now.getMonth(); // 0-indexed: 0=Jan, 2=Mar
  const day = now.getDate();
  // Switch to the new season year on March 20. MLB Opening Day has never
  // fallen before March 20 in the modern era, so this is a safe cutoff.
  if (month < 2 || (month === 2 && day < 20)) {
    return now.getFullYear() - 1;
  }
  return now.getFullYear();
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

      // Collect season leaders across multiple stat types to build a comprehensive
      // set of players who actually played this season. This covers:
      //   • hits       → most position players
      //   • homeRuns   → power hitters specifically
      //   • gamesPlayed → broadest position player coverage (everyone who appeared)
      //   • strikeouts (pitching) → starting and relief pitchers
      //   • wins       → pitchers who earned wins
      const seasonChecks = await Promise.all([
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=hits&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`).then(r => r.json()),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=homeRuns&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`).then(r => r.json()),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=gamesPlayed&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`).then(r => r.json()),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=strikeouts&season=${season}&sportId=1&limit=500&statGroup=pitching&leaderGameTypes=R`).then(r => r.json()),
        fetch(`https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=wins&season=${season}&sportId=1&limit=500&statGroup=pitching&leaderGameTypes=R`).then(r => r.json()),
      ]);

      const playedThisSeasonIds = new Set<number>();
      for (const data of seasonChecks) {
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

      // Fetch all-time career leaders and this season's leaders in parallel.
      //
      // KEY FACT: The MLB Stats API career endpoint (statType=career, leaderGameTypes=R)
      // returns REGULAR-SEASON-ONLY career totals inclusive of the most recently
      // completed season. These values are authoritative — do NOT add season stats
      // on top (doing so causes double-counting).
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

      const sortedCareerValues: number[] = [];

      careerEntries.forEach((l) => {
        const id = l.person?.id;
        const val = Number(l.value);
        careerMap.set(id, {
          careerValue: val,
          allTimeRank: l.rank,
          playerName: cleanName(l.person?.fullName ?? ""),
          teamName: l.team?.name ?? "",
          exact: true,
        });
        sortedCareerValues.push(val);
      });
      sortedCareerValues.sort((a, b) => b - a);

      // Estimate rank for players not in the career top-N list.
      // The career list caps at ~100 entries; players outside that range
      // receive an approximation based on the 100 reference values.
      function estimateRank(val: number): number {
        return sortedCareerValues.filter((v) => v > val).length + 1;
      }

      // Find active players from the season leaders who are not in the career list.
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

      // For players not in the top-N career list, fetch their career totals.
      //
      // IMPORTANT: type=[career] already returns complete RS career totals.
      // Do NOT add season stats on top.
      //
      // For fielding stats (e.g. errors), the people endpoint returns one split
      // per defensive position. Sum across all splits to get the career total.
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
            let careerTotal: number;
            if (cfg.statGroup === "fielding") {
              // Fielding career stats are split by position — sum across all positions
              careerTotal = (p.stats?.[0]?.splits ?? []).reduce(
                (sum: number, split: { stat?: Record<string, unknown> }) =>
                  sum + Number(split.stat?.[cfg.statKey] ?? 0),
                0
              );
            } else {
              const stat = p.stats?.[0]?.splits?.[0]?.stat;
              careerTotal = Number(stat?.[cfg.statKey] ?? 0);
            }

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

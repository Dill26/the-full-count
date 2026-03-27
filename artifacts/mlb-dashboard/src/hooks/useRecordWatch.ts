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

      // A player is "active" if they are on the current season's 40-man roster.
      // We do NOT require them to have played in a game yet — early in the season
      // many roster players haven't appeared, which would incorrectly hide them.
      function isActiveChaser(id: number): boolean {
        return rosterIds.has(id);
      }

      const results = await Promise.all(
        CATEGORIES.map((cfg) =>
          processCategory(cfg, isActiveChaser, season)
        )
      );

      setCategories(results);
    }

    async function processCategory(
      cfg: CategoryConfig,
      isActiveChaser: (id: number) => boolean,
      season: number
    ): Promise<CareerCategory> {
      type LeaderEntry = {
        rank: number;
        value: string;
        person: { id: number; fullName: string };
        team?: { name: string };
      };

      // The career all-time leaders API caps at exactly 100 entries regardless of
      // the limit parameter. For categories like RBI and Hits, ZERO active players
      // appear in the top 100 — they all fall below the cutoff threshold.
      // We therefore use TWO discovery seasons for the missingIds path:
      //   • prevSeason (season-1): the most recently COMPLETED season — has
      //     comprehensive data for all players who appeared that year.
      //   • currSeason (season): the ongoing season — may be sparse early on
      //     but catches any players who are new in the current year.
      // Using only the current season's leaders causes active players to vanish
      // in the first weeks of a new season when very few games have been played.
      //
      // KEY FACT: The MLB Stats API career endpoint (statType=career, leaderGameTypes=R)
      // returns REGULAR-SEASON-ONLY career totals. The people API with
      // type=[career],gameType=R also returns regular season only. Do NOT add
      // season stats on top — doing so causes double-counting.
      const prevSeason = season - 1;
      const [careerRes, prevSeasonRes, currSeasonRes] = await Promise.all([
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.careerLeaderCategory}&leaderGameTypes=R&statGroup=${cfg.statGroup}&statType=career&sportId=1&limit=500`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.seasonLeaderCategory}&season=${prevSeason}&sportId=1&limit=300&statGroup=${cfg.statGroup}&leaderGameTypes=R`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${cfg.seasonLeaderCategory}&season=${season}&sportId=1&limit=300&statGroup=${cfg.statGroup}&leaderGameTypes=R`
        ),
      ]);
      const [careerData, prevSeasonData, currSeasonData] = await Promise.all([
        careerRes.json(),
        prevSeasonRes.json(),
        currSeasonRes.json(),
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

      // Union both previous and current season leaders to build the most
      // comprehensive possible set of candidates for the missingIds fetch.
      // Previous season gives full-season coverage; current season adds
      // any players new to this year. Current-season team names take priority.
      const seasonTeamMap = new Map<number, string>();
      const prevLeaders: LeaderEntry[] = prevSeasonData.leagueLeaders?.[0]?.leaders ?? [];
      const currLeaders: LeaderEntry[] = currSeasonData.leagueLeaders?.[0]?.leaders ?? [];

      prevLeaders.forEach((l) => {
        if (l.person?.id) seasonTeamMap.set(l.person.id, l.team?.name ?? "");
      });
      currLeaders.forEach((l) => {
        if (l.person?.id) seasonTeamMap.set(l.person.id, l.team?.name ?? "");
      });

      const missingIdsSet = new Set<number>();
      for (const l of [...prevLeaders, ...currLeaders]) {
        const id = l.person?.id;
        if (id && !careerMap.has(id)) missingIdsSet.add(id);
      }
      const missingIds = Array.from(missingIdsSet);

      // For players not in the top-N career list, fetch their full career totals.
      // We also hydrate currentTeam so that team names reflect the current season
      // even if a player was discovered via the previous season's leaders.
      //
      // For fielding stats (e.g. errors), the people endpoint returns one split
      // per defensive position. Sum across all splits to get the career total.
      type PersonPayload = {
        id: number;
        fullName: string;
        currentTeam?: { name: string };
        stats?: { splits?: { stat?: Record<string, unknown> }[] }[];
      };

      if (missingIds.length > 0) {
        const BATCH = 50;
        const batches = Array.from(
          { length: Math.ceil(missingIds.length / BATCH) },
          (_, i) => missingIds.slice(i * BATCH, (i + 1) * BATCH)
        );
        const batchResults = await Promise.all(
          batches.map((chunk) =>
            fetch(
              `https://statsapi.mlb.com/api/v1/people?personIds=${chunk.join(",")}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bcareer%5D,gameType=R),currentTeam`
            ).then((r) => r.json())
          )
        );

        for (const batchData of batchResults) {
          (batchData.people ?? []).forEach((p: PersonPayload) => {
            let careerTotal: number;
            if (cfg.statGroup === "fielding") {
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
              const teamName =
                p.currentTeam?.name ?? seasonTeamMap.get(p.id) ?? "";
              careerMap.set(p.id, {
                careerValue: careerTotal,
                allTimeRank: estimateRank(careerTotal),
                playerName: cleanName(p.fullName),
                teamName,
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

      // Sort helpers
      const sortedRetired = allPlayers
        .filter((p) => !p.isActive)
        .sort((a, b) => a.allTimeRank - b.allTimeRank);

      const top3Active = allPlayers
        .filter((p) => p.isActive && p.careerValue >= cfg.minActiveThreshold)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 3);

      // Build the retired portion of the display:
      //   • Top 2 legends (highest all-time rank among retired players)
      //   • Gatekeeper: the retired player at the rank immediately above the
      //     best active chaser. This fills the visual gap between the legends
      //     and the active players (e.g., Career Wins shows Jim Palmer #35
      //     between Walter Johnson #2 and Verlander #36).
      const legends = sortedRetired.slice(0, 2);
      let displayRetired = legends;

      if (top3Active.length > 0) {
        const bestActiveRank = top3Active[0].allTimeRank;
        const gatekeeper = sortedRetired
          .filter((p) => p.allTimeRank < bestActiveRank)
          .at(-1);
        if (gatekeeper) {
          const legendIds = new Set(legends.map((p) => p.playerId));
          if (!legendIds.has(gatekeeper.playerId)) {
            displayRetired = [...legends, gatekeeper];
          }
        }
      }

      // Merge and sort by rank
      const display = [...displayRetired, ...top3Active].sort(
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

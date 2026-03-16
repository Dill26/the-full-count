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

// Strip common name suffixes (Jr., Sr., II, III) from player display names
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

      // 40-man roster for the season — used as the base "active" pool
      const rosterRes = await fetch(
        `https://statsapi.mlb.com/api/v1/sports/1/players?season=${season}&fields=people,id`
      );
      const rosterData = await rosterRes.json();
      const rosterIds = new Set<number>(
        (rosterData.people ?? []).map((p: { id: number }) => p.id)
      );

      // "Played this season" = appeared in regular-season stat leaders.
      // Always include statGroup explicitly so we get batting hits (not fielding),
      // and use leaderGameTypes=R for regular season only.
      const [hitLeadRes, hrLeadRes, pitchLeadRes] = await Promise.all([
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=hits&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=homeRuns&season=${season}&sportId=1&limit=500&statGroup=hitting&leaderGameTypes=R`
        ),
        fetch(
          `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=strikeouts&season=${season}&sportId=1&limit=500&statGroup=pitching&leaderGameTypes=R`
        ),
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

      // A player is an "active chaser" only if they:
      //   a) were on the 40-man roster this season AND
      //   b) actually played regular season games (appear in RS stat leaders)
      // This correctly excludes injured/retired players who technically hold
      // a roster spot but did not take the field.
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

      // Fetch all-time career leaders AND regular-season leaders in parallel.
      // Always pass statGroup so the API returns the correct batting/pitching stat.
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

      // Build career map: playerId → {value, rank, name, team}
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

      // Keep sorted career values so we can estimate rank for supplemented players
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

      // Estimate rank for a player not in the career all-time list
      function estimateRank(val: number): number {
        return sortedCareerValues.filter((v) => v > val).length + 1;
      }

      // Find players from season leaders who are NOT yet in the career map
      const seasonLeaders: LeaderEntry[] = seasonData.leagueLeaders?.[0]?.leaders ?? [];
      const missingIds: number[] = [];
      const seasonTeamMap = new Map<number, string>();

      seasonLeaders.forEach((l) => {
        const id = l.person?.id;
        if (!id) return;
        seasonTeamMap.set(id, l.team?.name ?? "");
        if (!careerMap.has(id)) missingIds.push(id);
      });

      // ROOT CAUSE: the MLB API's type=[career] endpoint returns stats only through
      // the end of the PREVIOUS season — the current season is not yet rolled up.
      // For supplemented players (not in the career top list), we must fetch both
      // their pre-season career total AND their current-season total, then add them
      // to get the true career figure for an accurate all-time rank estimate.

      type PersonPayload = {
        id: number;
        fullName: string;
        stats?: { splits?: { stat?: Record<string, unknown> }[] }[];
      };

      if (missingIds.length > 0) {
        const BATCH = 50;
        for (let i = 0; i < missingIds.length; i += BATCH) {
          const chunk = missingIds.slice(i, i + BATCH);
          const ids = chunk.join(",");

          // Fetch career (through prior season) and current-season stats in parallel
          const [careerBatch, seasonBatch] = await Promise.all([
            fetch(
              `https://statsapi.mlb.com/api/v1/people?personIds=${ids}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bcareer%5D)`
            ).then((r) => r.json()),
            fetch(
              `https://statsapi.mlb.com/api/v1/people?personIds=${ids}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bseason%5D,season=${season})`
            ).then((r) => r.json()),
          ]);

          // Build season-stats lookup: id → stat value for this season
          const seasonStatMap = new Map<number, number>();
          (seasonBatch.people ?? []).forEach((p: PersonPayload) => {
            const stat = p.stats?.[0]?.splits?.[0]?.stat;
            seasonStatMap.set(p.id, Number(stat?.[cfg.statKey] ?? 0));
          });

          (careerBatch.people ?? []).forEach((p: PersonPayload) => {
            const stat = p.stats?.[0]?.splits?.[0]?.stat;
            const priorCareer = Number(stat?.[cfg.statKey] ?? 0);
            const thisSeason = seasonStatMap.get(p.id) ?? 0;
            // True current career total = prior seasons + this season
            const trueCareer = priorCareer + thisSeason;

            if (trueCareer >= cfg.minActiveThreshold) {
              careerMap.set(p.id, {
                careerValue: trueCareer,
                allTimeRank: estimateRank(trueCareer),
                playerName: cleanName(p.fullName),
                teamName: seasonTeamMap.get(p.id) ?? "",
                exact: false,
              });
            }
          });
        }
      }

      // Also correct career totals for active players already in the career leaders
      // list — their API entry is also missing the current season. Collect their IDs,
      // batch-fetch this season's stats, and add to their stored value.
      const activeInCareerList = careerEntries
        .map((l) => l.person?.id)
        .filter((id) => id && playedThisSeasonIds.has(id)) as number[];

      if (activeInCareerList.length > 0) {
        const BATCH = 50;
        for (let i = 0; i < activeInCareerList.length; i += BATCH) {
          const chunk = activeInCareerList.slice(i, i + BATCH);
          const seasonBatch = await fetch(
            `https://statsapi.mlb.com/api/v1/people?personIds=${chunk.join(",")}&hydrate=stats(group=%5B${cfg.statGroup}%5D,type=%5Bseason%5D,season=${season})`
          ).then((r) => r.json());

          (seasonBatch.people ?? []).forEach((p: PersonPayload) => {
            const existing = careerMap.get(p.id);
            if (!existing) return;
            const stat = p.stats?.[0]?.splits?.[0]?.stat;
            const thisSeason = Number(stat?.[cfg.statKey] ?? 0);
            // Update value only — keep the API-provided rank (it's close enough
            // and we can't recalculate against the full historical list)
            careerMap.set(p.id, {
              ...existing,
              careerValue: existing.careerValue + thisSeason,
            });
          });
        }
      }

      // Enrich with active/retired flag using the strict "played this season" check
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

      // Top 2 retired: 2 retired players with the highest all-time rank (most career total)
      const top2Retired = allPlayers
        .filter((p) => !p.isActive)
        .sort((a, b) => a.allTimeRank - b.allTimeRank)
        .slice(0, 2);

      // Top 3 active: active players who meet the threshold, sorted by career total desc
      const top3Active = allPlayers
        .filter((p) => p.isActive && p.careerValue >= cfg.minActiveThreshold)
        .sort((a, b) => b.careerValue - a.careerValue)
        .slice(0, 3);

      // Combine and sort in true rank order — no grouping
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

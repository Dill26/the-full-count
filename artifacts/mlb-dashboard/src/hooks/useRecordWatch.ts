import { useState, useEffect } from "react";

function getMostRecentSeason(): number {
  const now = new Date();
  return now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
}

export interface SeasonLeader {
  category: string;
  label: string;
  record: number;
  recordHolder: string;
  recordYear: number;
  leaderName: string;
  leaderTeam: string;
  leaderValue: number;
  gap: number;
  pct: number;
}

export interface CareerChaser {
  playerName: string;
  playerTeam: string;
  careerValue: number;
  record: number;
  recordHolder: string;
  gap: number;
  pct: number;
}

export interface CareerCategory {
  label: string;
  chasers: CareerChaser[];
}

const SEASON_RECORDS = [
  { category: "homeRuns", label: "Home Runs", record: 73, recordHolder: "Barry Bonds", recordYear: 2001, group: "hitting" },
  { category: "runsBattedIn", label: "RBI", record: 191, recordHolder: "Hack Wilson", recordYear: 1930, group: "hitting" },
  { category: "stolenBases", label: "Stolen Bases", record: 130, recordHolder: "Rickey Henderson", recordYear: 1982, group: "hitting" },
  { category: "strikeouts", label: "Pitcher Strikeouts", record: 383, recordHolder: "Nolan Ryan", recordYear: 1973, group: "pitching" },
  { category: "hits", label: "Hits", record: 262, recordHolder: "Ichiro Suzuki", recordYear: 2004, group: "hitting" },
];

// Player ID lookup
const PLAYER_IDS: Record<string, number> = {
  "Albert Pujols": 405395,
  "Miguel Cabrera": 408234,
  "Nelson Cruz": 457705,
  "David Ortiz": 120074,
  "Ichiro Suzuki": 400085,
  "Adrian Beltre": 407822,
  "Carlos Beltran": 136860,
  "Justin Verlander": 434378,
  "Max Scherzer": 453286,
  "Zack Greinke": 425844,
  "CC Sabathia": 282332,
};

const CAREER_CONFIGS = [
  {
    label: "Career Home Runs",
    record: 762,
    recordHolder: "Barry Bonds",
    statKey: "homeRuns",
    group: "hitting" as const,
    players: ["Albert Pujols", "Miguel Cabrera", "Nelson Cruz", "David Ortiz"],
  },
  {
    label: "Career Hits",
    record: 4256,
    recordHolder: "Pete Rose",
    statKey: "hits",
    group: "hitting" as const,
    players: ["Miguel Cabrera", "Ichiro Suzuki", "Adrian Beltre", "Albert Pujols"],
  },
  {
    label: "Career Strikeouts (Pitcher)",
    record: 5714,
    recordHolder: "Nolan Ryan",
    statKey: "strikeOuts",
    group: "pitching" as const,
    players: ["Justin Verlander", "Max Scherzer", "Zack Greinke", "CC Sabathia"],
  },
  {
    label: "Career RBI",
    record: 2297,
    recordHolder: "Hank Aaron",
    statKey: "rbi",
    group: "hitting" as const,
    players: ["Albert Pujols", "Miguel Cabrera", "David Ortiz", "Carlos Beltran"],
  },
];

export function useRecordWatch() {
  const [seasonLeaders, setSeasonLeaders] = useState<SeasonLeader[]>([]);
  const [careerCategories, setCareerCategories] = useState<CareerCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const season = getMostRecentSeason();
    setLoading(true);
    setError(null);

    async function fetchAll() {
      // ---- Season leaders ----
      const seasonPromises = SEASON_RECORDS.map(async (rec) => {
        const url = `https://statsapi.mlb.com/api/v1/stats/leaders?leaderCategories=${rec.category}&season=${season}&sportId=1&limit=1${rec.group === "pitching" ? "&group=pitching" : ""}`;
        const res = await fetch(url);
        const data = await res.json();
        const leaders = data.leagueLeaders;
        if (!leaders?.length) return null;
        // Pick the entry with the highest value (MLB overall leader)
        let best = leaders[0].leaders?.[0];
        for (const grp of leaders) {
          const top = grp.leaders?.[0];
          if (top && Number(top.value) > Number(best?.value ?? 0)) best = top;
        }
        if (!best) return null;
        const val = Number(best.value);
        return {
          category: rec.category,
          label: rec.label,
          record: rec.record,
          recordHolder: rec.recordHolder,
          recordYear: rec.recordYear,
          leaderName: best.person?.fullName ?? "Unknown",
          leaderTeam: best.team?.name ?? "",
          leaderValue: val,
          gap: rec.record - val,
          pct: Math.min(val / rec.record, 1),
        } as SeasonLeader;
      });

      // ---- Career stats ----
      // Dedupe player IDs
      const uniquePlayers = Array.from(
        new Set(CAREER_CONFIGS.flatMap((c) => c.players))
      );

      const careerFetches = Object.fromEntries(
        await Promise.all(
          uniquePlayers.map(async (name) => {
            const id = PLAYER_IDS[name];
            if (!id) return [name, { hitting: null, pitching: null }];
            const [hRes, pRes] = await Promise.all([
              fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=career&group=hitting`),
              fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=career&group=pitching`),
            ]);
            const [hData, pData] = await Promise.all([hRes.json(), pRes.json()]);
            return [
              name,
              {
                hitting: hData.stats?.[0]?.splits?.[0]?.stat ?? null,
                pitching: pData.stats?.[0]?.splits?.[0]?.stat ?? null,
              },
            ];
          })
        )
      );

      // Also fetch team names for career players
      const playerInfoFetches = Object.fromEntries(
        await Promise.all(
          uniquePlayers.map(async (name) => {
            const id = PLAYER_IDS[name];
            if (!id) return [name, ""];
            const res = await fetch(`https://statsapi.mlb.com/api/v1/people/${id}?hydrate=currentTeam`);
            const data = await res.json();
            const team = data.people?.[0]?.currentTeam?.name ?? "Retired";
            return [name, team];
          })
        )
      );

      const [seasonResults, ...rest] = await Promise.all([
        Promise.all(seasonPromises),
        Promise.resolve(careerFetches),
        Promise.resolve(playerInfoFetches),
      ]);
      void rest;

      const filteredSeason = seasonResults.filter(Boolean) as SeasonLeader[];

      const careerCats: CareerCategory[] = CAREER_CONFIGS.map((cfg) => {
        const chasers: CareerChaser[] = cfg.players
          .map((playerName) => {
            const stats = careerFetches[playerName];
            const teamName = playerInfoFetches[playerName] ?? "Retired";
            if (!stats) return null;
            const statBlock = cfg.group === "pitching" ? stats.pitching : stats.hitting;
            const val = Number(statBlock?.[cfg.statKey] ?? 0);
            if (!val) return null;
            return {
              playerName,
              playerTeam: teamName,
              careerValue: val,
              record: cfg.record,
              recordHolder: cfg.recordHolder,
              gap: cfg.record - val,
              pct: Math.min(val / cfg.record, 1),
            } as CareerChaser;
          })
          .filter(Boolean) as CareerChaser[];

        // Sort by closest to record
        chasers.sort((a, b) => b.pct - a.pct);

        return { label: cfg.label, chasers };
      });

      setSeasonLeaders(filteredSeason);
      setCareerCategories(careerCats);
    }

    fetchAll()
      .catch(() => setError("Failed to load record data. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  return { seasonLeaders, careerCategories, loading, error };
}

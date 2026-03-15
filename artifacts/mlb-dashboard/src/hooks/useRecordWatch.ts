import { useState, useEffect } from "react";

export interface CareerChaser {
  playerName: string;
  playerTeam: string;
  isActive: boolean;
  careerValue: number;
  record: number;
  recordHolder: string;
  gap: number;
  pct: number;
}

export interface CareerCategory {
  label: string;
  record: number;
  recordHolder: string;
  chasers: CareerChaser[];
}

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
  const [careerCategories, setCareerCategories] = useState<CareerCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    async function fetchAll() {
      const uniquePlayers = Array.from(
        new Set(CAREER_CONFIGS.flatMap((c) => c.players))
      );

      // Fetch career stats + player info in parallel for all unique players
      const playerData = Object.fromEntries(
        await Promise.all(
          uniquePlayers.map(async (name) => {
            const id = PLAYER_IDS[name];
            if (!id) return [name, { hitting: null, pitching: null, team: "", isActive: false }];

            const [hRes, pRes, infoRes] = await Promise.all([
              fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=career&group=hitting`),
              fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=career&group=pitching`),
              fetch(`https://statsapi.mlb.com/api/v1/people/${id}?hydrate=currentTeam`),
            ]);
            const [hData, pData, infoData] = await Promise.all([
              hRes.json(),
              pRes.json(),
              infoRes.json(),
            ]);

            const isActive = infoData.people?.[0]?.active === true;
            const lastTeam = infoData.people?.[0]?.currentTeam?.name ?? "";
            const team = isActive ? lastTeam : "Retired";

            return [
              name,
              {
                hitting: hData.stats?.[0]?.splits?.[0]?.stat ?? null,
                pitching: pData.stats?.[0]?.splits?.[0]?.stat ?? null,
                team,
                isActive,
              },
            ];
          })
        )
      );

      const careerCats: CareerCategory[] = CAREER_CONFIGS.map((cfg) => {
        const chasers: CareerChaser[] = cfg.players
          .map((playerName) => {
            const data = playerData[playerName];
            if (!data) return null;
            const statBlock = cfg.group === "pitching" ? data.pitching : data.hitting;
            const val = Number(statBlock?.[cfg.statKey] ?? 0);
            if (!val) return null;
            return {
              playerName,
              playerTeam: data.team,
              isActive: data.isActive,
              careerValue: val,
              record: cfg.record,
              recordHolder: cfg.recordHolder,
              gap: cfg.record - val,
              pct: Math.min(val / cfg.record, 1),
            } as CareerChaser;
          })
          .filter(Boolean) as CareerChaser[];

        // Sort: active first, then by closest to record
        chasers.sort((a, b) => {
          if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
          return b.pct - a.pct;
        });

        return { label: cfg.label, record: cfg.record, recordHolder: cfg.recordHolder, chasers };
      });

      setCareerCategories(careerCats);
    }

    fetchAll()
      .catch(() => setError("Failed to load record data. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  return { careerCategories, loading, error };
}

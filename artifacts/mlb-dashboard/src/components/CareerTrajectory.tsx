import { useState, useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { usePlayerCareer, type HitYear, type PitchYear } from "@/hooks/usePlayerCareer";
import type { PlayerDetails } from "@/hooks/usePlayerSearch";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const GOLD = "#8a6a2e";
const GOLD_MUTED = "rgba(138,106,46,0.45)";
const GOLD_FILL = "rgba(138,106,46,0.10)";
const GOLD_AVG = "rgba(138,106,46,0.30)";

type HitToggle = "HR" | "AVG" | "RBI" | "OBP" | "SLG";
type PitchToggle = "ERA" | "Strikeouts" | "WHIP" | "Wins" | "IP";
type Toggle = HitToggle | PitchToggle;

const HIT_TOGGLES: HitToggle[] = ["HR", "AVG", "RBI", "OBP", "SLG"];
const PITCH_TOGGLES: PitchToggle[] = ["ERA", "Strikeouts", "WHIP", "Wins", "IP"];

const COUNTING_HIT: Set<string> = new Set(["HR", "RBI"]);
const COUNTING_PITCH: Set<string> = new Set(["Strikeouts", "Wins", "IP"]);

function isCounting(toggle: Toggle): boolean {
  return COUNTING_HIT.has(toggle) || COUNTING_PITCH.has(toggle);
}

function getHitValue(year: HitYear, toggle: HitToggle): number {
  switch (toggle) {
    case "HR": return year.homeRuns;
    case "AVG": return year.avg;
    case "RBI": return year.rbi;
    case "OBP": return year.obp;
    case "SLG": return year.slg;
  }
}

function getPitchValue(year: PitchYear, toggle: PitchToggle): number {
  switch (toggle) {
    case "ERA": return year.era;
    case "Strikeouts": return year.strikeOuts;
    case "WHIP": return year.whip;
    case "Wins": return year.wins;
    case "IP": return Math.round(year.inningsPitched * 10) / 10;
  }
}

function formatValue(val: number, toggle: Toggle): string {
  if (toggle === "AVG" || toggle === "OBP" || toggle === "SLG") {
    return "." + Math.round(val * 1000).toString().padStart(3, "0");
  }
  if (toggle === "ERA" || toggle === "WHIP") {
    return val.toFixed(2);
  }
  if (toggle === "IP") {
    return val.toFixed(1);
  }
  return Math.round(val).toString();
}

interface Props {
  player: PlayerDetails;
}

export function CareerTrajectory({ player }: Props) {
  const { career, loading } = usePlayerCareer(player.id);

  const isPitcher = !!player.pitchingStats && !player.hittingStats;
  const isTwoWay = !!player.pitchingStats && !!player.hittingStats;

  const defaultToggle: Toggle = isPitcher ? "ERA" : "HR";
  const [activeToggle, setActiveToggle] = useState<Toggle>(defaultToggle);

  const toggles: Toggle[] = isTwoWay
    ? [...HIT_TOGGLES, ...PITCH_TOGGLES]
    : isPitcher
    ? PITCH_TOGGLES
    : HIT_TOGGLES;

  const isHitToggle = HIT_TOGGLES.includes(activeToggle as HitToggle);

  const chartData = useMemo(() => {
    if (!career) return null;

    const years: (HitYear | PitchYear)[] = isHitToggle
      ? career.hitYears
      : career.pitchYears;

    if (years.length === 0) return null;

    const lastSeason = 2026;
    const historical = years.filter((y) => parseInt(y.season) < lastSeason);
    const current2026 = years.find((y) => y.season === "2026");

    const labels = [
      ...historical.map((y) => y.season),
      "2026",
    ];

    const vals = historical.map((y) =>
      isHitToggle
        ? getHitValue(y as HitYear, activeToggle as HitToggle)
        : getPitchValue(y as PitchYear, activeToggle as PitchToggle)
    );

    // Career average (historical only, excludes 2026)
    const careerAvg =
      vals.length > 0
        ? vals.reduce((a, b) => a + b, 0) / vals.length
        : 0;

    // Career high index (for bigger point radius)
    const isLowerBetter = activeToggle === "ERA" || activeToggle === "WHIP";
    const careerHighIdx = vals.reduce(
      (bestIdx, v, i) =>
        isLowerBetter
          ? v < vals[bestIdx] && vals[bestIdx] > 0
            ? i
            : bestIdx
          : v > vals[bestIdx]
          ? i
          : bestIdx,
      0
    );

    // Point radii — larger for career high
    const pointRadii = vals.map((_, i) => (i === careerHighIdx ? 7 : 4));

    // 2026 projected or actual value
    let proj2026: number | null = null;
    if (current2026) {
      if (isCounting(activeToggle)) {
        const gp = isHitToggle
          ? (current2026 as HitYear).gamesPlayed
          : (current2026 as PitchYear).gamesPlayed;
        const rawVal = isHitToggle
          ? getHitValue(current2026 as HitYear, activeToggle as HitToggle)
          : getPitchValue(current2026 as PitchYear, activeToggle as PitchToggle);
        proj2026 = gp > 0 ? Math.round((rawVal / gp) * 162 * 10) / 10 : null;
      } else {
        proj2026 = isHitToggle
          ? getHitValue(current2026 as HitYear, activeToggle as HitToggle)
          : getPitchValue(current2026 as PitchYear, activeToggle as PitchToggle);
      }
    }

    // Main dataset: historical values, null for 2026
    const mainData = [...vals, null];
    // Dashed dataset: null for all historical, last historical connects to 2026 proj
    const lastActual = vals[vals.length - 1] ?? null;
    const dashedData: (number | null)[] = [
      ...vals.map(() => null),
      proj2026,
    ];
    // To connect the dashed line from last real year → 2026, also include the last real point
    if (vals.length > 0) {
      dashedData[vals.length - 1] = lastActual;
    }

    // Career avg line
    const avgData: number[] = labels.map(() => Math.round(careerAvg * 1000) / 1000);

    return {
      labels,
      vals,
      careerAvg,
      proj2026,
      mainData,
      dashedData,
      avgData,
      pointRadii,
      careerHighIdx,
    };
  }, [career, activeToggle, isHitToggle]);

  if (loading) {
    return (
      <div
        className="mt-4 flex items-center justify-center py-16"
        style={{
          backgroundColor: "var(--t-card)",
          border: "1px solid var(--t-card-border)",
          borderRadius: "8px",
        }}
      >
        <div
          className="w-6 h-6 border-2 rounded-full animate-spin"
          style={{
            borderColor: "rgba(138,106,46,0.2)",
            borderTopColor: "var(--t-win)",
          }}
        />
      </div>
    );
  }

  if (!career || (!career.hitYears.length && !career.pitchYears.length)) {
    return null;
  }

  return (
    <div
      className="mt-4 overflow-hidden"
      style={{
        backgroundColor: "var(--t-card)",
        border: "1px solid var(--t-card-border)",
        borderRadius: "8px",
      }}
    >
      {/* Header + toggles */}
      <div
        className="px-6 pt-5 pb-4"
        style={{ borderBottom: "0.5px solid var(--t-divider)" }}
      >
        <p
          style={{
            color: "var(--t-label)",
            fontSize: "9px",
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            fontWeight: 600,
            marginBottom: "12px",
          }}
        >
          Career Trajectory
        </p>

        {/* Two-way section headers */}
        {isTwoWay && (
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-2">
              <span
                style={{
                  color: "var(--t-secondary)",
                  fontSize: "9px",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Hitting
              </span>
              <div className="flex gap-1 flex-wrap">
                {HIT_TOGGLES.map((t) => (
                  <ToggleBtn
                    key={t}
                    label={t}
                    active={activeToggle === t}
                    onClick={() => setActiveToggle(t)}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span
                style={{
                  color: "var(--t-secondary)",
                  fontSize: "9px",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Pitching
              </span>
              <div className="flex gap-1 flex-wrap">
                {PITCH_TOGGLES.map((t) => (
                  <ToggleBtn
                    key={t}
                    label={t}
                    active={activeToggle === t}
                    onClick={() => setActiveToggle(t)}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {!isTwoWay && (
          <div className="flex gap-1 flex-wrap">
            {toggles.map((t) => (
              <ToggleBtn
                key={t}
                label={t}
                active={activeToggle === t}
                onClick={() => setActiveToggle(t)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="px-4 pt-4 pb-5">
        {!chartData ? (
          <div
            className="text-center py-8 text-sm"
            style={{ color: "var(--t-secondary)" }}
          >
            No career data available for this stat.
          </div>
        ) : (
          <>
            <div style={{ height: "220px" }}>
              <Line
                data={{
                  labels: chartData.labels,
                  datasets: [
                    // Career average baseline
                    {
                      label: "Career Avg",
                      data: chartData.avgData,
                      borderColor: GOLD_AVG,
                      borderWidth: 1.5,
                      borderDash: [8, 5],
                      pointRadius: 0,
                      fill: false,
                      tension: 0,
                      order: 3,
                    },
                    // Main solid line (historical)
                    {
                      label: activeToggle,
                      data: chartData.mainData,
                      borderColor: GOLD,
                      borderWidth: 2.5,
                      backgroundColor: GOLD_FILL,
                      fill: true,
                      tension: 0.3,
                      pointRadius: chartData.pointRadii.concat([0]),
                      pointBackgroundColor: GOLD,
                      pointBorderColor: GOLD,
                      pointBorderWidth: 2,
                      spanGaps: false,
                      order: 1,
                    },
                    // Dashed line: last real year → 2026 proj
                    {
                      label: isCounting(activeToggle) ? "2026 PROJ" : "2026",
                      data: chartData.dashedData,
                      borderColor: GOLD_MUTED,
                      borderWidth: 2,
                      borderDash: [6, 4],
                      backgroundColor: "transparent",
                      fill: false,
                      tension: 0.2,
                      pointRadius: chartData.dashedData.map((v, i) =>
                        i === chartData.dashedData.length - 1 && v !== null ? 6 : 0
                      ),
                      pointBackgroundColor: "transparent",
                      pointBorderColor: GOLD_MUTED,
                      pointBorderWidth: 2,
                      spanGaps: false,
                      order: 2,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  animation: { duration: 400 },
                  interaction: { mode: "index", intersect: false },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: "rgba(28,20,16,0.90)",
                      titleColor: "rgba(210,190,150,0.7)",
                      bodyColor: "#e8dcc8",
                      padding: 10,
                      cornerRadius: 6,
                      callbacks: {
                        label(ctx) {
                          if (ctx.parsed.y === null) return "";
                          const dsLabel = ctx.dataset.label ?? "";
                          const formatted = formatValue(ctx.parsed.y, activeToggle);
                          if (dsLabel === "Career Avg") {
                            return `  Career Avg: ${formatValue(chartData.careerAvg, activeToggle)}`;
                          }
                          if (dsLabel === "2026 PROJ" || dsLabel === "2026") {
                            const prefix = isCounting(activeToggle) ? "2026 PROJ" : "2026";
                            return `  ${prefix}: ${formatted}`;
                          }
                          return `  ${activeToggle}: ${formatted}`;
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: {
                        color: "rgba(28,20,16,0.06)",
                        drawTicks: false,
                      },
                      border: { display: false },
                      ticks: {
                        color: "rgba(28,20,16,0.45)",
                        font: { size: 11 },
                        maxRotation: 45,
                        autoSkip: true,
                        maxTicksLimit: 12,
                      },
                    },
                    y: {
                      grid: {
                        color: "rgba(28,20,16,0.06)",
                        drawTicks: false,
                      },
                      border: { display: false },
                      ticks: {
                        color: "rgba(28,20,16,0.45)",
                        font: { size: 11 },
                        callback(val) {
                          return formatValue(val as number, activeToggle);
                        },
                      },
                    },
                  },
                }}
              />
            </div>

            {/* Legend */}
            <div className="flex items-center gap-5 mt-3 px-1">
              <LegendItem color={GOLD} dashed={false} label={activeToggle} />
              <LegendItem
                color={GOLD_MUTED}
                dashed
                label={
                  chartData.proj2026 !== null
                    ? isCounting(activeToggle)
                      ? `2026 PROJ: ${formatValue(chartData.proj2026, activeToggle)}`
                      : `2026: ${formatValue(chartData.proj2026, activeToggle)}`
                    : "2026: no data yet"
                }
              />
              <LegendItem
                color={GOLD_AVG}
                dashed
                label={`Career Avg: ${formatValue(chartData.careerAvg, activeToggle)}`}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ToggleBtn({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 rounded text-xs font-semibold transition-colors"
      style={
        active
          ? {
              backgroundColor: "rgba(138,106,46,0.15)",
              color: "var(--t-win)",
              border: "1px solid rgba(138,106,46,0.35)",
            }
          : {
              backgroundColor: "transparent",
              color: "var(--t-secondary)",
              border: "1px solid var(--t-card-border)",
            }
      }
    >
      {label}
    </button>
  );
}

function LegendItem({
  color,
  dashed,
  label,
}: {
  color: string;
  dashed: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <svg width="22" height="10" viewBox="0 0 22 10">
        {dashed ? (
          <line
            x1="0"
            y1="5"
            x2="22"
            y2="5"
            stroke={color}
            strokeWidth="2"
            strokeDasharray="5,3"
          />
        ) : (
          <line x1="0" y1="5" x2="22" y2="5" stroke={color} strokeWidth="2.5" />
        )}
      </svg>
      <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>{label}</span>
    </div>
  );
}

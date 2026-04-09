import { useState, useMemo, useEffect } from "react";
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
import { useTheme } from "@/context/ThemeContext";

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

// Primary team colors by MLB team ID
const TEAM_COLORS: Record<number, string> = {
  109: "#A71930", // Arizona Diamondbacks
  144: "#CE1141", // Atlanta Braves
  110: "#DF4601", // Baltimore Orioles
  111: "#BD3039", // Boston Red Sox
  112: "#0E3386", // Chicago Cubs
  145: "#27251F", // Chicago White Sox
  113: "#C6011F", // Cincinnati Reds
  114: "#00385D", // Cleveland Guardians
  115: "#33006F", // Colorado Rockies
  116: "#0C2340", // Detroit Tigers
  117: "#EB6E1F", // Houston Astros
  118: "#004687", // Kansas City Royals
  108: "#BA0021", // Los Angeles Angels
  119: "#005A9C", // Los Angeles Dodgers
  146: "#00A3E0", // Miami Marlins
  158: "#FFC52F", // Milwaukee Brewers
  142: "#002B5C", // Minnesota Twins
  121: "#FF5910", // New York Mets (orange — clearly distinct from Yankees navy)
  147: "#003087", // New York Yankees
  133: "#003831", // Oakland Athletics
  143: "#E81828", // Philadelphia Phillies
  134: "#FDB827", // Pittsburgh Pirates
  135: "#7F411C", // San Diego Padres (warmer brown, readable against cream)
  137: "#FD5A1E", // San Francisco Giants
  136: "#0C2C56", // Seattle Mariners
  138: "#C41E3A", // St. Louis Cardinals
  139: "#092C5C", // Tampa Bay Rays
  140: "#003278", // Texas Rangers
  141: "#134A8E", // Toronto Blue Jays
  120: "#AB0003", // Washington Nationals
};

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function formatYearRanges(seasons: string[]): string {
  if (seasons.length === 0) return "";
  const sorted = [...seasons].map(Number).sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - prev === 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(", ");
}

const LIGHT_GOLD = "#8a6a2e";
const LIGHT_GOLD_MUTED = "rgba(138,106,46,0.45)";
const LIGHT_GOLD_FILL = "rgba(138,106,46,0.10)";
const LIGHT_GOLD_AVG = "rgba(138,106,46,0.30)";

const DARK_GOLD = "#c8a96e";
const DARK_GOLD_MUTED = "rgba(200,169,110,0.55)";
const DARK_GOLD_FILL = "rgba(200,169,110,0.08)";
const DARK_GOLD_AVG = "rgba(200,169,110,0.35)";

type HitToggle = "HR" | "AVG" | "RBI" | "OBP" | "SLG" | "OPS";
type PitchToggle = "ERA" | "Strikeouts" | "WHIP" | "Wins" | "IP";
type Toggle = HitToggle | PitchToggle;

const HIT_TOGGLES: HitToggle[] = ["HR", "AVG", "RBI", "OBP", "SLG", "OPS"];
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
    case "OPS": return year.ops;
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
  if (toggle === "OPS") return val.toFixed(3);

  if (toggle === "ERA" || toggle === "WHIP") return val.toFixed(2);
  if (toggle === "IP") return val.toFixed(1);
  return Math.round(val).toString();
}

interface TeamEra {
  teamId: number;
  teamName: string;
  color: string;
  startIdx: number;
  endIdx: number;
  seasons: string[];
}

interface Props {
  player: PlayerDetails;
}

// Pitcher position codes from the MLB Stats API
const PITCHER_POS = new Set(["SP", "RP", "P"]);

export function CareerTrajectory({ player }: Props) {
  const { isDark } = useTheme();
  const GOLD      = isDark ? DARK_GOLD      : LIGHT_GOLD;
  const GOLD_MUTED = isDark ? DARK_GOLD_MUTED : LIGHT_GOLD_MUTED;
  const GOLD_FILL  = isDark ? DARK_GOLD_FILL  : LIGHT_GOLD_FILL;
  const GOLD_AVG   = isDark ? DARK_GOLD_AVG   : LIGHT_GOLD_AVG;

  const { career, loading } = usePlayerCareer(player.id);

  // --- Layered pitcher detection ---
  // Step 1: primary position code (available immediately, most reliable)
  const isPitcherByPosition =
    PITCHER_POS.has(player.position) || player.primaryPositionType === "Pitcher";

  // Step 2: career data fallback — if position is ambiguous, compare career IP vs career AB
  const careerTotalIP =
    career?.pitchYears.reduce((s, y) => s + y.inningsPitched, 0) ?? 0;
  const careerTotalAB =
    career?.hitYears.reduce((s, y) => s + y.atBats, 0) ?? 0;
  const isPitcherByCareer =
    career !== null && !isPitcherByPosition && careerTotalIP > careerTotalAB;

  const isPitcher = isPitcherByPosition || isPitcherByCareer;

  // Two-way: pitcher who also has a real hitting career
  // AB/IP ≥ 0.5 guards against pitchers with incidental NL at-bats
  const isTwoWay =
    isPitcher &&
    career !== null &&
    careerTotalAB >= 100 &&
    careerTotalIP > 0 &&
    careerTotalAB / careerTotalIP >= 0.5;

  // Default toggle from position code (career not yet loaded)
  const defaultToggle: Toggle = isPitcherByPosition ? "ERA" : "HR";
  const [activeToggle, setActiveToggle] = useState<Toggle>(defaultToggle);

  // After career loads, if career data reveals a pitcher with an ambiguous position code,
  // switch the toggle from a hit stat to ERA.
  useEffect(() => {
    if (isPitcherByCareer && HIT_TOGGLES.includes(activeToggle as HitToggle)) {
      setActiveToggle("ERA");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPitcherByCareer]);

  const toggles: Toggle[] = isTwoWay
    ? [...HIT_TOGGLES, ...PITCH_TOGGLES]
    : isPitcher
    ? PITCH_TOGGLES
    : HIT_TOGGLES;

  const isHitToggle = HIT_TOGGLES.includes(activeToggle as HitToggle);

  const chartData = useMemo(() => {
    if (!career) return null;

    const years = (isHitToggle ? career.hitYears : career.pitchYears) as (HitYear | PitchYear)[];
    if (years.length === 0) return null;

    const historical = years.filter((y) => parseInt(y.season) < 2026);
    const current2026 = years.find((y) => y.season === "2026");

    const labels = [...historical.map((y) => y.season), "2026"];

    const vals = historical.map((y) =>
      isHitToggle
        ? getHitValue(y as HitYear, activeToggle as HitToggle)
        : getPitchValue(y as PitchYear, activeToggle as PitchToggle)
    );

    const careerAvg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;

    // Per-point colors based on team
    const pointColors = historical.map((y) => TEAM_COLORS[y.teamId] ?? GOLD);

    // Build team eras (consecutive same-team runs) from historical seasons
    const teamEras: TeamEra[] = [];
    let currentEra: TeamEra | null = null;
    historical.forEach((y, i) => {
      const color = TEAM_COLORS[y.teamId] ?? GOLD;
      if (!currentEra || currentEra.teamId !== y.teamId) {
        currentEra = { teamId: y.teamId, teamName: y.teamName, color, startIdx: i, endIdx: i, seasons: [y.season] };
        teamEras.push(currentEra);
      } else {
        currentEra.endIdx = i;
        currentEra.seasons.push(y.season);
      }
    });

    // Extend eras to include 2026 so shading, legend, and dot all reflect current team
    const idx2026 = labels.length - 1;
    if (current2026 && current2026.teamId) {
      const color2026 = TEAM_COLORS[current2026.teamId] ?? GOLD;
      const lastEra = teamEras[teamEras.length - 1];
      if (lastEra && lastEra.teamId === current2026.teamId) {
        lastEra.endIdx = idx2026;
        lastEra.seasons.push("2026");
      } else {
        teamEras.push({
          teamId: current2026.teamId,
          teamName: current2026.teamName,
          color: color2026,
          startIdx: idx2026,
          endIdx: idx2026,
          seasons: ["2026"],
        });
      }
    }

    // 2026 dot color for the dashed projected point
    const team2026Color = current2026?.teamId
      ? (TEAM_COLORS[current2026.teamId] ?? GOLD_MUTED)
      : GOLD_MUTED;

    // Unique teams for legend (aggregate seasons across multiple stints)
    const uniqueTeams: { teamId: number; teamName: string; color: string; seasons: string[] }[] = [];
    for (const era of teamEras) {
      const existing = uniqueTeams.find((t) => t.teamId === era.teamId);
      if (existing) {
        existing.seasons.push(...era.seasons);
      } else {
        uniqueTeams.push({ teamId: era.teamId, teamName: era.teamName, color: era.color, seasons: [...era.seasons] });
      }
    }

    // Uniform dot radius — all seasons same size
    const pointRadii = vals.map(() => 5);

    // 2026 projected or actual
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

    const mainData: (number | null)[] = [...vals, null];
    const lastActual = vals[vals.length - 1] ?? null;
    const dashedData: (number | null)[] = [...vals.map(() => null), proj2026];
    if (vals.length > 0) dashedData[vals.length - 1] = lastActual;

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
      pointColors,
      teamEras,
      uniqueTeams,
      historical,
      team2026Color,
    };
  }, [career, activeToggle, isHitToggle]);

  // Background shading plugin — one rectangle per team era
  // Pixel positions are read from actual rendered element x coordinates (afterUpdate)
  // so shading width is exactly proportional to the number of seasons per era.
  const bgPlugin = useMemo(() => {
    if (!chartData) return null;
    const { teamEras } = chartData;

    // Cache filled by afterUpdate, consumed by beforeDatasetsDraw
    let cachedEraRects: Array<{ color: string; x1: number; x2: number }> = [];
    let cachedTransitionXs: number[] = [];

    return {
      id: "teamBackground",

      afterUpdate(chart: ChartJS<"line">) {
        const { chartArea, scales } = chart;
        const xScale = scales["x"];
        if (!xScale || !chartArea) return;

        // Get the x pixel for a given data-point index.
        // Prefer the actual rendered element position; fall back to scale math.
        const getX = (idx: number): number => {
          for (let d = 0; d < chart.data.datasets.length; d++) {
            const el = chart.getDatasetMeta(d).data[idx];
            if (el && typeof el.x === "number" && isFinite(el.x)) return el.x;
          }
          return xScale.getPixelForValue(idx);
        };

        const n = teamEras.length;

        // Build the transition boundaries as a single shared array so each
        // boundary value is used verbatim as both the right edge of one rect
        // and the left edge of the next — eliminating any floating-point gap.
        const boundaries: number[] = [chartArea.left];
        for (let i = 0; i < n - 1; i++) {
          boundaries.push(
            (getX(teamEras[i].endIdx) + getX(teamEras[i + 1].startIdx)) / 2
          );
        }
        boundaries.push(chartArea.right);

        cachedEraRects = teamEras.map((era, i) => ({
          color: era.color,
          x1: boundaries[i],
          x2: boundaries[i + 1],
        }));

        // Transition lines sit on the shared boundary points (skip first/last)
        cachedTransitionXs = boundaries.slice(1, -1);
      },

      beforeDatasetsDraw(chart: ChartJS<"line">) {
        const { ctx, chartArea } = chart;
        if (!chartArea || cachedEraRects.length === 0) return;

        for (const { color, x1, x2 } of cachedEraRects) {
          ctx.save();
          ctx.fillStyle = hexToRgba(color, 0.15);
          ctx.fillRect(x1, chartArea.top, x2 - x1, chartArea.bottom - chartArea.top);
          ctx.restore();
        }

        for (const tx of cachedTransitionXs) {
          ctx.save();
          ctx.strokeStyle = isDark ? "rgba(200,169,110,0.25)" : "rgba(28,20,16,0.28)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(tx, chartArea.top);
          ctx.lineTo(tx, chartArea.bottom);
          ctx.stroke();
          ctx.restore();
        }
      },
    } as Parameters<typeof Line>[0]["plugins"] extends (infer P)[] ? P : never;
  }, [chartData, isDark]);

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
          style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
        />
      </div>
    );
  }

  if (!career || (!career.hitYears.length && !career.pitchYears.length)) return null;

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
            marginBottom: "4px",
          }}
        >
          Career Trajectory
        </p>
        <p
          style={{
            color: "var(--t-secondary)",
            fontSize: "11px",
            marginBottom: "12px",
            lineHeight: 1.4,
          }}
        >
          {activeToggle} per season across full career. Dots and shading reflect team. Dashed line = career average.
        </p>

        {isTwoWay && (
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-2">
              <span style={{ color: "var(--t-secondary)", fontSize: "9px", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>
                Hitting
              </span>
              <div className="flex gap-1 flex-wrap">
                {HIT_TOGGLES.map((t) => (
                  <ToggleBtn key={t} label={t} active={activeToggle === t} onClick={() => setActiveToggle(t)} />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span style={{ color: "var(--t-secondary)", fontSize: "9px", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>
                Pitching
              </span>
              <div className="flex gap-1 flex-wrap">
                {PITCH_TOGGLES.map((t) => (
                  <ToggleBtn key={t} label={t} active={activeToggle === t} onClick={() => setActiveToggle(t)} />
                ))}
              </div>
            </div>
          </div>
        )}

        {!isTwoWay && (
          <div className="flex gap-1 flex-wrap">
            {toggles.map((t) => (
              <ToggleBtn key={t} label={t} active={activeToggle === t} onClick={() => setActiveToggle(t)} />
            ))}
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="px-4 pt-4 pb-5">
        {!chartData ? (
          <div className="text-center py-8 text-sm" style={{ color: "var(--t-secondary)" }}>
            No career data available for this stat.
          </div>
        ) : (
          <>
            <div style={{ height: "220px" }}>
              <Line
                plugins={bgPlugin ? [bgPlugin] : []}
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
                    // Main solid line with team-colored points
                    {
                      label: activeToggle,
                      data: chartData.mainData,
                      borderColor: GOLD,
                      borderWidth: 2.5,
                      backgroundColor: GOLD_FILL,
                      fill: true,
                      tension: 0.3,
                      pointRadius: chartData.pointRadii.concat([0]),
                      pointBackgroundColor: chartData.pointColors.concat([GOLD_MUTED]),
                      pointBorderColor: chartData.pointColors.concat([GOLD_MUTED]),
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
                      pointBorderColor: chartData.team2026Color,
                      pointBorderWidth: 2.5,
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
                      backgroundColor: isDark ? "rgba(10,18,32,0.96)" : "rgba(28,20,16,0.90)",
                      titleColor: "rgba(200,169,110,0.7)",
                      bodyColor: isDark ? "#e8e0d0" : "#e8dcc8",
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
                          // Main line: include team name
                          const teamName = chartData.historical[ctx.dataIndex]?.teamName;
                          return teamName
                            ? `  ${activeToggle}: ${formatted}  ·  ${teamName}`
                            : `  ${activeToggle}: ${formatted}`;
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: { color: isDark ? "rgba(200,169,110,0.10)" : "rgba(28,20,16,0.06)", drawTicks: false },
                      border: { display: false },
                      ticks: {
                        color: isDark ? "rgba(200,169,110,0.45)" : "rgba(28,20,16,0.45)",
                        font: { size: 11 },
                        maxRotation: 45,
                        autoSkip: true,
                        maxTicksLimit: 12,
                      },
                    },
                    y: {
                      grid: { color: isDark ? "rgba(200,169,110,0.10)" : "rgba(28,20,16,0.06)", drawTicks: false },
                      border: { display: false },
                      ticks: {
                        color: isDark ? "rgba(200,169,110,0.45)" : "rgba(28,20,16,0.45)",
                        font: { size: 11 },
                        callback(val) { return formatValue(val as number, activeToggle); },
                      },
                    },
                  },
                }}
              />
            </div>

            {/* Stat legend row */}
            <div className="flex items-center gap-5 mt-3 px-1 flex-wrap">
              <LegendLine color={GOLD} dashed={false} label={activeToggle} />
              <LegendLine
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
              <LegendLine
                color={GOLD_AVG}
                dashed
                label={`Career Avg: ${formatValue(chartData.careerAvg, activeToggle)}`}
              />
            </div>

            {/* Team legend */}
            {chartData.uniqueTeams.length > 0 && (
              <div
                className="mt-4 pt-4 flex flex-wrap gap-x-5 gap-y-2 px-1"
                style={{ borderTop: "0.5px solid var(--t-divider)" }}
              >
                {chartData.uniqueTeams.map((team) => (
                  <div key={team.teamId} className="flex items-center gap-2">
                    {/* Dot swatch */}
                    <span
                      style={{
                        display: "inline-block",
                        width: "10px",
                        height: "10px",
                        borderRadius: "50%",
                        backgroundColor: team.color,
                        flexShrink: 0,
                      }}
                    />
                    {/* Shading swatch */}
                    <span
                      style={{
                        display: "inline-block",
                        width: "20px",
                        height: "12px",
                        borderRadius: "2px",
                        backgroundColor: hexToRgba(team.color, 0.38),
                        border: `1.5px solid ${hexToRgba(team.color, 0.65)}`,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ color: "var(--t-secondary)", fontSize: "10px", whiteSpace: "nowrap" }}>
                      {team.teamName}
                      <span style={{ color: "var(--t-label)", marginLeft: "4px" }}>
                        {formatYearRanges(team.seasons)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ToggleBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1 rounded text-xs font-semibold transition-colors"
      style={
        active
          ? { backgroundColor: "var(--t-gold-bg)", color: "var(--t-win)", border: "1px solid var(--t-gold-border)" }
          : { backgroundColor: "transparent", color: "var(--t-secondary)", border: "1px solid var(--t-card-border)" }
      }
    >
      {label}
    </button>
  );
}

function LegendLine({ color, dashed, label }: { color: string; dashed: boolean; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <svg width="22" height="10" viewBox="0 0 22 10">
        {dashed ? (
          <line x1="0" y1="5" x2="22" y2="5" stroke={color} strokeWidth="2" strokeDasharray="5,3" />
        ) : (
          <line x1="0" y1="5" x2="22" y2="5" stroke={color} strokeWidth="2.5" />
        )}
      </svg>
      <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>{label}</span>
    </div>
  );
}

import { useMemo, useState, useEffect, useCallback, useRef } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { useTheme } from "@/context/ThemeContext";
import { useWinLossTrend } from "@/hooks/useWinLossTrend";
import { useDivisionTrends } from "@/hooks/useDivisionTrends";
import { MLB_TEAMS, TEAM_COLORS } from "@/lib/teams";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

const GOLD_LIGHT = "#8a6a2e";
const GOLD_DARK  = "#c8a96e";

interface Props {
  teamId: number;
  teamName: string;
}

function fmtWinPct(v: number): string {
  return v.toFixed(3).replace(/^0\./, ".");
}

function fmtDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// HOVER_THRESHOLD: max pixel distance from a line to trigger hover highlight
const HOVER_THRESHOLD = 40;

export function WinLossTrend({ teamId }: Props) {
  const { isDark } = useTheme();
  const [divisionMode, setDivisionMode] = useState(false);
  // Label of the dataset the mouse is currently closest to (division mode only)
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  // Ref to the Chart.js instance for reading dataset pixel positions
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<ChartJS<"line"> | null>(null) as any;

  // Reset division mode + active hover when team changes
  useEffect(() => {
    setDivisionMode(false);
    setActiveLabel(null);
  }, [teamId]);

  // Clear hover when division mode turns off
  useEffect(() => {
    if (!divisionMode) setActiveLabel(null);
  }, [divisionMode]);

  const { data, loading, error } = useWinLossTrend(teamId);
  const { rivals, loading: rivalsLoading } = useDivisionTrends(teamId, divisionMode);

  const teamAbbr = useMemo(
    () => MLB_TEAMS.find((t) => t.id === teamId)?.abbreviation ?? "—",
    [teamId]
  );

  // Primary team color used in division mode (not gold)
  const teamColor = useMemo(
    () => TEAM_COLORS[teamId] ?? (isDark ? GOLD_DARK : GOLD_LIGHT),
    [teamId, isDark]
  );

  const GOLD       = isDark ? GOLD_DARK  : GOLD_LIGHT;
  const GOLD_MUTED = isDark ? "rgba(200,169,110,0.35)" : "rgba(138,106,46,0.35)";
  const gridColor  = isDark ? "rgba(200,169,110,0.10)" : "rgba(28,20,16,0.06)";
  const tickColor  = isDark ? "rgba(200,169,110,0.45)" : "rgba(28,20,16,0.45)";
  const tooltipBg  = isDark ? "rgba(10,18,32,0.96)"   : "rgba(28,20,16,0.90)";
  const tooltipBody = isDark ? "#e8e0d0" : "#e8dcc8";

  const chartConfig = useMemo(() => {
    if (!data || data.points.length === 0) return null;
    const pts = data.points;
    const winPcts = pts.map((p) => p.winPct);
    const labels = pts.map((p) => String(p.gameNumber));
    const n = labels.length;

    const rivalSeries = rivals.map((r) => ({
      label: r.abbreviation,
      color: r.color,
      data: Array.from({ length: n }, (_, i) =>
        i < r.points.length ? r.points[i].winPct : null
      ),
    }));

    return {
      labels,
      winPcts,
      aboveData: winPcts.map((v) => Math.max(v, 0.5)),
      belowData: winPcts.map((v) => Math.min(v, 0.5)),
      baseline:  winPcts.map(() => 0.5),
      points:    pts,
      rivalSeries,
    };
  }, [data, rivals]);

  const proj = useMemo(() => {
    if (!data || data.points.length === 0) return null;
    const last = data.points[data.points.length - 1];
    const projW = Math.round(last.winPct * 162);
    return { w: projW, l: 162 - projW };
  }, [data]);

  // ── Hover handlers (division mode only) ─────────────────────────────────────
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!divisionMode) return;
      const chart = chartRef.current;
      if (!chart || !chart.canvas) return;

      const rect = chart.canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Map pixel X to data index
      const xScale = chart.scales?.x;
      if (!xScale) return;
      const xVal = xScale.getValueForPixel(mouseX);
      if (xVal == null) return;
      const maxIdx = (chartConfig?.winPcts.length ?? 1) - 1;
      const dataIdx = Math.max(0, Math.min(Math.round(Number(xVal)), maxIdx));

      let closestLabel: string | null = null;
      let closestDist = HOVER_THRESHOLD;

      chart.data.datasets.forEach((ds: { label?: string }, i: number) => {
        const label = ds.label ?? "";
        if (label.startsWith("__")) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const meta = (chart as any).getDatasetMeta(i);
        const point = meta?.data?.[dataIdx];
        if (!point) return;
        const dist = Math.abs(point.y - mouseY);
        if (dist < closestDist) {
          closestDist = dist;
          closestLabel = label;
        }
      });

      setActiveLabel((prev) => (prev === closestLabel ? prev : closestLabel));
    },
    [divisionMode, chartConfig]
  );

  const handleMouseLeave = useCallback(() => {
    setActiveLabel(null);
  }, []);

  // ── Dataset style helpers (division mode) ────────────────────────────────────
  // isFocused: true when this dataset is the one being highlighted
  // isDimmed:  true when another dataset is being highlighted
  function divisionDatasetStyle(label: string, color: string, isSelectedTeam: boolean) {
    const isFocused = activeLabel === null
      ? isSelectedTeam          // default: selected team is "focus"
      : activeLabel === label;  // hover: the hovered line is focus
    const isDimmed = activeLabel !== null && activeLabel !== label;

    return {
      borderColor: isDimmed ? hexToRgba(color, 0.25) : color,
      borderWidth: isFocused ? 3 : isDimmed ? 1 : (isSelectedTeam ? 3 : 2),
      // Selected team: always solid. Rivals: solid when focused, dashed otherwise.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      borderDash: (!isSelectedTeam && !isFocused ? [6, 4] : []) as any,
      pointRadius: isFocused ? 3 : 0,
      pointHoverRadius: isFocused ? 4 : 0,
      pointBackgroundColor: color,
      pointBorderColor: color,
    };
  }

  const cardStyle: React.CSSProperties = {
    backgroundColor: "var(--t-card)",
    border: "1px solid var(--t-card-border)",
    borderRadius: "8px",
    overflow: "hidden",
    marginTop: "16px",
  };

  const labelStyle: React.CSSProperties = {
    color: "var(--t-label)",
    fontSize: "9px",
    letterSpacing: "0.09em",
    textTransform: "uppercase",
    fontWeight: 600,
  };

  if (loading) {
    return (
      <div style={{ ...cardStyle, display: "flex", alignItems: "center", justifyContent: "center", height: "80px" }}>
        <div
          className="w-6 h-6 border-2 rounded-full animate-spin"
          style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-4 rounded-lg border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div style={cardStyle}>
      {/* ── Header ── */}
      <div className="px-6 pt-5 pb-4" style={{ borderBottom: "0.5px solid var(--t-divider)" }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p style={{ ...labelStyle, marginBottom: "4px" }}>
              Win/Loss Trend — 2026 Season
            </p>
            <p style={{ color: "var(--t-secondary)", fontSize: "11px", lineHeight: 1.4 }}>
              {divisionMode ? (
                "Division Win% comparison — game by game. Hover to focus a team."
              ) : (
                <>
                  Cumulative winning percentage game by game.{" "}
                  <span style={{ color: "rgba(34,197,94,0.9)" }}>Green = above .500</span>
                  {", "}
                  <span style={{ color: "rgba(239,68,68,0.9)" }}>Red = below .500</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <span style={{ color: "var(--t-secondary)", fontSize: "11px", fontWeight: 600 }}>
                Division Picture
              </span>
              {/* Toggle track */}
              <button
                role="switch"
                aria-checked={divisionMode}
                onClick={() => setDivisionMode((v) => !v)}
                style={{
                  position: "relative",
                  width: "36px",
                  height: "20px",
                  borderRadius: "10px",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  transition: "background 0.2s",
                  backgroundColor: divisionMode
                    ? (isDark ? GOLD_DARK : GOLD_LIGHT)
                    : (isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.15)"),
                  flexShrink: 0,
                }}
              >
                {/* Toggle thumb */}
                <span
                  style={{
                    position: "absolute",
                    top: "2px",
                    left: divisionMode ? "18px" : "2px",
                    width: "16px",
                    height: "16px",
                    borderRadius: "50%",
                    backgroundColor: "#fff",
                    transition: "left 0.2s",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
                  }}
                />
              </button>
            </label>

            {proj && (
              <div className="text-right">
                <p style={{ ...labelStyle, marginBottom: "3px" }}>Projected</p>
                <p style={{
                  color: GOLD,
                  fontSize: "14px",
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  fontVariantNumeric: "tabular-nums",
                }}>
                  {proj.w}–{proj.l}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Chart ── */}
      <div className="px-4 pt-4 pb-5">
        {divisionMode && rivalsLoading && (
          <div className="flex items-center gap-2 mb-3 px-1" style={{ color: "var(--t-secondary)", fontSize: "11px" }}>
            <div className="w-3 h-3 border border-t-transparent rounded-full animate-spin" style={{ borderColor: "var(--t-gold-border)", borderTopColor: "transparent" }} />
            Loading division data…
          </div>
        )}

        {!chartConfig ? (
          <div className="py-12 text-center text-sm" style={{ color: "var(--t-secondary)" }}>
            No regular season games played yet.
          </div>
        ) : (
          <>
            {/* Wrap in a div that captures mouse events for hover tracking */}
            <div
              style={{ height: "220px" }}
              onMouseMove={divisionMode ? handleMouseMove : undefined}
              onMouseLeave={divisionMode ? handleMouseLeave : undefined}
            >
              <Line
                ref={chartRef}
                data={{
                  labels: chartConfig.labels,
                  datasets: [
                    // ── Single-team mode: green/red fills ──────────────────────
                    ...(!divisionMode
                      ? [
                          {
                            label: "__above",
                            data: chartConfig.aboveData,
                            borderWidth: 0,
                            backgroundColor: "rgba(34,197,94,0.2)",
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            fill: { value: 0.5 } as any,
                            pointRadius: 0,
                            tension: 0,
                            order: 5,
                          },
                          {
                            label: "__below",
                            data: chartConfig.belowData,
                            borderWidth: 0,
                            backgroundColor: "rgba(239,68,68,0.2)",
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            fill: { value: 0.5 } as any,
                            pointRadius: 0,
                            tension: 0,
                            order: 6,
                          },
                        ]
                      : []),

                    // ── .500 baseline — always ──────────────────────────────────
                    {
                      label: "__baseline",
                      data: chartConfig.baseline,
                      borderColor: GOLD_MUTED,
                      borderWidth: 1.5,
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      borderDash: [6, 4] as any,
                      pointRadius: 0,
                      fill: false,
                      tension: 0,
                      order: 10,
                    },

                    // ── Division mode: rival lines (dashed, hover-aware) ────────
                    ...(divisionMode
                      ? chartConfig.rivalSeries.map((r) => {
                          const s = divisionDatasetStyle(r.label, r.color, false);
                          return {
                            label: r.label,
                            data: r.data,
                            ...s,
                            fill: false,
                            tension: 0,
                            spanGaps: false,
                            order: 3,
                          };
                        })
                      : []),

                    // ── Main line ───────────────────────────────────────────────
                    divisionMode
                      ? (() => {
                          const s = divisionDatasetStyle("Win%", teamColor, true);
                          return {
                            label: "Win%",
                            data: chartConfig.winPcts,
                            ...s,
                            fill: false,
                            tension: 0,
                            order: 1,
                          };
                        })()
                      : {
                          label: "Win%",
                          data: chartConfig.winPcts,
                          borderColor: GOLD,
                          borderWidth: 2.5,
                          fill: false,
                          pointRadius: 0,
                          tension: 0,
                          order: 1,
                        },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  // Instant updates in division mode for responsive hover; animated in default mode
                  animation: { duration: divisionMode ? 0 : 400 },
                  interaction: { mode: "index", intersect: false },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: tooltipBg,
                      titleColor: "rgba(200,169,110,0.7)",
                      bodyColor: tooltipBody,
                      padding: 10,
                      cornerRadius: 6,
                      filter: (item) => {
                        const lbl = String(item.dataset.label ?? "");
                        if (lbl.startsWith("__")) return false;
                        // In division mode with an active hover, only show that team
                        if (divisionMode && activeLabel !== null) {
                          return lbl === activeLabel;
                        }
                        return true;
                      },
                      itemSort: (a, b) => {
                        if (a.dataset.label === "Win%") return -1;
                        if (b.dataset.label === "Win%") return 1;
                        return (b.parsed.y ?? 0) - (a.parsed.y ?? 0);
                      },
                      callbacks: {
                        title(items) {
                          const idx = items[0]?.dataIndex ?? 0;
                          const pt = chartConfig.points[idx];
                          if (!pt) return `Game ${idx + 1}`;
                          return `Game ${pt.gameNumber}  ·  ${fmtDate(pt.date)}`;
                        },
                        label(ctx) {
                          const idx = ctx.dataIndex;
                          const lbl = ctx.dataset.label ?? "";

                          if (divisionMode) {
                            const v = ctx.parsed.y;
                            if (v == null) return "";
                            const abbr = lbl === "Win%" ? teamAbbr : lbl;
                            // When hovering a rival, show a bit more context
                            if (activeLabel && activeLabel !== "Win%" && lbl === activeLabel) {
                              return `  ${abbr}: ${fmtWinPct(v)}`;
                            }
                            return `  ${abbr}: ${fmtWinPct(v)}`;
                          }

                          // Default mode: detailed game info for selected team
                          if (lbl === "Win%") {
                            const pt = chartConfig.points[idx];
                            if (!pt) return "";
                            const loc = pt.isHome ? "vs" : "@";
                            return [
                              `  ${pt.result} ${pt.teamScore}–${pt.oppScore}  ·  ${loc} ${pt.opponent}`,
                              `  Record: ${pt.wins}–${pt.losses}  ·  Win%: ${fmtWinPct(pt.winPct)}`,
                            ];
                          }
                          return "";
                        },
                        labelColor(ctx) {
                          const lbl = ctx.dataset.label ?? "";
                          if (!divisionMode && lbl === "Win%") {
                            const idx = ctx.dataIndex;
                            const pt = chartConfig.points[idx];
                            const isWin = pt?.result === "W";
                            const c = isWin ? "rgba(34,197,94,0.85)" : "rgba(239,68,68,0.85)";
                            return { borderColor: c, backgroundColor: c };
                          }
                          const c = lbl === "Win%"
                            ? (divisionMode ? teamColor : GOLD)
                            : (ctx.dataset.borderColor as string);
                          return { borderColor: c, backgroundColor: c };
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: { color: gridColor, drawTicks: false },
                      border: { display: false },
                      ticks: {
                        color: tickColor,
                        font: { size: 11 },
                        maxRotation: 0,
                        autoSkip: true,
                        maxTicksLimit: 10,
                      },
                    },
                    y: {
                      min: 0,
                      max: 1,
                      grid: { color: gridColor, drawTicks: false },
                      border: { display: false },
                      ticks: {
                        color: tickColor,
                        font: { size: 11 },
                        stepSize: 0.25,
                        callback(val) {
                          return fmtWinPct(val as number);
                        },
                      },
                    },
                  },
                }}
              />
            </div>

            {/* ── Legend row ── */}
            <div className="flex items-center gap-4 mt-3 px-1 flex-wrap">
              {divisionMode ? (
                <>
                  {/* Selected team — solid swatch + dot */}
                  <div className="flex items-center gap-1.5">
                    <svg width="28" height="10" viewBox="0 0 28 10">
                      <line x1="0" y1="5" x2="28" y2="5" stroke={teamColor} strokeWidth="3" />
                      <circle cx="14" cy="5" r="3" fill={teamColor} />
                    </svg>
                    <span style={{ color: "var(--t-primary)", fontSize: "11px", fontWeight: 700 }}>
                      {teamAbbr}
                    </span>
                  </div>

                  {/* Rivals — dashed swatch */}
                  {rivals.map((r) => (
                    <div key={r.teamId} className="flex items-center gap-1.5">
                      <svg width="24" height="10" viewBox="0 0 24 10">
                        <line
                          x1="0" y1="5" x2="24" y2="5"
                          stroke={r.color}
                          strokeWidth="2"
                          strokeDasharray="5,3"
                        />
                      </svg>
                      <span style={{ color: "var(--t-secondary)", fontSize: "11px", fontWeight: 600 }}>
                        {r.abbreviation}
                      </span>
                    </div>
                  ))}

                  {/* .500 baseline */}
                  <div className="flex items-center gap-1.5">
                    <svg width="18" height="10" viewBox="0 0 18 10">
                      <line x1="0" y1="5" x2="18" y2="5" stroke={GOLD_MUTED} strokeWidth="1.5" strokeDasharray="5,3" />
                    </svg>
                    <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>.500</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <svg width="22" height="10" viewBox="0 0 22 10">
                      <line x1="0" y1="5" x2="22" y2="5" stroke={GOLD} strokeWidth="2.5" />
                    </svg>
                    <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>Win%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <svg width="22" height="10" viewBox="0 0 22 10">
                      <line
                        x1="0" y1="5" x2="22" y2="5"
                        stroke={GOLD_MUTED}
                        strokeWidth="1.5"
                        strokeDasharray="5,3"
                      />
                    </svg>
                    <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>.500</span>
                  </div>
                </>
              )}

              {data && (
                <span className="ml-auto" style={{ color: "var(--t-secondary)", fontSize: "10px" }}>
                  {data.currentWins}–{data.currentLosses} through Game {data.points.length}
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

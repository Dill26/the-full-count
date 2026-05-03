import { useMemo, useState, useEffect } from "react";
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
import { MLB_TEAMS } from "@/lib/teams";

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

export function WinLossTrend({ teamId }: Props) {
  const { isDark } = useTheme();
  const [divisionMode, setDivisionMode] = useState(false);

  // Reset division mode when team changes
  useEffect(() => {
    setDivisionMode(false);
  }, [teamId]);

  const { data, loading, error } = useWinLossTrend(teamId);
  // Only fetch rivals when division mode is on; cached per teamId
  const { rivals, loading: rivalsLoading } = useDivisionTrends(teamId, divisionMode);

  const teamAbbr = useMemo(
    () => MLB_TEAMS.find((t) => t.id === teamId)?.abbreviation ?? "—",
    [teamId]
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
          {/* Left: title + subtitle */}
          <div>
            <p style={{ ...labelStyle, marginBottom: "4px" }}>
              Win/Loss Trend — 2026 Season
            </p>
            <p style={{ color: "var(--t-secondary)", fontSize: "11px", lineHeight: 1.4 }}>
              {divisionMode ? (
                "Division Win% comparison — game by game."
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

          {/* Right: Division Picture toggle + Projected record */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setDivisionMode((v) => !v)}
              aria-pressed={divisionMode}
              className="px-3 py-1 rounded text-xs font-semibold transition-colors"
              style={
                divisionMode
                  ? { backgroundColor: "var(--t-gold-bg)", color: "var(--t-win)", border: "1px solid var(--t-gold-border)" }
                  : { backgroundColor: "transparent", color: "var(--t-secondary)", border: "1px solid var(--t-card-border)" }
              }
            >
              Division Picture
            </button>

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
        {/* Division mode loading spinner overlay */}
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
            <div style={{ height: "220px" }}>
              <Line
                data={{
                  labels: chartConfig.labels,
                  datasets: [
                    // Green/red fills — single-team mode only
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
                    // Dashed .500 baseline — always shown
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
                    // Division rival lines — division mode only
                    ...(divisionMode
                      ? chartConfig.rivalSeries.map((r) => ({
                          label: r.label,
                          data: r.data,
                          borderColor: hexToRgba(r.color, 0.5),
                          borderWidth: 1,
                          fill: false,
                          pointRadius: 0,
                          tension: 0,
                          spanGaps: false,
                          order: 3,
                        }))
                      : []),
                    // Main gold win% line — always on top
                    {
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
                  animation: { duration: 400 },
                  interaction: { mode: "index", intersect: false },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: tooltipBg,
                      titleColor: "rgba(200,169,110,0.7)",
                      bodyColor: tooltipBody,
                      padding: 10,
                      cornerRadius: 6,
                      filter: (item) =>
                        !String(item.dataset.label ?? "").startsWith("__"),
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
                          return divisionMode
                            ? `Game ${pt.gameNumber}  ·  ${fmtDate(pt.date)}`
                            : `Game ${pt.gameNumber}  ·  ${fmtDate(pt.date)}`;
                        },
                        label(ctx) {
                          const idx = ctx.dataIndex;
                          if (divisionMode) {
                            // Compact format for all teams in division mode
                            const v = ctx.parsed.y;
                            if (v == null) return "";
                            const abbr =
                              ctx.dataset.label === "Win%"
                                ? teamAbbr
                                : ctx.dataset.label;
                            return `  ${abbr}: ${fmtWinPct(v)}`;
                          }
                          // Default: detailed info for selected team only
                          if (ctx.dataset.label === "Win%") {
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
                          if (!divisionMode && ctx.dataset.label === "Win%") {
                            const idx = ctx.dataIndex;
                            const pt = chartConfig.points[idx];
                            const isWin = pt?.result === "W";
                            const c = isWin
                              ? "rgba(34,197,94,0.85)"
                              : "rgba(239,68,68,0.85)";
                            return { borderColor: c, backgroundColor: c };
                          }
                          const c =
                            ctx.dataset.label === "Win%"
                              ? GOLD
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
                // Division mode: show all team abbreviations
                <>
                  {/* Selected team */}
                  <div className="flex items-center gap-1.5">
                    <svg width="22" height="10" viewBox="0 0 22 10">
                      <line x1="0" y1="5" x2="22" y2="5" stroke={GOLD} strokeWidth="2.5" />
                    </svg>
                    <span style={{ color: "var(--t-secondary)", fontSize: "10px", fontWeight: 600 }}>
                      {teamAbbr}
                    </span>
                  </div>
                  {/* Rivals */}
                  {rivals.map((r) => (
                    <div key={r.teamId} className="flex items-center gap-1.5">
                      <svg width="18" height="10" viewBox="0 0 18 10">
                        <line
                          x1="0" y1="5" x2="18" y2="5"
                          stroke={hexToRgba(r.color, 0.65)}
                          strokeWidth="1.5"
                        />
                      </svg>
                      <span style={{ color: "var(--t-secondary)", fontSize: "10px" }}>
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
                // Default mode: Win% + .500 baseline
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

              {/* Current record — always right-aligned */}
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

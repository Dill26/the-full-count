import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  Tooltip,
  BubbleController,
} from "chart.js";
import type { Plugin } from "chart.js";
import { Bubble } from "react-chartjs-2";
import { getMostRecentSeason } from "@/hooks/useLeagueTrends";
import { useTheme } from "@/context/ThemeContext";
import { MLB_TEAMS } from "@/lib/teams";

ChartJS.register(BubbleController, LinearScale, PointElement, Tooltip);

// ── Hardcoded SOS ranks (1 = hardest schedule, 30 = easiest) ─────────────────
const SOS_RANKS: Record<string, number> = {
  SF: 1,  WSH: 2,  CHC: 3,  CWS: 4,  NYY: 5,
  SD: 6,  ARI: 7,  COL: 8,  NYM: 9,  LAA: 10,
  OAK: 11, TOR: 12, DET: 13, ATL: 14, MIA: 15,
  STL: 16, MIL: 17, CIN: 18, BAL: 19, PIT: 20,
  BOS: 21, TEX: 22, TB: 23,  LAD: 24, SEA: 25,
  HOU: 26, PHI: 27, MIN: 28, KC: 29,  CLE: 30,
};

// Bubble radius = max(12, 8 + ((31 - rank) / 30) * 16)
// Rank 1 (hardest) ≈ 24px  |  Rank 15 ≈ 16px  |  Rank 30 = 12px
function sosRadius(rank: number): number {
  return Math.max(12, 8 + ((31 - rank) / 30) * 16);
}

// Mobile bubble radius = max(7, 4 + ((31 - rank) / 30) * 8)  (≈40% of desktop)
function sosRadiusMobile(rank: number): number {
  return Math.max(7, 4 + ((31 - rank) / 30) * 8);
}

// ── Hardcoded payroll tiers ───────────────────────────────────────────────────
const TIER_COLORS: Record<number, string> = {
  1: "#8B0000",
  2: "#C8A96E",
  3: "#6B8E9F",
  4: "#8a7a66",
};

const TIER_TEXT_COLORS: Record<number, string> = {
  1: "#ffffff",
  2: "#ffffff",
  3: "#ffffff",
  4: "#ffffff",
};

const TIER_LABELS: Record<number, string> = {
  1: "Tier 1: $200M+  (Elite)",
  2: "Tier 2: $150–199M  (High)",
  3: "Tier 3: $100–149M  (Mid Market)",
  4: "Tier 4: Under $100M  (Budget)",
};

const PAYROLL_TIER: Record<string, { tier: number; amount: string }> = {
  LAD: { tier: 1, amount: "$421M" }, NYM: { tier: 1, amount: "$320M" },
  NYY: { tier: 1, amount: "$305M" }, PHI: { tier: 1, amount: "$280M" },
  BOS: { tier: 1, amount: "$225M" }, SD:  { tier: 1, amount: "$215M" },
  ATL: { tier: 1, amount: "$205M" },
  CHC: { tier: 2, amount: "$195M" }, HOU: { tier: 2, amount: "$185M" },
  TOR: { tier: 2, amount: "$175M" }, SF:  { tier: 2, amount: "$170M" },
  TEX: { tier: 2, amount: "$165M" }, SEA: { tier: 2, amount: "$160M" },
  STL: { tier: 2, amount: "$155M" },
  MIN: { tier: 3, amount: "$145M" }, DET: { tier: 3, amount: "$140M" },
  ARI: { tier: 3, amount: "$135M" }, BAL: { tier: 3, amount: "$130M" },
  TB:  { tier: 3, amount: "$125M" }, MIL: { tier: 3, amount: "$120M" },
  KC:  { tier: 3, amount: "$115M" }, CIN: { tier: 3, amount: "$110M" },
  PIT: { tier: 3, amount: "$105M" },
  COL: { tier: 4, amount: "$95M"  }, WSH: { tier: 4, amount: "$90M"  },
  CWS: { tier: 4, amount: "$88M"  }, OAK: { tier: 4, amount: "$85M"  },
  LAA: { tier: 4, amount: "$84M"  }, MIA: { tier: 4, amount: "$82M"  },
  CLE: { tier: 4, amount: "$98M"  },
};

// ── Filter types ──────────────────────────────────────────────────────────────
type SosGroup = "easy" | "average" | "hard";
type HoveredFilter =
  | { type: "tier"; tier: number }
  | { type: "sos"; group: SosGroup };

function isActive(p: { payrollTier: number; sosRank: number }, f: HoveredFilter): boolean {
  if (f.type === "tier") return p.payrollTier === f.tier;
  if (f.group === "hard")    return p.sosRank <= 10;
  if (f.group === "average") return p.sosRank >= 11 && p.sosRank <= 20;
  return p.sosRank >= 21;
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface LandscapePoint {
  x: number;
  y: number;
  r: number;
  abbr: string;
  teamId: number;
  teamName: string;
  wins: number;
  losses: number;
  gamesPlayed: number;
  runDiff: number;
  runsPerGame: number;
  era: string;
  l10: string;
  streak: string;
  sosRank: number;
  payrollTier: number;
  payrollAmount: string;
  color: string;
  textColor: string;
}

interface TooltipState {
  point: LandscapePoint;
  x: number;
  y: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function fmtWinPct(wins: number, losses: number): string {
  const gp = wins + losses;
  if (gp === 0) return ".000";
  return (wins / gp).toFixed(3).replace(/^0\./, ".");
}

function fmtRunDiff(rd: number): string {
  return rd >= 0 ? `+${rd}` : `${rd}`;
}

// ── Custom plugins ────────────────────────────────────────────────────────────
function makeQuadrantPlugin(isDark: boolean): Plugin<"bubble"> {
  return {
    id: "quadrantLines",
    // Draw zero reference lines behind the bubbles
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea || !scales.x || !scales.y) return;
      const xMid = scales.x.getPixelForValue(0.5);
      const yMid = scales.y.getPixelForValue(0);
      const lineColor = isDark ? "rgba(255,255,255,0.4)" : "rgba(28,20,16,0.4)";
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(xMid, chartArea.top);
      ctx.lineTo(xMid, chartArea.bottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(chartArea.left, yMid);
      ctx.lineTo(chartArea.right, yMid);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    },
    // Draw quadrant labels on top of everything so they are never covered
    afterDraw(chart) {
      const { ctx, chartArea } = chart;
      if (!chartArea) return;
      const labelColor = isDark ? "rgba(255,255,255,0.45)" : "rgba(28,20,16,0.45)";
      ctx.save();
      ctx.font = "600 italic 12px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = labelColor;
      const pad = 14;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText("Contenders", chartArea.right - pad, chartArea.top + pad);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("Overachieving", chartArea.left + pad, chartArea.top + pad);
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("Underachieving", chartArea.right - pad, chartArea.bottom - pad);
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("Struggling", chartArea.left + pad, chartArea.bottom - pad);
      ctx.restore();
    },
  };
}

function makeBubbleLabelPlugin(isMobile: boolean): Plugin<"bubble"> {
  return {
    id: "bubbleLabels",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      chart.data.datasets.forEach((dataset, di) => {
        const meta = chart.getDatasetMeta(di);
        if (meta.hidden) return;
        (dataset.data as LandscapePoint[]).forEach((point, idx) => {
          const elem = meta.data[idx];
          if (!elem) return;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { x, y } = (elem as any).getProps(["x", "y"], true) as { x: number; y: number };
          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.font = `bold ${isMobile ? "7" : "9"}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "rgba(0,0,0,0.5)";
          ctx.shadowBlur = 2;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 1;
          ctx.fillText(point.abbr, x, y);
          ctx.restore();
        });
      });
    },
  };
}

// ── Component ─────────────────────────────────────────────────────────────────
interface LeagueLandscapeProps {
  onTeamClick?: (teamName: string) => void;
}

export default function LeagueLandscape({ onTeamClick }: LeagueLandscapeProps) {
  const { isDark } = useTheme();
  const season = getMostRecentSeason();
  const [points, setPoints] = useState<LandscapePoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [hoveredFilter, setHoveredFilter] = useState<HoveredFilter | null>(null);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // Track viewport width for mobile bubble sizing
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Stable refs so options/onClick closure never becomes stale
  const onTeamClickRef = useRef(onTeamClick);
  onTeamClickRef.current = onTeamClick;
  const pointsRef = useRef(points);
  pointsRef.current = points;

  // ── Fetch standings + team ERA ──────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function load() {
      const standingsRes = await fetch(
        `https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
      );
      if (!standingsRes.ok) throw new Error("Failed to fetch standings");
      const standingsJson = await standingsRes.json();

      type RecEntry = {
        wins: number; losses: number; gamesPlayed: number;
        runDiff: number; runsScored: number; streak: string; l10: string;
      };
      const recMap: Record<number, RecEntry> = {};
      for (const div of standingsJson.records ?? []) {
        for (const tr of div.teamRecords ?? []) {
          const splits: Array<{ type: string; wins: number; losses: number }> =
            tr.records?.splitRecords ?? [];
          const l10e = splits.find((s) => s.type === "lastTen");
          recMap[tr.team.id as number] = {
            wins:        tr.wins            ?? 0,
            losses:      tr.losses          ?? 0,
            gamesPlayed: tr.gamesPlayed     ?? 1,
            runDiff:     tr.runDifferential ?? 0,
            runsScored:  tr.runsScored      ?? 0,
            streak:      tr.streak?.streakCode ?? "—",
            l10:         l10e ? `${l10e.wins}-${l10e.losses}` : "—",
          };
        }
      }

      // Fetch team ERA per-team in parallel using the correct individual endpoint
      const eraMap: Record<number, string> = {};
      await Promise.all(
        MLB_TEAMS.map(async (team) => {
          try {
            const res = await fetch(
              `https://statsapi.mlb.com/api/v1/teams/${team.id}/stats?stats=season&group=pitching&season=${season}`
            );
            if (!res.ok) return;
            const json = await res.json();
            for (const split of json.stats?.[0]?.splits ?? []) {
              const era = split.stat?.era as string | undefined;
              if (era) eraMap[team.id] = parseFloat(era).toFixed(2);
            }
          } catch { /* ignore per-team ERA failures */ }
        })
      );

      const pts: LandscapePoint[] = [];
      for (const mlbTeam of MLB_TEAMS) {
        const rec = recMap[mlbTeam.id];
        if (!rec) continue;
        const abbr = mlbTeam.abbreviation;
        const sosRank = SOS_RANKS[abbr];
        const payroll = PAYROLL_TIER[abbr];
        if (!sosRank || !payroll) continue;

        const gp = Math.max(rec.gamesPlayed, 1);
        pts.push({
          x:             rec.wins / gp,
          y:             rec.runDiff / gp,
          r:             sosRadius(sosRank),
          abbr,
          teamId:        mlbTeam.id,
          teamName:      mlbTeam.name,
          wins:          rec.wins,
          losses:        rec.losses,
          gamesPlayed:   rec.gamesPlayed,
          runDiff:       rec.runDiff,
          runsPerGame:   Math.round((rec.runsScored / gp) * 10) / 10,
          era:           eraMap[mlbTeam.id] ?? "—",
          l10:           rec.l10,
          streak:        rec.streak,
          sosRank,
          payrollTier:   payroll.tier,
          payrollAmount: payroll.amount,
          color:         TIER_COLORS[payroll.tier],
          textColor:     TIER_TEXT_COLORS[payroll.tier],
        });
      }

      if (!cancelled) {
        setPoints(pts);
        setLoading(false);
      }
    }

    load().catch((err: Error) => {
      if (!cancelled) {
        setError(err.message ?? "Failed to load league data.");
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, [season]);

  // ── External tooltip ────────────────────────────────────────────────────────
  const externalTooltip = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (context: any) => {
      const { tooltip: tt } = context;
      if (tt.opacity === 0) {
        setTooltip(null);
        return;
      }
      const dp = tt.dataPoints?.[0];
      if (!dp) return;
      const raw = dp.raw as LandscapePoint;
      const canvas = context.chart.canvas as HTMLCanvasElement;
      const canvasRect = canvas.getBoundingClientRect();
      const container = chartContainerRef.current;
      if (!container) return;
      const containerRect = container.getBoundingClientRect();
      setTooltip({
        point: raw,
        x: canvasRect.left - containerRect.left + tt.caretX,
        y: canvasRect.top - containerRect.top + tt.caretY,
      });
    },
    []
  );

  // ── Chart config ────────────────────────────────────────────────────────────
  const chartData = useMemo(() => {
    const scaledPoints = points.map((p) => ({
      ...p,
      r: isMobile ? sosRadiusMobile(p.sosRank) : p.r,
    }));
    return {
      datasets: [{
        data: scaledPoints,
        backgroundColor: scaledPoints.map((p) => {
          const active = hoveredFilter === null || isActive(p, hoveredFilter);
          return hexToRgba(p.color, active ? 0.83 : 0.12);
        }),
        borderColor: scaledPoints.map((p) => {
          const active = hoveredFilter === null || isActive(p, hoveredFilter);
          return active ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.15)";
        }),
        borderWidth: 2,
        hoverBorderWidth: 3,
      }],
    };
  }, [points, hoveredFilter, isMobile]);

  const plugins = useMemo<Plugin<"bubble">[]>(
    () => [makeQuadrantPlugin(isDark), makeBubbleLabelPlugin(isMobile)],
    [isDark, isMobile]
  );

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 350 },
    interaction: { mode: "nearest", intersect: true },
    scales: {
      x: {
        type: "linear",
        min: 0.25,
        max: 0.75,
        grid: { color: isDark ? "rgba(255,255,255,0.15)" : "rgba(28,20,16,0.15)" },
        border: { color: isDark ? "rgba(255,255,255,0.3)" : "rgba(28,20,16,0.3)" },
        ticks: {
          color: isDark ? "rgba(255,255,255,0.7)" : "rgba(28,20,16,0.7)",
          font: { size: 11 },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          callback: (v: any) => Number(v).toFixed(3).replace(/^0\./, "."),
        },
        title: {
          display: true,
          text: "Win Percentage",
          color: isDark ? "#ffffff" : "#1c1410",
          font: { size: 13, weight: "bold" as const },
        },
      },
      y: {
        type: "linear",
        min: -2.5,
        max:  2.5,
        grid: { color: isDark ? "rgba(255,255,255,0.15)" : "rgba(28,20,16,0.15)" },
        border: { color: isDark ? "rgba(255,255,255,0.3)" : "rgba(28,20,16,0.3)" },
        ticks: {
          color: isDark ? "rgba(255,255,255,0.7)" : "rgba(28,20,16,0.7)",
          font: { size: 11 },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          callback: (v: any) => { const n = Number(v); return n >= 0 ? `+${n.toFixed(1)}` : n.toFixed(1); },
        },
        title: {
          display: true,
          text: "Run Diff / G",
          color: isDark ? "#ffffff" : "#1c1410",
          font: { size: 13, weight: "bold" as const },
        },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: { enabled: false, external: externalTooltip },
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onClick: (_: any, elements: any[]) => {
      if (elements.length === 0) return;
      const pt = pointsRef.current[elements[0].index];
      if (pt) onTeamClickRef.current?.(pt.teamName);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onHover: (event: any, elements: any[]) => {
      if (event.native) {
        (event.native.target as HTMLCanvasElement).style.cursor =
          elements.length > 0 ? "pointer" : "default";
      }
    },
  }), [isDark, externalTooltip]);

  // ── Styles ───────────────────────────────────────────────────────────────────
  const gold = isDark ? "#c8a96e" : "#8a6a2e";

  const CARD: React.CSSProperties = {
    backgroundColor: "var(--t-card)",
    border: "1px solid var(--t-card-border)",
    borderRadius: "8px",
  };

  const LABEL: React.CSSProperties = {
    color: "var(--t-label)",
    fontSize: "9px",
    letterSpacing: "0.09em",
    textTransform: "uppercase" as const,
    fontWeight: 600,
  };

  return (
    <div style={CARD}>
      {/* Header */}
      <div
        className="px-5 py-3"
        style={{ borderBottom: "0.5px solid var(--t-divider)" }}
      >
        <p style={{ ...LABEL, color: gold, marginBottom: "3px" }}>
          League Landscape — {season} Season
        </p>
        <p style={{ fontSize: "11px", color: "var(--t-secondary)", lineHeight: "1.45" }}>
          Win% vs. run differential per game.
          Bubble size&nbsp;= schedule difficulty.&nbsp;
          Color&nbsp;= payroll tier.
        </p>
      </div>

      {/* Chart / loading / error */}
      {loading ? (
        <div
          className="flex items-center justify-center py-20"
          style={{ color: "var(--t-secondary)" }}
        >
          <div
            className="w-6 h-6 border-2 rounded-full animate-spin mr-3"
            style={{ borderColor: "var(--t-gold-border)", borderTopColor: gold }}
          />
          <span style={{ fontSize: "13px" }}>Loading league data…</span>
        </div>
      ) : error ? (
        <div className="px-5 py-10 text-center text-sm" style={{ color: "var(--t-secondary)" }}>
          {error}
        </div>
      ) : (
        <>
          {/* Chart wrapper — position:relative for tooltip */}
          <div className="px-4 pt-4 pb-2">
            <div
              ref={chartContainerRef}
              style={{ position: "relative", height: isMobile ? "320px" : "420px" }}
            >
              <Bubble
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                data={chartData as any}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                options={options as any}
                plugins={plugins}
              />

              {/* Hover tooltip */}
              {tooltip && (() => {
                const p = tooltip.point;
                const containerWidth = chartContainerRef.current?.clientWidth ?? 600;
                const flipLeft = tooltip.x > containerWidth * 0.58;
                return (
                  <div
                    style={{
                      position: "absolute",
                      left: tooltip.x,
                      top: tooltip.y + 14,
                      transform: flipLeft ? "translateX(-105%)" : "translateX(4%)",
                      zIndex: 200,
                      backgroundColor: isDark ? "#271f14" : "#fffcf5",
                      border: `1px solid ${isDark ? "#3d3020" : "#ddc99a"}`,
                      borderRadius: "8px",
                      padding: "10px 13px",
                      boxShadow: `0 6px 24px rgba(0,0,0,${isDark ? "0.45" : "0.13"})`,
                      minWidth: "190px",
                      pointerEvents: "none",
                    }}
                  >
                    {/* Team name + record */}
                    <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--t-primary)", marginBottom: "2px" }}>
                      {p.teamName}
                    </p>
                    <p style={{ fontSize: "11px", color: "var(--t-secondary)", marginBottom: "9px" }}>
                      {p.wins}–{p.losses}&nbsp;·&nbsp;{fmtWinPct(p.wins, p.losses)}
                    </p>

                    {/* Core stats */}
                    <div
                      style={{
                        borderTop: "0.5px solid var(--t-divider)",
                        paddingTop: "8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                      }}
                    >
                      {[
                        ["Run Diff",  fmtRunDiff(p.runDiff)],
                        ["Runs/G",    p.runsPerGame.toFixed(1)],
                        ["Team ERA",  p.era],
                        ["Last 10",   p.l10],
                        ["Streak",    p.streak],
                      ].map(([label, val]) => (
                        <div
                          key={label}
                          style={{ display: "flex", justifyContent: "space-between", gap: "16px" }}
                        >
                          <span style={{ fontSize: "10px", color: "var(--t-secondary)" }}>{label}</span>
                          <span style={{ fontSize: "10px", fontWeight: 600, color: "var(--t-primary)" }}>{val}</span>
                        </div>
                      ))}
                    </div>

                    {/* SOS + payroll */}
                    <div
                      style={{
                        borderTop: "0.5px solid var(--t-divider)",
                        marginTop: "8px",
                        paddingTop: "8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "16px" }}>
                        <span style={{ fontSize: "10px", color: "var(--t-secondary)" }}>SOS</span>
                        <span style={{ fontSize: "10px", fontWeight: 600, color: "var(--t-primary)" }}>
                          #{p.sosRank} hardest schedule
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "16px" }}>
                        <span style={{ fontSize: "10px", color: "var(--t-secondary)" }}>Payroll</span>
                        <span style={{ fontSize: "10px", fontWeight: 600, color: p.color }}>
                          Tier {p.payrollTier} — {p.payrollAmount}
                        </span>
                      </div>
                    </div>

                    {/* Click hint — only shown when navigation is wired */}
                    {onTeamClick && (
                      <p style={{
                        marginTop: "9px",
                        fontSize: "9px",
                        color: "var(--t-secondary)",
                        textAlign: "center",
                        opacity: 0.7,
                        borderTop: "0.5px solid var(--t-divider)",
                        paddingTop: "7px",
                      }}>
                        Click bubble → Team Analysis
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Legend row */}
          <div
            className="px-5 py-4"
            style={{
              borderTop: "0.5px solid var(--t-divider)",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "20px",
            }}
          >
            {/* Payroll tier legend */}
            <div>
              <p style={{ ...LABEL, marginBottom: "8px" }}>Payroll Tier</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                {[1, 2, 3, 4].map((tier) => {
                  const active = hoveredFilter === null || (hoveredFilter.type === "tier" && hoveredFilter.tier === tier);
                  return (
                    <div
                      key={tier}
                      style={{ display: "flex", alignItems: "center", gap: "7px", cursor: "pointer", opacity: active ? 1 : 0.35, transition: "opacity 0.12s" }}
                      onMouseEnter={() => setHoveredFilter({ type: "tier", tier })}
                      onMouseLeave={() => setHoveredFilter(null)}
                    >
                      <div
                        style={{
                          width: "11px",
                          height: "11px",
                          borderRadius: "3px",
                          backgroundColor: TIER_COLORS[tier],
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: "10px", color: "var(--t-secondary)" }}>
                        {TIER_LABELS[tier]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SOS size legend */}
            <div>
              <p style={{ ...LABEL, marginBottom: "8px" }}>Schedule Difficulty</p>
              <p style={{ fontSize: "10px", color: "var(--t-secondary)", marginBottom: "10px", lineHeight: "1.4" }}>
                Larger bubble = harder schedule
              </p>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "16px" }}>
                {([
                  { label: "Easy",    size: 12, group: "easy"    as SosGroup },
                  { label: "Average", size: 19, group: "average" as SosGroup },
                  { label: "Hard",    size: 28, group: "hard"    as SosGroup },
                ]).map(({ label, size, group }) => {
                  const active = hoveredFilter === null || (hoveredFilter.type === "sos" && hoveredFilter.group === group);
                  return (
                    <div
                      key={label}
                      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", cursor: "pointer", opacity: active ? 1 : 0.35, transition: "opacity 0.12s" }}
                      onMouseEnter={() => setHoveredFilter({ type: "sos", group })}
                      onMouseLeave={() => setHoveredFilter(null)}
                    >
                      <div
                        style={{
                          width:  `${size}px`,
                          height: `${size}px`,
                          borderRadius: "50%",
                          backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)",
                          border: `1.5px solid ${isDark ? "rgba(255,255,255,0.30)" : "rgba(0,0,0,0.22)"}`,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: "9px", color: "var(--t-secondary)" }}>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

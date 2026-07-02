import { useState, useEffect, useCallback } from "react";
import { useTheme } from "@/context/ThemeContext";
import BoxScoreModal from "./BoxScoreModal";

// ── Team primary colors ────────────────────────────────────────────────────────
const TEAM_PRIMARY: Record<string, string> = {
  ARI: "#A71930", ATL: "#CE1141", BAL: "#DF4601", BOS: "#BD3039",
  CHC: "#0E3386", CWS: "#27251F", CIN: "#C6011F", CLE: "#00385D",
  COL: "#33006F", DET: "#0C2340", HOU: "#002D62", KC:  "#004687",
  LAA: "#BA0021", LAD: "#005A9C", MIA: "#00A3E0", MIL: "#0A2351",
  MIN: "#002B5C", NYM: "#002D72", NYY: "#132448", OAK: "#003831",
  PHI: "#E81828", PIT: "#27251F", SD:  "#2F241D", SF:  "#FD5A1E",
  SEA: "#0C2C56", STL: "#C41E3A", TB:  "#092C5C", TEX: "#003278",
  TOR: "#134A8E", WSH: "#AB0003",
};

// ── Date helpers ───────────────────────────────────────────────────────────────
function getTodayET(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const p: Record<string, string> = {};
  parts.forEach(({ type, value }) => { p[type] = value; });
  return `${p.year}-${p.month}-${p.day}`;
}

function getDisplayDateET(): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "long", day: "numeric", year: "numeric",
  }).format(new Date()).toUpperCase();
}

function formatGameTime(gameDate: string): string {
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric", minute: "2-digit", hour12: true,
    }).format(new Date(gameDate)) + " ET"
  );
}

// ── Types ──────────────────────────────────────────────────────────────────────
interface GameData {
  gamePk: number;
  awayAbbr: string;
  awayName: string;
  awayScore: number | undefined;
  homeAbbr: string;
  homeName: string;
  homeScore: number | undefined;
  state: "preview" | "live" | "final";
  statusLine: string;
  awayPitcher?: string;
  homePitcher?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseGame(g: any): GameData {
  const away = g.teams?.away;
  const home = g.teams?.home;
  if (!away || !home) return null as unknown as GameData;

  const abstract: string = (g.status?.abstractGameState ?? "").toLowerCase();
  const state: GameData["state"] =
    abstract === "live" ? "live" : abstract === "final" ? "final" : "preview";

  let statusLine = "";
  if (state === "final") {
    statusLine = "Final";
  } else if (state === "live") {
    const ls = g.linescore;
    const inning = ls?.currentInningOrdinal ?? "";
    const half = ls?.inningHalf === "Bottom" ? "▼" : "▲";
    const outs = ls?.outs ?? 0;
    statusLine = `${half} ${inning} · ${outs} out${outs !== 1 ? "s" : ""}`;
  } else {
    try { statusLine = formatGameTime(g.gameDate); } catch { statusLine = "TBD"; }
  }

  const awayPitcher: string | undefined =
    away.probablePitcher?.fullName?.split(" ").slice(-1)[0];
  const homePitcher: string | undefined =
    home.probablePitcher?.fullName?.split(" ").slice(-1)[0];

  return {
    gamePk: g.gamePk,
    awayAbbr: away.team?.abbreviation ?? "???",
    awayName: away.team?.name ?? "",
    awayScore: state !== "preview" ? (away.score as number | undefined) : undefined,
    homeAbbr: home.team?.abbreviation ?? "???",
    homeName: home.team?.name ?? "",
    homeScore: state !== "preview" ? (home.score as number | undefined) : undefined,
    state,
    statusLine,
    awayPitcher: state === "preview" ? awayPitcher : undefined,
    homePitcher: state === "preview" ? homePitcher : undefined,
  };
}

// ── Component ──────────────────────────────────────────────────────────────────
interface Props {
  onTeamClick?: (teamName: string) => void;
}

export default function ScoreboardCarousel({ onTeamClick }: Props) {
  const { isDark } = useTheme();
  const [games, setGames]           = useState<GameData[]>([]);
  const [loading, setLoading]       = useState(true);
  const [page, setPage]             = useState(0);
  const [query, setQuery]           = useState("");
  const [selectedPk, setSelectedPk] = useState<number | null>(null);
  const [isMobile, setIsMobile]     = useState(() => window.innerWidth < 768);
  const todayStr = getTodayET();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ── Layout constants (mobile vs desktop) ──────────────────────────────────
  const CARD_W    = isMobile ? 85  : 180;
  const CARD_GAP  = isMobile ? 6   : 12;
  const CARD_STEP = CARD_W + CARD_GAP;
  const VISIBLE   = 4;

  const fetchGames = useCallback(async () => {
    try {
      const res = await fetch(
        `https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=${todayStr}&hydrate=linescore,probablePitcher,team`
      );
      if (!res.ok) return;
      const json = await res.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any[] = json.dates?.[0]?.games ?? [];
      setGames(raw.map(parseGame).filter(Boolean));
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [todayStr]);

  useEffect(() => {
    fetchGames();
    const iv = setInterval(fetchGames, 30_000);
    return () => clearInterval(iv);
  }, [fetchGames]);

  const filteredGames = query.trim() === "" ? games : games.filter((g) => {
    const q = query.trim().toLowerCase();
    return (
      g.awayAbbr.toLowerCase().includes(q) ||
      g.homeAbbr.toLowerCase().includes(q) ||
      g.awayName.toLowerCase().includes(q) ||
      g.homeName.toLowerCase().includes(q)
    );
  });

  const pageCount = Math.max(1, Math.ceil(filteredGames.length / VISIBLE));
  const safePage  = Math.min(page, pageCount - 1);

  const gold  = isDark ? "#c8a96e" : "#8a6a2e";
  const muted = isDark ? "rgba(255,255,255,0.28)" : "rgba(28,20,16,0.28)";

  const LABEL: React.CSSProperties = {
    color: gold,
    fontSize: "9px",
    letterSpacing: "0.09em",
    textTransform: "uppercase",
    fontWeight: 600,
  };

  function scoreColor(
    mine: number | undefined,
    theirs: number | undefined,
    state: GameData["state"],
  ): string {
    if (state === "preview" || mine === undefined || theirs === undefined)
      return "var(--t-primary)";
    if (mine > theirs)  return gold;
    if (mine < theirs)  return muted;
    return "var(--t-primary)";
  }

  const arrowSize = isMobile ? "22px" : "28px";
  const arrowBtn = (disabled: boolean): React.CSSProperties => ({
    flexShrink: 0,
    width: arrowSize, height: arrowSize,
    borderRadius: "50%",
    border: "1px solid var(--t-card-border)",
    backgroundColor: "transparent",
    cursor: disabled ? "default" : "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: "18px", lineHeight: 1,
    color: disabled ? muted : "var(--t-primary)",
    opacity: disabled ? 0.35 : 1,
    transition: "opacity 0.15s",
  });

  // ── Team circle ─────────────────────────────────────────────────────────────
  const circle = (abbr: string, size: number): React.CSSProperties => ({
    width: `${size}px`, height: `${size}px`,
    borderRadius: "50%",
    backgroundColor: TEAM_PRIMARY[abbr] ?? "#555",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: abbr.length > 2 ? "5px" : "6px",
    fontWeight: 700, color: "#ffffff",
    letterSpacing: "-0.02em",
    flexShrink: 0,
  });

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div
        style={{
          backgroundColor: "var(--t-card)",
          border: "1px solid var(--t-card-border)",
          borderRadius: "8px",
          height: "148px",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <div
          className="w-5 h-5 border-2 rounded-full animate-spin"
          style={{ borderColor: "var(--t-gold-border)", borderTopColor: gold }}
        />
      </div>
    );
  }

  // ── No games ───────────────────────────────────────────────────────────────
  if (games.length === 0) {
    return (
      <div
        style={{
          backgroundColor: "var(--t-card)",
          border: "1px solid var(--t-card-border)",
          borderRadius: "8px",
          padding: "16px 20px",
        }}
      >
        <p style={{ ...LABEL, marginBottom: "8px" }}>
          TODAY'S GAMES — {getDisplayDateET()}
        </p>
        <p style={{ fontSize: "12px", color: "var(--t-secondary)" }}>
          No games scheduled today.
        </p>
      </div>
    );
  }

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <>
    <div
      style={{
        backgroundColor: "var(--t-card)",
        border: "1px solid var(--t-card-border)",
        borderRadius: "8px",
        padding: isMobile ? "10px 10px 8px" : "14px 16px 12px",
      }}
    >
      {/* Header row: date label + search bar — always same line */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "10px",
          gap: "8px",
          flexWrap: "nowrap",
        }}
      >
        <p style={{ ...LABEL, margin: 0, whiteSpace: "nowrap" }}>
          TODAY'S GAMES — {getDisplayDateET()}
        </p>

        {/* Search bar */}
        <div style={{ position: "relative", flexShrink: 0 }}>
          <svg
            viewBox="0 0 16 16"
            style={{
              position: "absolute", left: "7px", top: "50%", transform: "translateY(-50%)",
              width: "11px", height: "11px", pointerEvents: "none",
              color: isDark ? "rgba(255,255,255,0.35)" : "rgba(28,20,16,0.35)",
            }}
            fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
          >
            <circle cx="6.5" cy="6.5" r="5" />
            <line x1="10.5" y1="10.5" x2="14" y2="14" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            placeholder=""
            style={{
              width: isMobile ? "110px" : "178px",
              paddingLeft: "24px", paddingRight: "8px",
              paddingTop: "4px", paddingBottom: "4px",
              fontSize: "11px",
              backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(250,245,232,1)",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.12)" : "rgba(28,20,16,0.18)"}`,
              borderRadius: "5px",
              color: "var(--t-primary)",
              outline: "none",
            }}
          />
        </div>
      </div>

      {/* No match state */}
      {filteredGames.length === 0 && (
        <p style={{ fontSize: "11px", color: "var(--t-secondary)", opacity: 0.6, textAlign: "center", padding: "18px 0 10px" }}>
          No game found today
        </p>
      )}

      {/* Arrow + cards + arrow */}
      {filteredGames.length > 0 && (
      <div style={{ display: "flex", alignItems: "center", gap: isMobile ? "5px" : "8px" }}>

        {/* Left arrow */}
        <button
          style={arrowBtn(safePage === 0)}
          disabled={safePage === 0}
          onClick={() => setPage(p => Math.max(0, p - 1))}
          aria-label="Previous games"
        >
          ‹
        </button>

        {/* Viewport */}
        <div style={{ flex: 1, overflow: "hidden", minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              gap: `${CARD_GAP}px`,
              transform: `translateX(-${safePage * VISIBLE * CARD_STEP}px)`,
              transition: "transform 0.28s ease",
            }}
          >
            {filteredGames.map((g) => {
              const awayColor = scoreColor(g.awayScore, g.homeScore, g.state);
              const homeColor = scoreColor(g.homeScore, g.awayScore, g.state);

              // ── MOBILE card: vertical layout ─────────────────────────────
              if (isMobile) {
                return (
                  <div
                    key={g.gamePk}
                    onClick={() => setSelectedPk(g.gamePk)}
                    style={{
                      minWidth: `${CARD_W}px`,
                      width: `${CARD_W}px`,
                      height: "135px",
                      backgroundColor: isDark ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.022)",
                      border: "1px solid var(--t-card-border)",
                      borderRadius: "7px",
                      padding: "8px 4px 6px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "space-between",
                      cursor: "pointer",
                      boxSizing: "border-box",
                    }}
                  >
                    {/* Away team: circle + abbrev */}
                    <div
                      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}
                      onClick={(e) => { e.stopPropagation(); onTeamClick?.(g.awayName); }}
                    >
                      <div style={circle(g.awayAbbr, 22)} />
                      <span style={{ fontSize: "9px", fontWeight: 700, color: "var(--t-secondary)", lineHeight: 1 }}>
                        {g.awayAbbr}
                      </span>
                    </div>

                    {/* Score row: away — home */}
                    <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                      <span style={{ fontSize: "18px", fontWeight: 700, color: awayColor, lineHeight: 1, minWidth: "18px", textAlign: "right" }}>
                        {g.awayScore !== undefined ? g.awayScore : (g.state === "preview" ? "" : "")}
                      </span>
                      <span style={{ fontSize: "11px", color: muted, lineHeight: 1 }}>–</span>
                      <span style={{ fontSize: "18px", fontWeight: 700, color: homeColor, lineHeight: 1, minWidth: "18px", textAlign: "left" }}>
                        {g.homeScore !== undefined ? g.homeScore : ""}
                      </span>
                    </div>

                    {/* Home team: circle + abbrev */}
                    <div
                      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}
                      onClick={(e) => { e.stopPropagation(); onTeamClick?.(g.homeName); }}
                    >
                      <div style={circle(g.homeAbbr, 22)} />
                      <span style={{ fontSize: "9px", fontWeight: 700, color: "var(--t-secondary)", lineHeight: 1 }}>
                        {g.homeAbbr}
                      </span>
                    </div>

                    {/* Status */}
                    <span style={{
                      fontSize: "9px",
                      fontWeight: g.state === "live" ? 600 : 400,
                      color: g.state === "live"
                        ? (isDark ? "#e87c6a" : "#c0392b")
                        : "var(--t-secondary)",
                      lineHeight: 1,
                      textAlign: "center",
                      maxWidth: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      paddingInline: "2px",
                    }}>
                      {g.statusLine}
                    </span>
                  </div>
                );
              }

              // ── DESKTOP card: horizontal layout ──────────────────────────
              const desktopCircle = (abbr: string): React.CSSProperties => ({
                width: "26px", height: "26px",
                borderRadius: "50%",
                backgroundColor: TEAM_PRIMARY[abbr] ?? "#555",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: abbr.length > 2 ? "6px" : "7px",
                fontWeight: 700, color: "#ffffff",
                letterSpacing: "-0.02em",
                flexShrink: 0,
              });

              return (
                <div
                  key={g.gamePk}
                  onClick={() => setSelectedPk(g.gamePk)}
                  style={{
                    minWidth: `${CARD_W}px`,
                    width: `${CARD_W}px`,
                    backgroundColor: isDark ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.022)",
                    border: "1px solid var(--t-card-border)",
                    borderRadius: "7px",
                    padding: "10px 8px 8px",
                    display: "flex", flexDirection: "column", gap: "4px",
                    cursor: "pointer",
                  }}
                >
                  {/* Teams + scores */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "2px" }}>

                    {/* Away */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", width: "44px", flexShrink: 0 }}>
                      <div style={desktopCircle(g.awayAbbr)}>
                        {g.awayAbbr.length > 2 ? g.awayAbbr.slice(0, 2) : g.awayAbbr}
                      </div>
                      <span
                        style={{
                          fontSize: "8px", fontWeight: 600, color: "var(--t-secondary)",
                          cursor: onTeamClick ? "pointer" : "default",
                          textAlign: "center", lineHeight: 1,
                        }}
                        onClick={(e) => { e.stopPropagation(); onTeamClick?.(g.awayName); }}
                      >
                        {g.awayAbbr}
                      </span>
                    </div>

                    {/* Scores */}
                    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}>
                      <span style={{ fontSize: "22px", fontWeight: 700, color: awayColor, minWidth: "22px", textAlign: "right", lineHeight: 1 }}>
                        {g.awayScore !== undefined ? g.awayScore : ""}
                      </span>
                      <span style={{ fontSize: "11px", color: muted, flexShrink: 0 }}>–</span>
                      <span style={{ fontSize: "22px", fontWeight: 700, color: homeColor, minWidth: "22px", textAlign: "left", lineHeight: 1 }}>
                        {g.homeScore !== undefined ? g.homeScore : ""}
                      </span>
                    </div>

                    {/* Home */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", width: "44px", flexShrink: 0 }}>
                      <div style={desktopCircle(g.homeAbbr)}>
                        {g.homeAbbr.length > 2 ? g.homeAbbr.slice(0, 2) : g.homeAbbr}
                      </div>
                      <span
                        style={{
                          fontSize: "8px", fontWeight: 600, color: "var(--t-secondary)",
                          cursor: onTeamClick ? "pointer" : "default",
                          textAlign: "center", lineHeight: 1,
                        }}
                        onClick={(e) => { e.stopPropagation(); onTeamClick?.(g.homeName); }}
                      >
                        {g.homeAbbr}
                      </span>
                    </div>
                  </div>

                  {/* Status line */}
                  <div style={{ textAlign: "center", marginTop: "2px" }}>
                    <span style={{
                      fontSize: "10px",
                      fontWeight: g.state === "live" ? 600 : 400,
                      color: g.state === "live"
                        ? (isDark ? "#e87c6a" : "#c0392b")
                        : "var(--t-secondary)",
                    }}>
                      {g.statusLine}
                    </span>
                  </div>

                  {/* Probable pitchers — upcoming games only */}
                  {g.state === "preview" && (g.awayPitcher || g.homePitcher) && (
                    <div style={{ textAlign: "center" }}>
                      <span style={{ fontSize: "8px", color: "var(--t-secondary)", opacity: 0.62, lineHeight: 1 }}>
                        {g.awayPitcher ?? "TBD"} vs {g.homePitcher ?? "TBD"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right arrow */}
        <button
          style={arrowBtn(safePage >= pageCount - 1)}
          disabled={safePage >= pageCount - 1}
          onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
          aria-label="Next games"
        >
          ›
        </button>
      </div>
      )}

      {/* Page dots */}
      {filteredGames.length > 0 && pageCount > 1 && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "5px", marginTop: "10px" }}>
          {Array.from({ length: pageCount }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i)}
              aria-label={`Page ${i + 1}`}
              style={{
                width: i === safePage ? "16px" : "6px",
                height: "6px",
                borderRadius: "3px",
                backgroundColor: i === safePage
                  ? gold
                  : (isDark ? "rgba(255,255,255,0.22)" : "rgba(28,20,16,0.18)"),
                border: "none", cursor: "pointer", padding: 0,
                transition: "width 0.2s ease, background-color 0.2s ease",
              }}
            />
          ))}
        </div>
      )}
    </div>

    {/* Box score modal */}
    {selectedPk !== null && (
      <BoxScoreModal gamePk={selectedPk} onClose={() => setSelectedPk(null)} onTeamClick={onTeamClick} />
    )}
    </>
  );
}

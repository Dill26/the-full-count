import React, { useState, useEffect, useCallback, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";

// ── Team primary colors (same as carousel) ─────────────────────────────────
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

// ── Types ──────────────────────────────────────────────────────────────────
interface InningLine {
  num: number;
  awayRuns: number | undefined;
  homeRuns: number | undefined;
}

interface BatterRow {
  id: number;
  name: string;
  ab: number;
  r: number;
  h: number;
  rbi: number;
  hr: number;
  bb: number;
  k: number;
  ops: string;
}

interface PitcherRow {
  id: number;
  name: string;
  ip: string;
  h: number;
  r: number;
  er: number;
  bb: number;
  k: number;
  era: string;
  decision?: "W" | "L" | "S";
}

interface TeamBox {
  abbr: string;
  name: string;
  runs: number;
  hits: number;
  errors: number;
  wins?: number;
  losses?: number;
  batters: BatterRow[];
  pitchers: PitcherRow[];
}

interface PreviewData {
  awayAbbr: string;
  awayName: string;
  awayRecord: string;
  awayPitcher: string;
  homeAbbr: string;
  homeName: string;
  homeRecord: string;
  homePitcher: string;
  firstPitch: string;
  venue: string;
}

interface BoxScoreData {
  type: "live" | "final";
  awayTeam: TeamBox;
  homeTeam: TeamBox;
  innings: InningLine[];
  status: string;
  dateStr: string;
  venue: string;
  winner?: string;
  loser?: string;
  save?: string;
}

type FeedData = { type: "preview"; data: PreviewData } | { type: "game"; data: BoxScoreData };

// ── Parse feed/live API response ───────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseFeed(json: any): FeedData {
  const gd = json.gameData ?? {};
  const ld = json.liveData ?? {};

  const abstract: string = (gd.status?.abstractGameState ?? "").toLowerCase();
  const venue: string = gd.venue?.name ?? "";
  const dateRaw: string = gd.datetime?.dateTime ?? "";
  const dateStr = dateRaw
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        month: "long", day: "numeric", year: "numeric",
      }).format(new Date(dateRaw))
    : "";

  const awayGd = gd.teams?.away ?? {};
  const homeGd = gd.teams?.home ?? {};

  if (abstract === "preview") {
    const firstPitch = dateRaw
      ? new Intl.DateTimeFormat("en-US", {
          timeZone: "America/New_York",
          hour: "numeric", minute: "2-digit", hour12: true,
        }).format(new Date(dateRaw)) + " ET"
      : "TBD";

    const awayRec = awayGd.record;
    const homeRec = homeGd.record;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pitcherName = (p: any) => p?.probablePitcher?.fullName ?? "TBD";

    return {
      type: "preview",
      data: {
        awayAbbr: awayGd.abbreviation ?? "???",
        awayName: awayGd.name ?? "",
        awayRecord: awayRec ? `${awayRec.wins}-${awayRec.losses}` : "",
        awayPitcher: pitcherName(awayGd),
        homeAbbr: homeGd.abbreviation ?? "???",
        homeName: homeGd.name ?? "",
        homeRecord: homeRec ? `${homeRec.wins}-${homeRec.losses}` : "",
        homePitcher: pitcherName(homeGd),
        firstPitch,
        venue,
      },
    };
  }

  // Live or final
  const ls = ld.linescore ?? {};
  const innings: InningLine[] = (ls.innings ?? []).map((inn: any) => ({
    num: inn.num,
    awayRuns: inn.away?.runs,
    homeRuns: inn.home?.runs,
  }));

  const bs = ld.boxscore ?? {};
  const decisions = ld.decisions ?? {};

  const winnerId: number | undefined = decisions.winner?.id;
  const loserId: number | undefined = decisions.loser?.id;
  const saveId: number | undefined = decisions.save?.id;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function buildTeam(side: "away" | "home", gdTeam: any): TeamBox {
    const bsTeam = bs.teams?.[side] ?? {};
    const players: Record<string, any> = bsTeam.players ?? {};

    // Batters — preserve batting order
    const batterIds: number[] = bsTeam.battingOrder ?? bsTeam.batters ?? [];
    const batters: BatterRow[] = batterIds.map((id: number) => {
      const p = players[`ID${id}`] ?? {};
      const bat = p.stats?.batting ?? {};
      return {
        id,
        name: p.person?.fullName ?? `Player ${id}`,
        ab:  bat.atBats ?? 0,
        r:   bat.runs ?? 0,
        h:   bat.hits ?? 0,
        rbi: bat.rbi ?? 0,
        hr:  bat.homeRuns ?? 0,
        bb:  bat.baseOnBalls ?? 0,
        k:   bat.strikeOuts ?? 0,
        ops: "-",
      };
    }).filter((b: BatterRow) => b.ab > 0 || b.bb > 0);

    // Pitchers
    const pitcherIds: number[] = bsTeam.pitchers ?? [];
    const pitchers: PitcherRow[] = pitcherIds.map((id: number) => {
      const p = players[`ID${id}`] ?? {};
      const pit = p.stats?.pitching ?? {};
      let decision: PitcherRow["decision"] | undefined;
      if (id === winnerId) decision = "W";
      else if (id === loserId) decision = "L";
      else if (id === saveId) decision = "S";
      return {
        id,
        name: p.person?.fullName ?? `Pitcher ${id}`,
        ip:  pit.inningsPitched ?? "0.0",
        h:   pit.hits ?? 0,
        r:   pit.runs ?? 0,
        er:  pit.earnedRuns ?? 0,
        bb:  pit.baseOnBalls ?? 0,
        k:   pit.strikeOuts ?? 0,
        era: pit.era ?? "-",
        decision,
      };
    });

    const lsTeam = ls.teams?.[side] ?? {};
    const rec = gdTeam.record;

    return {
      abbr:    gdTeam.abbreviation ?? "???",
      name:    gdTeam.name ?? "",
      runs:    lsTeam.runs ?? 0,
      hits:    lsTeam.hits ?? 0,
      errors:  lsTeam.errors ?? 0,
      wins:    rec?.wins,
      losses:  rec?.losses,
      batters,
      pitchers,
    };
  }

  const awayTeam = buildTeam("away", awayGd);
  const homeTeam = buildTeam("home", homeGd);

  let status = abstract === "final" ? "Final" : "";
  if (abstract === "live") {
    const ord = ls.currentInningOrdinal ?? "";
    const half = ls.inningHalf === "Bottom" ? "▼" : "▲";
    status = `${half} ${ord}`;
  }

  return {
    type: "game",
    data: {
      type: abstract === "final" ? "final" : "live",
      awayTeam,
      homeTeam,
      innings,
      status,
      dateStr,
      venue,
      winner: decisions.winner?.fullName,
      loser:  decisions.loser?.fullName,
      save:   decisions.save?.fullName,
    },
  };
}

// ── Sub-components ─────────────────────────────────────────────────────────

function TeamCircle({ abbr, size = 36 }: { abbr: string; size?: number }) {
  return (
    <div style={{
      width: `${size}px`, height: `${size}px`,
      borderRadius: "50%",
      backgroundColor: TEAM_PRIMARY[abbr] ?? "#555",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: abbr.length > 2 ? `${size * 0.28}px` : `${size * 0.32}px`,
      fontWeight: 700, color: "#fff",
      letterSpacing: "-0.02em", flexShrink: 0,
    }}>
      {abbr.length > 2 ? abbr.slice(0, 2) : abbr}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
interface Props {
  gamePk: number;
  onClose: () => void;
  onTeamClick?: (teamName: string) => void;
}

export default function BoxScoreModal({ gamePk, onClose, onTeamClick }: Props) {
  const { isDark } = useTheme();
  const [feed, setFeed]       = useState<FeedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchFeed = useCallback(async () => {
    try {
      const res = await fetch(`https://statsapi.mlb.com/api/v1.1/game/${gamePk}/feed/live`);
      if (!res.ok) throw new Error("bad response");
      const json = await res.json();
      const parsed = parseFeed(json);

      if (parsed.type === "game") {
        const data = parsed.data;
        const allBatters  = [...data.awayTeam.batters,  ...data.homeTeam.batters];
        const allPitchers = [...data.awayTeam.pitchers, ...data.homeTeam.pitchers];

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fetchOps = (id: number) =>
          fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=season&season=2026&group=hitting`)
            .then(r => r.json())
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .then((d: any) => ({ id, ops: d.stats?.[0]?.splits?.[0]?.stat?.ops as string | undefined }))
            .catch(() => ({ id, ops: undefined }));

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fetchEra = (id: number) =>
          fetch(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=season&season=2026&group=pitching`)
            .then(r => r.json())
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .then((d: any) => ({ id, era: d.stats?.[0]?.splits?.[0]?.stat?.era as string | undefined }))
            .catch(() => ({ id, era: undefined }));

        const [opsResults, eraResults] = await Promise.all([
          Promise.all(allBatters.map(b => fetchOps(b.id))),
          Promise.all(allPitchers.map(p => fetchEra(p.id))),
        ]);

        const opsMap = new Map(opsResults.map(r => [r.id, r.ops ?? "-"]));
        const eraMap = new Map(eraResults.map(r => [r.id, r.era ?? "-"]));

        data.awayTeam = {
          ...data.awayTeam,
          batters:  data.awayTeam.batters.map(b  => ({ ...b,  ops: opsMap.get(b.id) ?? "-" })),
          pitchers: data.awayTeam.pitchers.map(p => ({ ...p,  era: eraMap.get(p.id) ?? "-" })),
        };
        data.homeTeam = {
          ...data.homeTeam,
          batters:  data.homeTeam.batters.map(b  => ({ ...b,  ops: opsMap.get(b.id) ?? "-" })),
          pitchers: data.homeTeam.pitchers.map(p => ({ ...p,  era: eraMap.get(p.id) ?? "-" })),
        };
      }

      setFeed(parsed);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [gamePk]);

  useEffect(() => { fetchFeed(); }, [fetchFeed]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Combined: close modal then navigate to team
  const handleTeamNavigate = useCallback((teamName: string) => {
    onClose();
    onTeamClick?.(teamName);
  }, [onClose, onTeamClick]);

  // ── Tokens ─────────────────────────────────────────────────────────────
  const gold    = isDark ? "#c8a96e" : "#8a6a2e";
  const cardBg  = isDark ? "#1e1912" : "#faf5e8";
  const border  = isDark ? "rgba(200,169,110,0.18)" : "rgba(139,106,46,0.2)";
  const rowEven = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)";
  const muted   = isDark ? "rgba(255,255,255,0.45)" : "rgba(28,20,16,0.5)";

  const LABEL: React.CSSProperties = {
    fontSize: "9px", letterSpacing: "0.09em",
    textTransform: "uppercase", fontWeight: 600,
    color: gold,
  };

  const TH: React.CSSProperties = {
    ...LABEL,
    padding: "5px 8px",
    textAlign: "right",
    whiteSpace: "nowrap",
  };
  const TD: React.CSSProperties = {
    fontSize: "11px", padding: "5px 8px",
    color: "var(--t-primary)",
    textAlign: "right", whiteSpace: "nowrap",
  };

  // ── Overlay ─────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        backgroundColor: "rgba(0,0,0,0.62)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={scrollRef}
        style={{
          backgroundColor: cardBg,
          border: `1px solid ${border}`,
          borderRadius: "10px",
          width: "100%", maxWidth: "700px",
          maxHeight: "90vh",
          overflowY: "auto",
          position: "relative",
          boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "sticky", top: "10px",
            float: "right", marginRight: "12px",
            width: "26px", height: "26px",
            borderRadius: "50%",
            backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
            border: "none", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "15px", lineHeight: 1,
            color: "var(--t-primary)",
            zIndex: 10,
          }}
          aria-label="Close"
        >
          ×
        </button>

        <div style={{ padding: "20px 24px 24px" }}>

          {/* ── Loading ── */}
          {loading && (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "120px" }}>
              <div
                className="w-5 h-5 border-2 rounded-full animate-spin"
                style={{ borderColor: "rgba(200,169,110,0.25)", borderTopColor: gold }}
              />
            </div>
          )}

          {/* ── Error ── */}
          {!loading && error && (
            <p style={{ textAlign: "center", color: muted, fontSize: "13px", padding: "40px 0" }}>
              Unable to load game data.
            </p>
          )}

          {/* ── Preview game ── */}
          {!loading && !error && feed?.type === "preview" && (
            <PreviewView data={feed.data} isDark={isDark} gold={gold} muted={muted} LABEL={LABEL} onTeamNavigate={handleTeamNavigate} />
          )}

          {/* ── Live / Final ── */}
          {!loading && !error && feed?.type === "game" && (
            <GameView
              data={feed.data}
              isDark={isDark}
              gold={gold}
              muted={muted}
              border={border}
              rowEven={rowEven}
              LABEL={LABEL}
              TH={TH}
              TD={TD}
              onTeamNavigate={handleTeamNavigate}
            />
          )}

        </div>
      </div>
    </div>
  );
}

// ── Preview view ───────────────────────────────────────────────────────────
function PreviewView({
  data, isDark, gold, muted, LABEL, onTeamNavigate,
}: {
  data: PreviewData;
  isDark: boolean;
  gold: string;
  muted: string;
  LABEL: React.CSSProperties;
  onTeamNavigate?: (teamName: string) => void;
}) {
  const canNav = !!onTeamNavigate;
  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "20px", marginBottom: "20px" }}>
        <div
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", cursor: canNav ? "pointer" : "default" }}
          onClick={() => onTeamNavigate?.(data.awayName)}
          onMouseEnter={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "0.9"; }}
          onMouseLeave={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          <TeamCircle abbr={data.awayAbbr} size={44} />
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--t-primary)" }}>{data.awayAbbr}</span>
          {data.awayRecord && <span style={{ fontSize: "11px", color: muted }}>{data.awayRecord}</span>}
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "13px", fontWeight: 600, color: gold, letterSpacing: "0.06em" }}>AT</div>
          <div style={{ fontSize: "11px", color: muted, marginTop: "4px" }}>{data.firstPitch}</div>
        </div>

        <div
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", cursor: canNav ? "pointer" : "default" }}
          onClick={() => onTeamNavigate?.(data.homeName)}
          onMouseEnter={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "0.9"; }}
          onMouseLeave={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          <TeamCircle abbr={data.homeAbbr} size={44} />
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--t-primary)" }}>{data.homeAbbr}</span>
          {data.homeRecord && <span style={{ fontSize: "11px", color: muted }}>{data.homeRecord}</span>}
        </div>
      </div>

      {/* Venue */}
      {data.venue && (
        <p style={{ textAlign: "center", fontSize: "11px", color: muted, marginBottom: "20px" }}>
          {data.venue}
        </p>
      )}

      {/* Probable pitchers */}
      <p style={{ ...LABEL, marginBottom: "10px" }}>Probable Pitchers</p>
      <div style={{ display: "flex", gap: "12px" }}>
        {[
          { side: "Away", abbr: data.awayAbbr, name: data.awayPitcher },
          { side: "Home", abbr: data.homeAbbr, name: data.homePitcher },
        ].map(({ side, abbr, name }) => (
          <div
            key={side}
            style={{
              flex: 1, padding: "10px 12px",
              border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`,
              borderRadius: "7px",
              display: "flex", flexDirection: "column", gap: "3px",
            }}
          >
            <span style={{ fontSize: "9px", color: muted, letterSpacing: "0.06em", textTransform: "uppercase" }}>
              {side} — {abbr}
            </span>
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--t-primary)" }}>{name}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ── Game view (live / final) ───────────────────────────────────────────────
function GameView({
  data, isDark, gold, muted, border, rowEven, LABEL, TH, TD, onTeamNavigate,
}: {
  data: BoxScoreData;
  isDark: boolean;
  gold: string;
  muted: string;
  border: string;
  rowEven: string;
  LABEL: React.CSSProperties;
  TH: React.CSSProperties;
  TD: React.CSSProperties;
  onTeamNavigate?: (teamName: string) => void;
}) {
  const { away, home } = { away: data.awayTeam, home: data.homeTeam };
  const canNav = !!onTeamNavigate;

  // ── Header ──────────────────────────────────────────────────────────────
  const awayWins  = away.runs > home.runs;
  const homeWins  = home.runs > away.runs;
  const scoreStyle = (wins: boolean): React.CSSProperties => ({
    fontSize: "42px", fontWeight: 800, lineHeight: 1,
    color: wins ? gold : (isDark ? "rgba(255,255,255,0.38)" : "rgba(28,20,16,0.35)"),
  });

  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", marginBottom: "8px" }}>
        <div
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", minWidth: "80px", cursor: canNav ? "pointer" : "default" }}
          onClick={() => onTeamNavigate?.(away.name)}
          onMouseEnter={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "0.9"; }}
          onMouseLeave={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          <TeamCircle abbr={away.abbr} size={44} />
          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--t-primary)" }}>{away.abbr}</span>
          {away.wins !== undefined && (
            <span style={{ fontSize: "10px", color: muted }}>{away.wins}–{away.losses}</span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={scoreStyle(awayWins)}>{away.runs}</span>
          <span style={{ fontSize: "20px", color: muted, fontWeight: 300 }}>–</span>
          <span style={scoreStyle(homeWins)}>{home.runs}</span>
        </div>

        <div
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", minWidth: "80px", cursor: canNav ? "pointer" : "default" }}
          onClick={() => onTeamNavigate?.(home.name)}
          onMouseEnter={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "0.9"; }}
          onMouseLeave={(e) => { if (canNav) (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        >
          <TeamCircle abbr={home.abbr} size={44} />
          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--t-primary)" }}>{home.abbr}</span>
          {home.wins !== undefined && (
            <span style={{ fontSize: "10px", color: muted }}>{home.wins}–{home.losses}</span>
          )}
        </div>
      </div>

      {/* Status + date/venue */}
      <div style={{ textAlign: "center", marginBottom: "20px" }}>
        <div style={{
          fontSize: "13px", fontWeight: 600,
          color: data.type === "live" ? (isDark ? "#e87c6a" : "#c0392b") : "var(--t-primary)",
          marginBottom: "3px",
        }}>
          {data.status}
        </div>
        {(data.dateStr || data.venue) && (
          <div style={{ fontSize: "11px", color: muted }}>
            {[data.dateStr, data.venue].filter(Boolean).join(" · ")}
          </div>
        )}
      </div>

      {/* ── Line score ── */}
      {data.innings.length > 0 && (
        <>
          <p style={{ ...LABEL, marginBottom: "8px" }}>Line Score</p>
          <div style={{ overflowX: "auto", marginBottom: "20px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
              <thead>
                <tr>
                  <th style={{ ...TH, textAlign: "left", minWidth: "42px" }}></th>
                  {data.innings.map((inn) => (
                    <th key={inn.num} style={{ ...TH, minWidth: "26px" }}>{inn.num}</th>
                  ))}
                  <th style={{ ...TH, borderLeft: `1px solid ${border}`, paddingLeft: "12px" }}>R</th>
                  <th style={TH}>H</th>
                  <th style={TH}>E</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: away.abbr, runs: data.innings.map(i => i.awayRuns), totR: away.runs, totH: away.hits, totE: away.errors },
                  { label: home.abbr, runs: data.innings.map(i => i.homeRuns), totR: home.runs, totH: home.hits, totE: home.errors },
                ].map((row, ri) => (
                  <tr key={row.label} style={{ backgroundColor: ri % 2 === 1 ? rowEven : "transparent" }}>
                    <td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>{row.label}</td>
                    {row.runs.map((r, i) => (
                      <td key={i} style={{ ...TD, color: r === undefined ? muted : "var(--t-primary)" }}>
                        {r !== undefined ? r : "x"}
                      </td>
                    ))}
                    <td style={{ ...TD, borderLeft: `1px solid ${border}`, paddingLeft: "12px", fontWeight: 700 }}>{row.totR}</td>
                    <td style={{ ...TD, fontWeight: 600 }}>{row.totH}</td>
                    <td style={TD}>{row.totE}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ── Batting stats ── */}
      {(away.batters.length > 0 || home.batters.length > 0) && (
        <>
          <p style={{ ...LABEL, marginBottom: "8px" }}>Batting</p>
          {[away, home].map((team) => (
            team.batters.length > 0 && (
              <div key={team.abbr} style={{ marginBottom: "16px" }}>
                <div style={{
                  fontSize: "10px", fontWeight: 700, color: "var(--t-primary)",
                  padding: "4px 8px",
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  borderRadius: "4px 4px 0 0",
                }}>
                  {team.name}
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${border}` }}>
                        <th style={{ ...TH, textAlign: "left" }}>Player</th>
                        <th style={TH}>AB</th>
                        <th style={TH}>R</th>
                        <th style={TH}>H</th>
                        <th style={TH}>RBI</th>
                        <th style={TH}>HR</th>
                        <th style={TH}>BB</th>
                        <th style={TH}>K</th>
                        <th style={TH}>OPS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.batters.map((b, i) => (
                        <tr key={b.id} style={{ backgroundColor: i % 2 === 1 ? rowEven : "transparent" }}>
                          <td style={{
                            ...TD, textAlign: "left",
                            fontWeight: b.hr > 0 ? 700 : 400,
                            color: b.hr > 0 ? gold : "var(--t-primary)",
                            maxWidth: "140px", overflow: "hidden",
                            textOverflow: "ellipsis", whiteSpace: "nowrap",
                          }}>
                            {b.name}
                            {b.hr > 0 && (
                              <span style={{ fontSize: "9px", marginLeft: "4px", color: gold }}>HR</span>
                            )}
                          </td>
                          <td style={TD}>{b.ab}</td>
                          <td style={TD}>{b.r}</td>
                          <td style={TD}>{b.h}</td>
                          <td style={TD}>{b.rbi}</td>
                          <td style={{ ...TD, fontWeight: b.hr > 0 ? 700 : 400, color: b.hr > 0 ? gold : "var(--t-primary)" }}>{b.hr}</td>
                          <td style={TD}>{b.bb}</td>
                          <td style={TD}>{b.k}</td>
                          <td style={TD}>{b.ops}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ))}
        </>
      )}

      {/* ── Pitching stats ── */}
      {(away.pitchers.length > 0 || home.pitchers.length > 0) && (
        <>
          <p style={{ ...LABEL, marginBottom: "8px" }}>Pitching</p>
          {[away, home].map((team) => (
            team.pitchers.length > 0 && (
              <div key={team.abbr + "-p"} style={{ marginBottom: "16px" }}>
                <div style={{
                  fontSize: "10px", fontWeight: 700, color: "var(--t-primary)",
                  padding: "4px 8px",
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                  borderRadius: "4px 4px 0 0",
                }}>
                  {team.name}
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px" }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${border}` }}>
                        <th style={{ ...TH, textAlign: "left" }}>Pitcher</th>
                        <th style={TH}>IP</th>
                        <th style={TH}>H</th>
                        <th style={TH}>R</th>
                        <th style={TH}>ER</th>
                        <th style={TH}>BB</th>
                        <th style={TH}>K</th>
                        <th style={TH}>ERA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.pitchers.map((p, i) => (
                        <tr key={p.id} style={{ backgroundColor: i % 2 === 1 ? rowEven : "transparent" }}>
                          <td style={{
                            ...TD, textAlign: "left",
                            maxWidth: "150px", overflow: "hidden",
                            textOverflow: "ellipsis", whiteSpace: "nowrap",
                          }}>
                            {p.name}
                            {p.decision && (
                              <span style={{
                                fontSize: "9px", fontWeight: 700, marginLeft: "5px",
                                color: p.decision === "W" ? (isDark ? "#7ec87a" : "#1e7a1e")
                                  : p.decision === "L" ? (isDark ? "#e87c6a" : "#c0392b")
                                  : gold,
                              }}>
                                {p.decision}
                              </span>
                            )}
                          </td>
                          <td style={TD}>{p.ip}</td>
                          <td style={TD}>{p.h}</td>
                          <td style={TD}>{p.r}</td>
                          <td style={TD}>{p.er}</td>
                          <td style={TD}>{p.bb}</td>
                          <td style={TD}>{p.k}</td>
                          <td style={TD}>{p.era}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          ))}
        </>
      )}

      {/* ── Footer W/L/S ── */}
      {(data.winner || data.loser) && (
        <div style={{
          marginTop: "4px", paddingTop: "12px",
          borderTop: `1px solid ${border}`,
          fontSize: "11px", color: muted,
          display: "flex", flexWrap: "wrap", gap: "6px 14px",
        }}>
          {data.winner && <span><strong style={{ color: isDark ? "#7ec87a" : "#1e7a1e" }}>W:</strong> {data.winner}</span>}
          {data.loser  && <span><strong style={{ color: isDark ? "#e87c6a" : "#c0392b" }}>L:</strong> {data.loser}</span>}
          {data.save   && <span><strong style={{ color: gold }}>S:</strong> {data.save}</span>}
        </div>
      )}
    </>
  );
}

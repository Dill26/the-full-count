import { useState, useEffect, useRef } from "react";
import { useLeagueTrends, getMostRecentSeason, TeamL10, PlayerStat } from "@/hooks/useLeagueTrends";
import LeagueLandscape from "@/components/LeagueLandscape";
import ScoreboardCarousel from "@/components/ScoreboardCarousel";
import DivisionStandings from "@/components/DivisionStandings";
import LeagueOverviewSidebar from "@/components/LeagueOverviewSidebar";

/* ─── Shared styles ─────────────────────────────────────────────── */
const CARD: React.CSSProperties = {
  backgroundColor: "var(--t-card)",
  border: "1px solid var(--t-card-border)",
  borderRadius: "8px",
  overflow: "hidden",
};

const LABEL: React.CSSProperties = {
  color: "var(--t-label)",
  fontSize: "9px",
  letterSpacing: "0.09em",
  textTransform: "uppercase",
  fontWeight: 600,
};

/* ─── Stat config ───────────────────────────────────────────────── */
interface StatConfig {
  key: string;
  label: string;
  category: "Hitting" | "Pitching";
  group: "hitting" | "pitching";
  apiStat: string;
  playerPool: "All" | "qualified";
  leadersOrder: "desc" | "asc";
  format: (v: string) => string;
}

const fmtRatio = (v: string): string => {
  const n = parseFloat(v);
  if (isNaN(n)) return v || "—";
  return n.toFixed(3).replace(/^0\./, ".");
};
const fmtDecimal2 = (v: string): string => {
  const n = parseFloat(v);
  return isNaN(n) ? (v || "—") : n.toFixed(2);
};
const fmtDecimal1 = (v: string): string => {
  const n = parseFloat(v);
  return isNaN(n) ? (v || "—") : n.toFixed(1);
};
const fmtInt = (v: string): string => {
  const n = parseFloat(v);
  return isNaN(n) ? (v || "—") : String(Math.round(n));
};

const ALL_STATS: StatConfig[] = [
  // Hitting
  { key: "hr",      label: "Home Runs",       category: "Hitting",  group: "hitting",  apiStat: "homeRuns",          playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "avg",     label: "Batting Average", category: "Hitting",  group: "hitting",  apiStat: "avg",               playerPool: "qualified", leadersOrder: "desc", format: fmtRatio },
  { key: "ops",     label: "OPS",             category: "Hitting",  group: "hitting",  apiStat: "ops",               playerPool: "qualified", leadersOrder: "desc", format: fmtRatio },
  { key: "rbi",     label: "RBI",             category: "Hitting",  group: "hitting",  apiStat: "rbi",               playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "runs",    label: "Runs",            category: "Hitting",  group: "hitting",  apiStat: "runs",              playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "hits",    label: "Hits",            category: "Hitting",  group: "hitting",  apiStat: "hits",              playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "doubles", label: "Doubles",         category: "Hitting",  group: "hitting",  apiStat: "doubles",           playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "triples", label: "Triples",         category: "Hitting",  group: "hitting",  apiStat: "triples",           playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "sb",      label: "Stolen Bases",    category: "Hitting",  group: "hitting",  apiStat: "stolenBases",       playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "obp",     label: "OBP",             category: "Hitting",  group: "hitting",  apiStat: "obp",               playerPool: "qualified", leadersOrder: "desc", format: fmtRatio },
  { key: "slg",     label: "SLG",             category: "Hitting",  group: "hitting",  apiStat: "slg",               playerPool: "qualified", leadersOrder: "desc", format: fmtRatio },
  { key: "bso",     label: "Strikeouts",      category: "Hitting",  group: "hitting",  apiStat: "strikeOuts",        playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "bb",      label: "Walks",           category: "Hitting",  group: "hitting",  apiStat: "baseOnBalls",       playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  // Pitching
  { key: "era",     label: "ERA",             category: "Pitching", group: "pitching", apiStat: "era",               playerPool: "qualified", leadersOrder: "asc",  format: fmtDecimal2 },
  { key: "pso",     label: "Strikeouts",      category: "Pitching", group: "pitching", apiStat: "strikeOuts",        playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "whip",    label: "WHIP",            category: "Pitching", group: "pitching", apiStat: "whip",              playerPool: "qualified", leadersOrder: "asc",  format: fmtDecimal2 },
  { key: "wins",    label: "Wins",            category: "Pitching", group: "pitching", apiStat: "wins",              playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "saves",   label: "Saves",           category: "Pitching", group: "pitching", apiStat: "saves",             playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "ip",      label: "Innings Pitched", category: "Pitching", group: "pitching", apiStat: "inningsPitched",    playerPool: "qualified", leadersOrder: "desc", format: fmtDecimal1 },
  { key: "holds",   label: "Holds",           category: "Pitching", group: "pitching", apiStat: "holds",             playerPool: "All",       leadersOrder: "desc", format: fmtInt },
  { key: "k9",      label: "K/9",             category: "Pitching", group: "pitching", apiStat: "strikeoutsPer9Inn", playerPool: "qualified", leadersOrder: "desc", format: fmtDecimal2 },
  { key: "bb9",     label: "BB/9",            category: "Pitching", group: "pitching", apiStat: "walksPer9Inn",      playerPool: "qualified", leadersOrder: "asc",  format: fmtDecimal2 },
  { key: "losses",  label: "Losses",          category: "Pitching", group: "pitching", apiStat: "losses",            playerPool: "All",       leadersOrder: "desc", format: fmtInt },
];

/* ─── Generic stat fetcher for search ──────────────────────────── */
async function fetchStatLeaderboard(
  season: number,
  stat: StatConfig,
  order: "asc" | "desc",
  limit: number
): Promise<PlayerStat[]> {
  const url = `https://statsapi.mlb.com/api/v1/stats?stats=season&group=${stat.group}&season=${season}&playerPool=${stat.playerPool}&sortStat=${stat.apiStat}&order=${order}&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("fetch failed");
  const data = await res.json();
  return (data.stats?.[0]?.splits ?? []).map((s: {
    player?: { fullName?: string };
    team?: { name?: string };
    stat?: Record<string, unknown>;
  }) => ({
    playerId: 0,
    playerName: s.player?.fullName ?? "",
    teamName: s.team?.name ?? "",
    value: stat.format(String(s.stat?.[stat.apiStat] ?? "")),
  }));
}

/* ─── LeagueTrendsProps ─────────────────────────────────────────── */
interface LeagueTrendsProps {
  onTeamClick?: (teamName: string) => void;
  onPlayerClick?: (playerName: string) => void;
}

/* ─── Main component ────────────────────────────────────────────── */
export default function LeagueTrends({ onTeamClick, onPlayerClick }: LeagueTrendsProps) {
  const { data, loading, error } = useLeagueTrends();
  const [selectedStat, setSelectedStat] = useState<StatConfig | null>(null);
  const season = getMostRecentSeason();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32" style={{ color: "var(--t-secondary)" }}>
        <div
          className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
          style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
        />
        <p className="text-sm">Loading league trends...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700">
        {error ?? "Failed to load league trends."}
      </div>
    );
  }

  return (
    <>
      {/* ── Floating sidebar — overlay only, does not affect layout ── */}
      <LeagueOverviewSidebar />

      <div className="max-w-5xl mx-auto flex flex-col gap-6">

        {/* ── Scoreboard Carousel ── */}
        <div id="scoreboard" style={{ scrollMarginTop: "108px" }}>
          <ScoreboardCarousel onTeamClick={onTeamClick} />
        </div>

        {/* ── Division Standings ── */}
        <div id="standings" style={{ scrollMarginTop: "108px" }}>
          <DivisionStandings onTeamClick={onTeamClick} />
        </div>

        {/* ── Hot / Cold Teams ── */}
        <div id="whos-hot" className="grid grid-cols-2 gap-6" style={{ scrollMarginTop: "108px" }}>
          <div className="flex flex-col gap-4">
            <h2 className="text-base font-bold tracking-tight uppercase text-center" style={{ color: "var(--t-win)" }}>
              Who's Hot
            </h2>
            <TeamTable teams={data.hottestTeams} label="Hottest Teams" recordColor="var(--t-win)" onTeamClick={onTeamClick} />
          </div>
          <div className="flex flex-col gap-4">
            <h2 className="text-base font-bold tracking-tight uppercase text-center" style={{ color: "var(--t-win)" }}>
              Who's Cold
            </h2>
            <TeamTable teams={data.coldestTeams} label="Coldest Teams" recordColor="var(--t-loss)" onTeamClick={onTeamClick} />
          </div>
        </div>

        {/* ── League Landscape scatter plot ── */}
        <div id="league-landscape" style={{ scrollMarginTop: "108px" }}>
          <LeagueLandscape onTeamClick={onTeamClick} />
        </div>

        {/* ── Stat Search ── */}
        <div id="stat-search" style={{ scrollMarginTop: "108px" }}>
          <StatSearchBar selectedStat={selectedStat} onStatSelect={setSelectedStat} />
          {selectedStat && (
            <StatSearchResult stat={selectedStat} season={season} onPlayerClick={onPlayerClick} />
          )}
        </div>

        {/* ── Leaders / Laggards ── */}
        <div id="league-leaders" className="grid grid-cols-2 gap-6" style={{ scrollMarginTop: "108px" }}>
          <div className="flex flex-col gap-3">
            <p className="text-center" style={{ ...LABEL, paddingTop: "4px" }}>League Leaders</p>
            <div className="grid grid-cols-4 gap-1.5">
              <StatCard title="HR Leaders"  players={data.hrLeaders}  onPlayerClick={onPlayerClick} />
              <StatCard title="AVG Leaders" players={data.avgLeaders} onPlayerClick={onPlayerClick} />
              <StatCard title="OPS Leaders" players={data.opsLeaders} onPlayerClick={onPlayerClick} />
              <StatCard title="ERA Leaders" players={data.eraLeaders} onPlayerClick={onPlayerClick} />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-center" style={{ ...LABEL, paddingTop: "4px" }}>League Losers</p>
            <div className="grid grid-cols-4 gap-1.5">
              <StatCard title="HR Laggards"  players={data.hrLaggards}  onPlayerClick={onPlayerClick} />
              <StatCard title="AVG Laggards" players={data.avgLaggards} onPlayerClick={onPlayerClick} />
              <StatCard title="OPS Laggards" players={data.opsLaggards} onPlayerClick={onPlayerClick} />
              <StatCard title="ERA Laggards" players={data.eraLaggards} onPlayerClick={onPlayerClick} />
            </div>
          </div>
        </div>

      </div>
    </>
  );
}

/* ─── Stat Search Bar ───────────────────────────────────────────── */
function StatSearchBar({
  selectedStat,
  onStatSelect,
}: {
  selectedStat: StatConfig | null;
  onStatSelect: (stat: StatConfig | null) => void;
}) {
  const [query, setQuery] = useState(selectedStat?.label ?? "");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery(selectedStat?.label ?? "");
  }, [selectedStat]);

  const matches =
    query.trim() === ""
      ? []
      : ALL_STATS.filter((s) =>
          s.label.toLowerCase().includes(query.toLowerCase()) ||
          s.category.toLowerCase().includes(query.toLowerCase())
        ).slice(0, 10);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    setQuery(v);
    if (selectedStat && v !== selectedStat.label) {
      onStatSelect(null);
    }
    setOpen(v.trim().length > 0);
  }

  function handleSelect(stat: StatConfig) {
    setQuery(stat.label);
    setOpen(false);
    onStatSelect(stat);
    inputRef.current?.blur();
  }

  function handleClear() {
    setQuery("");
    setOpen(false);
    onStatSelect(null);
    inputRef.current?.focus();
  }

  function handleBlur() {
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  }

  function handleMouseDown() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {/* Input */}
      <div
        style={{
          ...CARD,
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "10px 14px",
          overflow: "visible",
        }}
      >
        {/* Search icon */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ color: "var(--t-secondary)", flexShrink: 0 }}
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => {
            if (query.trim().length > 0 && !selectedStat) setOpen(true);
          }}
          onBlur={handleBlur}
          placeholder="Search a stat (e.g. Strikeouts, OPS, ERA)..."
          style={{
            flex: 1,
            background: "transparent",
            border: "none",
            outline: "none",
            fontSize: "13px",
            color: "var(--t-primary)",
            minWidth: 0,
          }}
        />

        {/* Clear button */}
        {(query || selectedStat) && (
          <button
            onClick={handleClear}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--t-secondary)",
              padding: "2px 4px",
              borderRadius: "4px",
              lineHeight: 1,
              fontSize: "14px",
              flexShrink: 0,
            }}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && matches.length > 0 && (
        <div
          onMouseDown={handleMouseDown}
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 50,
            backgroundColor: "var(--t-card)",
            border: "1px solid var(--t-card-border)",
            borderRadius: "8px",
            overflow: "hidden",
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
          }}
        >
          {matches.map((stat, i) => (
            <div
              key={stat.key}
              onClick={() => handleSelect(stat)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "9px 14px",
                cursor: "pointer",
                borderBottom: i < matches.length - 1 ? "0.5px solid var(--t-divider)" : "none",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.backgroundColor = "var(--t-hover)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.backgroundColor = "transparent";
              }}
            >
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--t-win)",
                  backgroundColor: "var(--t-gold-bg)",
                  border: "1px solid var(--t-gold-border)",
                  borderRadius: "4px",
                  padding: "1px 5px",
                  flexShrink: 0,
                }}
              >
                {stat.category}
              </span>
              <span style={{ fontSize: "13px", color: "var(--t-primary)" }}>
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Stat Search Result ────────────────────────────────────────── */
function StatSearchResult({
  stat,
  season,
  onPlayerClick,
}: {
  stat: StatConfig;
  season: number;
  onPlayerClick?: (name: string) => void;
}) {
  const [leaders, setLeaders] = useState<PlayerStat[]>([]);
  const [laggards, setLaggards] = useState<PlayerStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFetchError(null);
    setLeaders([]);
    setLaggards([]);

    const laggardOrder: "asc" | "desc" = stat.leadersOrder === "desc" ? "asc" : "desc";

    Promise.all([
      fetchStatLeaderboard(season, stat, stat.leadersOrder, 10),
      fetchStatLeaderboard(season, stat, laggardOrder, 10),
    ])
      .then(([l, lag]) => {
        if (!cancelled) {
          setLeaders(l);
          setLaggards(lag);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchError("Failed to load stat data.");
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [stat.key, season]);

  return (
    <div style={CARD}>
      {/* Card header */}
      <div
        className="px-5 py-3 flex items-center gap-3"
        style={{ borderBottom: "0.5px solid var(--t-divider)" }}
      >
        <span
          style={{
            fontSize: "9px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "var(--t-win)",
            backgroundColor: "var(--t-gold-bg)",
            border: "1px solid var(--t-gold-border)",
            borderRadius: "4px",
            padding: "1px 6px",
          }}
        >
          {stat.category}
        </span>
        <span style={{ ...LABEL }}>{stat.label}</span>
        <span style={{ ...LABEL, marginLeft: "auto", letterSpacing: "0.04em" }}>
          {season} Season
        </span>
      </div>

      {/* Body */}
      {loading ? (
        <div className="flex items-center justify-center py-12" style={{ color: "var(--t-secondary)" }}>
          <div
            className="w-6 h-6 border-2 rounded-full animate-spin mr-3"
            style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
          />
          <span style={{ fontSize: "13px" }}>Loading {stat.label} leaders…</span>
        </div>
      ) : fetchError ? (
        <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--t-secondary)" }}>
          {fetchError}
        </div>
      ) : (
        <div className="grid grid-cols-2" style={{ borderTop: "none" }}>
          {/* Leaders side */}
          <div style={{ borderRight: "0.5px solid var(--t-divider)" }}>
            <div
              className="px-4 py-2"
              style={{ borderBottom: "0.5px solid var(--t-divider)" }}
            >
              <p style={{ ...LABEL, textAlign: "center" }}>Top 10 Leaders</p>
            </div>
            {leaders.map((p, i) => (
              <LeaderRow
                key={`l-${i}`}
                rank={i + 1}
                player={p}
                isLast={i === leaders.length - 1}
                onPlayerClick={onPlayerClick}
              />
            ))}
            {leaders.length === 0 && (
              <p className="px-4 py-6 text-center text-xs" style={{ color: "var(--t-secondary)" }}>
                No data yet
              </p>
            )}
          </div>

          {/* Laggards side */}
          <div>
            <div
              className="px-4 py-2"
              style={{ borderBottom: "0.5px solid var(--t-divider)" }}
            >
              <p style={{ ...LABEL, textAlign: "center" }}>Bottom 10 Laggards</p>
            </div>
            {laggards.map((p, i) => (
              <LeaderRow
                key={`lag-${i}`}
                rank={i + 1}
                player={p}
                isLast={i === laggards.length - 1}
                onPlayerClick={onPlayerClick}
              />
            ))}
            {laggards.length === 0 && (
              <p className="px-4 py-6 text-center text-xs" style={{ color: "var(--t-secondary)" }}>
                No data yet
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Single row inside the search result card ──────────────────── */
function LeaderRow({
  rank,
  player,
  isLast,
  onPlayerClick,
}: {
  rank: number;
  player: PlayerStat;
  isLast: boolean;
  onPlayerClick?: (name: string) => void;
}) {
  return (
    <div
      className="flex items-center justify-between px-4 py-2"
      style={!isLast ? { borderBottom: "0.5px solid var(--t-divider)" } : {}}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="tabular-nums shrink-0 text-right"
          style={{ fontSize: "10px", color: "var(--t-rank-muted)", width: "16px" }}
        >
          {rank}
        </span>
        <div className="min-w-0">
          <p
            className="font-medium leading-tight truncate"
            style={{
              fontSize: "11px",
              color: "var(--t-primary)",
              cursor: onPlayerClick ? "pointer" : "default",
              transition: "color 0.12s",
            }}
            onClick={() => onPlayerClick?.(player.playerName)}
            onMouseEnter={(e) => {
              if (onPlayerClick)
                e.currentTarget.style.color = getComputedStyle(document.documentElement).getPropertyValue("--t-win").trim();
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--t-primary)";
            }}
          >
            {player.playerName}
          </p>
          <p className="leading-tight mt-px" style={{ fontSize: "10px", color: "var(--t-secondary)" }}>
            {abbreviateTeam(player.teamName)}
          </p>
        </div>
      </div>
      <span
        className="font-bold tabular-nums shrink-0 ml-3"
        style={{ fontSize: "12px", color: "var(--t-primary)" }}
      >
        {player.value}
      </span>
    </div>
  );
}

/* ─── Hottest / Coldest team table ──────────────────────────────── */
function TeamTable({
  teams,
  label,
  recordColor,
  onTeamClick,
}: {
  teams: TeamL10[];
  label: string;
  recordColor: string;
  onTeamClick?: (teamName: string) => void;
}) {
  return (
    <div style={CARD}>
      <div className="px-4 py-2.5" style={{ borderBottom: "0.5px solid var(--t-divider)" }}>
        <h3 className="text-center" style={LABEL}>{label}</h3>
      </div>
      <div>
        {teams.map((team, i) => (
          <div
            key={team.teamId}
            className="flex items-center justify-between px-4 py-2.5"
            style={i < teams.length - 1 ? { borderBottom: "0.5px solid var(--t-divider)" } : {}}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs w-4 shrink-0" style={{ color: "var(--t-rank-muted)" }}>
                {i + 1}
              </span>
              <span
                className="text-sm font-medium truncate"
                style={{ color: "var(--t-primary)", transition: "color 0.12s", cursor: onTeamClick ? "pointer" : "default" }}
                onClick={() => onTeamClick?.(team.teamName)}
                onMouseEnter={(e) => { if (onTeamClick) e.currentTarget.style.color = getComputedStyle(document.documentElement).getPropertyValue("--t-win").trim(); }}
                onMouseLeave={(e) => { if (onTeamClick) e.currentTarget.style.color = "var(--t-primary)"; }}
              >
                {team.teamName}
              </span>
            </div>
            <span className="text-sm font-bold tabular-nums shrink-0 ml-2" style={{ color: recordColor }}>
              {team.wins}–{team.losses}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Compact stat card (existing 5-player leaders/laggards) ─────── */
function StatCard({
  title,
  players,
  onPlayerClick,
}: {
  title: string;
  players: PlayerStat[];
  onPlayerClick?: (playerName: string) => void;
}) {
  return (
    <div style={CARD} className="flex flex-col">
      <div className="px-2 py-2" style={{ borderBottom: "0.5px solid var(--t-divider)" }}>
        <h3 className="leading-tight text-center" style={LABEL}>{title}</h3>
      </div>
      <div className="flex-1">
        {players.map((player, i) => (
          <div
            key={`${player.playerName}-${i}`}
            className="px-2 py-1.5"
            style={i < players.length - 1 ? { borderBottom: "0.5px solid var(--t-divider)" } : {}}
          >
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 flex-1">
                <p
                  className="font-medium leading-tight truncate"
                  style={{
                    fontSize: "9.5px",
                    color: "var(--t-primary)",
                    transition: "color 0.12s",
                    cursor: onPlayerClick ? "pointer" : "default",
                  }}
                  onClick={() => onPlayerClick?.(player.playerName)}
                  onMouseEnter={(e) => { if (onPlayerClick) e.currentTarget.style.color = getComputedStyle(document.documentElement).getPropertyValue("--t-win").trim(); }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "var(--t-primary)"; }}
                >
                  {player.playerName}
                </p>
                <p className="leading-tight mt-px truncate" style={{ fontSize: "9px", color: "var(--t-secondary)" }}>
                  {abbreviateTeam(player.teamName)}
                </p>
              </div>
              <span
                className="font-bold tabular-nums shrink-0"
                style={{ fontSize: "9.5px", color: "var(--t-primary)" }}
              >
                {player.value}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Team name abbreviator ─────────────────────────────────────── */
const TEAM_ABBREVS: Record<string, string> = {
  "Arizona Diamondbacks": "ARI",
  "Atlanta Braves": "ATL",
  "Baltimore Orioles": "BAL",
  "Boston Red Sox": "BOS",
  "Chicago Cubs": "CHC",
  "Chicago White Sox": "CWS",
  "Cincinnati Reds": "CIN",
  "Cleveland Guardians": "CLE",
  "Colorado Rockies": "COL",
  "Detroit Tigers": "DET",
  "Houston Astros": "HOU",
  "Kansas City Royals": "KC",
  "Los Angeles Angels": "LAA",
  "Los Angeles Dodgers": "LAD",
  "Miami Marlins": "MIA",
  "Milwaukee Brewers": "MIL",
  "Minnesota Twins": "MIN",
  "New York Mets": "NYM",
  "New York Yankees": "NYY",
  "Oakland Athletics": "OAK",
  "Philadelphia Phillies": "PHI",
  "Pittsburgh Pirates": "PIT",
  "San Diego Padres": "SD",
  "San Francisco Giants": "SF",
  "Seattle Mariners": "SEA",
  "St. Louis Cardinals": "STL",
  "Tampa Bay Rays": "TB",
  "Texas Rangers": "TEX",
  "Toronto Blue Jays": "TOR",
  "Washington Nationals": "WSH",
  Athletics: "OAK",
};

function abbreviateTeam(name: string): string {
  return TEAM_ABBREVS[name] ?? name.split(" ").pop() ?? name;
}

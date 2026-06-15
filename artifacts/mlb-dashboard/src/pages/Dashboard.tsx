import { useState, useRef, useEffect } from "react";
import { useMLBGames } from "@/hooks/useMLBGames";
import { useTeamStats, type TeamStats } from "@/hooks/useTeamStats";
import { useTeamRankings, type TeamRankings } from "@/hooks/useTeamRankings";
import { MLB_TEAMS } from "@/lib/teams";
import { WinLossTrend } from "@/components/WinLossTrend";

const S = {
  card: {
    backgroundColor: "var(--t-card)",
    border: "1px solid var(--t-card-border)",
    borderRadius: "8px",
  } as React.CSSProperties,
  label: {
    color: "var(--t-label)",
    fontSize: "9px",
    letterSpacing: "0.09em",
    textTransform: "uppercase" as const,
    fontWeight: 600,
  } as React.CSSProperties,
  secondary: { color: "var(--t-secondary)" } as React.CSSProperties,
  primary: { color: "var(--t-primary)" } as React.CSSProperties,
  divider: { borderBottom: "0.5px solid var(--t-divider)" } as React.CSSProperties,
};

interface DashboardProps {
  initialTeam?: string | null;
  onTeamConsumed?: () => void;
}

export default function Dashboard({ initialTeam, onTeamConsumed }: DashboardProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { games, loading, error } = useMLBGames(selectedTeamId);
  const { stats, loading: statsLoading } = useTeamStats(selectedTeamId);
  const { rankings, loading: rankingsLoading } = useTeamRankings(selectedTeamId);

  const selectedTeam = MLB_TEAMS.find((t) => t.id === selectedTeamId);

  const suggestions =
    query.trim().length === 0
      ? MLB_TEAMS
      : MLB_TEAMS.filter((t) =>
          t.name.toLowerCase().includes(query.toLowerCase())
        );

  function pickTeam(id: number, name: string) {
    setSelectedTeamId(id);
    setQuery(name);
    setOpen(false);
  }

  function clearTeam() {
    setSelectedTeamId(null);
    setQuery("");
    setOpen(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  // Auto-select team when navigated from League Trends
  useEffect(() => {
    if (!initialTeam) return;
    const team = MLB_TEAMS.find(
      (t) => t.name.toLowerCase() === initialTeam.toLowerCase()
    );
    if (team) pickTeam(team.id, team.name);
    onTeamConsumed?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-3xl mx-auto">
      {/* Team search */}
      <div className="mb-8">
        <label className="block mb-2" style={S.label}>
          Select Team
        </label>
        <div className="relative">
          <div
            className="flex items-center px-4 py-3 transition-colors"
            style={S.card}
          >
            <svg
              className="w-4 h-4 shrink-0 mr-2"
              style={S.secondary}
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="M17 17l-3.5-3.5" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              className="flex-1 bg-transparent text-sm outline-none"
              style={S.primary}
              placeholder="Search for a team..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedTeamId(null);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
            />
            {query && (
              <button
                onClick={clearTeam}
                className="shrink-0 ml-2"
                style={S.secondary}
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>

          {open && suggestions.length > 0 && (
            <div
              className="absolute z-20 mt-1 w-full overflow-hidden max-h-64 overflow-y-auto shadow-md"
              style={{ ...S.card, borderRadius: "8px" }}
            >
              {suggestions.map((team) => (
                <button
                  key={team.id}
                  className="w-full flex items-center px-4 py-3 text-left text-sm font-medium"
                  style={
                    team.id === selectedTeamId
                      ? { backgroundColor: "var(--t-shimmer)", color: "var(--t-win)", ...S.divider }
                      : { color: "var(--t-primary)", ...S.divider }
                  }
                  onMouseDown={() => pickTeam(team.id, team.name)}
                >
                  {team.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stats Banner */}
      {selectedTeamId && (
        <StatsBanner stats={stats} loading={statsLoading} rankings={rankings} rankingsLoading={rankingsLoading} />
      )}

      {/* Empty state */}
      {!selectedTeamId && (
        <div className="text-center py-20" style={S.secondary}>
          <svg className="w-14 h-14 mx-auto mb-4 opacity-25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M5.5 8.5 Q8 11 12 12 Q16 13 18.5 15.5" />
            <path d="M18.5 8.5 Q16 11 12 12 Q8 13 5.5 15.5" />
          </svg>
          <p className="text-base font-medium" style={S.primary}>
            Pick a team to see their recent results
          </p>
        </div>
      )}

      {/* Loading */}
      {selectedTeamId && loading && (
        <div className="text-center py-20" style={S.secondary}>
          <div
            className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
            style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
          />
          <p className="text-sm">Loading games...</p>
        </div>
      )}

      {/* Error */}
      {selectedTeamId && error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* No games */}
      {selectedTeamId && !loading && !error && games.length === 0 && (
        <div className="text-center py-20 text-sm" style={S.secondary}>
          No recent games found for {selectedTeam?.name}.
        </div>
      )}

      {/* Games list */}
      {selectedTeamId && !loading && games.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold" style={S.primary}>
              Last {games.length} Games
            </h2>
            <span style={{ ...S.label }}>{selectedTeam?.name}</span>
          </div>
          <div className="space-y-2">
            {games.map((game) => (
              <GameCard key={game.gamePk} game={game} teamId={selectedTeamId!} />
            ))}
          </div>
          <RecordSummary games={games} teamId={selectedTeamId!} />
        </div>
      )}

      {/* Win/Loss Trend chart — full 2026 season, shown after games load */}
      {selectedTeamId && !loading && (
        <WinLossTrend teamId={selectedTeamId} teamName={selectedTeam?.name ?? ""} />
      )}
    </div>
  );
}

function StatsBanner({
  stats,
  loading,
  rankings,
  rankingsLoading,
}: {
  stats: TeamStats | null;
  loading: boolean;
  rankings: TeamRankings | null;
  rankingsLoading: boolean;
}) {
  const shimmer = {
    backgroundColor: "var(--t-shimmer)",
    borderRadius: "4px",
    height: "24px",
    width: "52px",
  } as React.CSSProperties;

  const rankShimmer = {
    backgroundColor: "var(--t-shimmer)",
    borderRadius: "3px",
    height: "12px",
    width: "28px",
    marginTop: "4px",
  } as React.CSSProperties;

  const items: { label: string; rankKey: keyof TeamRankings; value: () => React.ReactNode }[] = [
    {
      label: "RECORD",
      rankKey: "record",
      value: () =>
        stats?.wins != null && stats?.losses != null
          ? `${stats.wins}-${stats.losses}`
          : "—",
    },
    {
      label: "TEAM AVG",
      rankKey: "avg",
      value: () => (stats?.avg != null ? stats.avg : "—"),
    },
    {
      label: "TEAM HR",
      rankKey: "hr",
      value: () => (stats?.homeRuns != null ? stats.homeRuns.toLocaleString() : "—"),
    },
    {
      label: "TEAM ERA",
      rankKey: "era",
      value: () => (stats?.era != null ? stats.era : "—"),
    },
    {
      label: "TEAM K'S",
      rankKey: "ks",
      value: () =>
        stats?.strikeOuts != null ? stats.strikeOuts.toLocaleString() : "—",
    },
    {
      label: "RUN DIFF",
      rankKey: "runDiff",
      value: () => {
        if (stats?.runDifferential == null) return "—";
        const rd = stats.runDifferential;
        const color =
          rd > 0
            ? "var(--t-win)"
            : rd < 0
            ? "var(--t-loss)"
            : "var(--t-secondary)";
        const label = rd > 0 ? `+${rd}` : `${rd}`;
        return <span style={{ color }}>{label}</span>;
      },
    },
  ];

  return (
    <div className="mb-6">
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: "repeat(6, 1fr)" }}
      >
        {items.map(({ label, rankKey, value }) => (
          <div
            key={label}
            className="flex flex-col items-center justify-center px-2 py-3 text-center"
            style={{
              backgroundColor: "var(--t-card)",
              border: "1px solid var(--t-card-border)",
              borderRadius: "8px",
            }}
          >
            <span
              style={{
                color: "var(--t-label)",
                fontSize: "9px",
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                fontWeight: 600,
                marginBottom: "6px",
                whiteSpace: "nowrap",
              }}
            >
              {label}
            </span>
            {loading ? (
              <div style={shimmer} />
            ) : (
              <span
                className="text-base font-bold tabular-nums"
                style={{ color: "var(--t-primary)" }}
              >
                {value()}
              </span>
            )}
            {/* League rank */}
            {rankingsLoading ? (
              <div style={rankShimmer} />
            ) : rankings?.[rankKey] ? (
              <span
                style={{
                  fontSize: "10px",
                  color: "rgba(200,169,110,0.6)",
                  marginTop: "3px",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {rankings[rankKey]}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

interface Game {
  gamePk: number;
  gameDate: string;
  teams: {
    away: { team: { id: number; name: string }; score?: number };
    home: { team: { id: number; name: string }; score?: number };
  };
  status: { abstractGameState: string };
}

function GameCard({ game, teamId }: { game: Game; teamId: number }) {
  const isHome = game.teams.home.team.id === teamId;
  const teamSide = isHome ? game.teams.home : game.teams.away;
  const opponentSide = isHome ? game.teams.away : game.teams.home;

  const teamScore = teamSide.score ?? 0;
  const opponentScore = opponentSide.score ?? 0;
  const isWin = teamScore > opponentScore;
  const isFinal = game.status.abstractGameState === "Final";

  const date = new Date(game.gameDate);
  const dateStr = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      className="flex items-center justify-between px-5 py-4"
      style={{
        backgroundColor: "var(--t-card)",
        border: "1px solid var(--t-card-border)",
        borderRadius: "8px",
      }}
    >
      <div className="flex items-center gap-4">
        <span
          className="inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold shrink-0"
          style={
            isFinal
              ? isWin
                ? { backgroundColor: "var(--t-gold-bg)", color: "var(--t-win)" }
                : { backgroundColor: "var(--t-shimmer)", color: "var(--t-loss)" }
              : { backgroundColor: "var(--t-shimmer)", color: "var(--t-secondary)" }
          }
        >
          {isFinal ? (isWin ? "W" : "L") : "—"}
        </span>
        <div>
          <p className="text-sm font-medium leading-tight" style={{ color: "var(--t-primary)" }}>
            {isHome ? "vs" : "@"} {opponentSide.team.name}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--t-secondary)" }}>
            {dateStr}
          </p>
        </div>
      </div>

      <div className="text-right">
        {isFinal ? (
          <>
            <p
              className="text-lg font-bold tabular-nums leading-tight"
              style={{ color: isWin ? "var(--t-win)" : "var(--t-loss)" }}
            >
              {teamScore}–{opponentScore}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--t-secondary)" }}>
              Final
            </p>
          </>
        ) : (
          <p className="text-sm" style={{ color: "var(--t-secondary)" }}>
            {game.status.abstractGameState}
          </p>
        )}
      </div>
    </div>
  );
}

function RecordSummary({ games, teamId }: { games: Game[]; teamId: number }) {
  const finalGames = games.filter((g) => g.status.abstractGameState === "Final");
  const wins = finalGames.filter((g) => {
    const isHome = g.teams.home.team.id === teamId;
    const teamScore = isHome ? g.teams.home.score ?? 0 : g.teams.away.score ?? 0;
    const oppScore = isHome ? g.teams.away.score ?? 0 : g.teams.home.score ?? 0;
    return teamScore > oppScore;
  }).length;
  const losses = finalGames.length - wins;

  if (finalGames.length === 0) return null;

  return (
    <div
      className="mt-4 flex items-center gap-3 px-5 py-3"
      style={{
        backgroundColor: "var(--t-card)",
        border: "1px solid var(--t-card-border)",
        borderRadius: "8px",
      }}
    >
      <span style={{ color: "var(--t-secondary)", fontSize: "9px", letterSpacing: "0.09em", textTransform: "uppercase", fontWeight: 600 }}>
        Record
      </span>
      <span className="text-sm font-semibold">
        <span style={{ color: "var(--t-win)" }}>{wins}W</span>
        <span style={{ color: "var(--t-secondary)" }}> – </span>
        <span style={{ color: "var(--t-loss)" }}>{losses}L</span>
      </span>
      <span className="text-xs ml-auto" style={{ color: "var(--t-secondary)" }}>
        last {finalGames.length} games
      </span>
    </div>
  );
}

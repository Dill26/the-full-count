import { useState, useRef } from "react";
import { useMLBGames } from "@/hooks/useMLBGames";
import { MLB_TEAMS } from "@/lib/teams";

export default function Dashboard() {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { games, loading, error } = useMLBGames(selectedTeamId);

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

  return (
    <div className="max-w-3xl mx-auto">
      {/* Team search */}
      <div className="mb-8">
        <label
          className="block text-xs font-medium mb-2 uppercase tracking-wider"
          style={{ color: "var(--gold-muted)" }}
        >
          Select Team
        </label>
        <div className="relative">
          <div
            className="flex items-center rounded-lg px-4 py-3 transition-colors"
            style={{
              backgroundColor: "hsl(var(--card))",
              border: "1px solid var(--gold-border)",
            }}
          >
            <svg
              className="w-4 h-4 shrink-0 mr-2"
              style={{ color: "var(--gold-muted)" }}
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
              style={{ color: "hsl(var(--foreground))" }}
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
                className="shrink-0 ml-2 transition-colors"
                style={{ color: "var(--gold-muted)" }}
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>

          {open && suggestions.length > 0 && (
            <div
              className="absolute z-20 mt-1 w-full rounded-lg shadow-lg overflow-hidden max-h-64 overflow-y-auto"
              style={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid var(--gold-border)",
              }}
            >
              {suggestions.map((team) => (
                <button
                  key={team.id}
                  className="w-full flex items-center px-4 py-3 text-left text-sm font-medium transition-colors"
                  style={
                    team.id === selectedTeamId
                      ? { backgroundColor: "hsl(var(--accent))", color: "var(--gold)" }
                      : { color: "hsl(var(--foreground))" }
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

      {/* Empty state */}
      {!selectedTeamId && (
        <div className="text-center py-20" style={{ color: "var(--gold-muted)" }}>
          <svg
            className="w-14 h-14 mx-auto mb-4 opacity-30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M5.5 8.5 Q8 11 12 12 Q16 13 18.5 15.5" />
            <path d="M18.5 8.5 Q16 11 12 12 Q8 13 5.5 15.5" />
          </svg>
          <p className="text-base font-medium" style={{ color: "hsl(var(--foreground))" }}>
            Pick a team to see their recent results
          </p>
        </div>
      )}

      {/* Loading */}
      {selectedTeamId && loading && (
        <div className="text-center py-20" style={{ color: "var(--gold-muted)" }}>
          <div
            className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
            style={{ borderColor: "var(--gold-border)", borderTopColor: "var(--gold)" }}
          />
          <p className="text-sm">Loading games...</p>
        </div>
      )}

      {/* Error */}
      {selectedTeamId && error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* No games */}
      {selectedTeamId && !loading && !error && games.length === 0 && (
        <div className="text-center py-20 text-sm" style={{ color: "var(--gold-muted)" }}>
          No recent games found for {selectedTeam?.name}.
        </div>
      )}

      {/* Games list */}
      {selectedTeamId && !loading && games.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Last {games.length} Games</h2>
            <span
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: "var(--gold-muted)" }}
            >
              {selectedTeam?.name}
            </span>
          </div>
          <div className="space-y-3">
            {games.map((game) => (
              <GameCard key={game.gamePk} game={game} teamId={selectedTeamId!} />
            ))}
          </div>
          <RecordSummary games={games} teamId={selectedTeamId!} />
        </div>
      )}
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

  const cardStyle = isFinal
    ? isWin
      ? {
          backgroundColor: "rgba(200,169,110,0.07)",
          border: "1px solid rgba(200,169,110,0.3)",
        }
      : {
          backgroundColor: "rgba(200,169,110,0.03)",
          border: "1px solid rgba(200,169,110,0.12)",
        }
    : {
        backgroundColor: "hsl(var(--card))",
        border: "1px solid var(--gold-border)",
      };

  const badgeStyle = isFinal
    ? isWin
      ? { backgroundColor: "rgba(200,169,110,0.15)", color: "var(--gold)" }
      : { backgroundColor: "rgba(200,169,110,0.06)", color: "rgba(200,169,110,0.4)" }
    : { backgroundColor: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };

  const scoreColor = isWin ? "var(--gold)" : "rgba(200,169,110,0.4)";

  return (
    <div
      className="flex items-center justify-between rounded-lg px-5 py-4 transition-colors"
      style={cardStyle}
    >
      <div className="flex items-center gap-4">
        <span
          className="inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold shrink-0"
          style={badgeStyle}
        >
          {isFinal ? (isWin ? "W" : "L") : "—"}
        </span>
        <div>
          <p className="text-sm font-medium leading-tight">
            {isHome ? "vs" : "@"} {opponentSide.team.name}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--gold-muted)" }}>
            {dateStr}
          </p>
        </div>
      </div>

      <div className="text-right">
        {isFinal ? (
          <>
            <p
              className="text-lg font-bold tabular-nums leading-tight"
              style={{ color: scoreColor }}
            >
              {teamScore}–{opponentScore}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "var(--gold-muted)" }}>
              Final
            </p>
          </>
        ) : (
          <p className="text-sm" style={{ color: "var(--gold-muted)" }}>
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
      className="mt-5 flex items-center gap-3 rounded-lg px-5 py-3"
      style={{
        border: "1px solid var(--gold-border)",
        backgroundColor: "hsl(var(--card))",
      }}
    >
      <span
        className="text-xs uppercase tracking-wider font-medium"
        style={{ color: "var(--gold-muted)" }}
      >
        Record
      </span>
      <span className="text-sm font-semibold">
        <span style={{ color: "var(--gold)" }}>{wins}W</span>
        <span style={{ color: "var(--gold-muted)" }}> – </span>
        <span style={{ color: "rgba(200,169,110,0.4)" }}>{losses}L</span>
      </span>
      <span className="text-xs ml-auto" style={{ color: "var(--gold-muted)" }}>
        last {finalGames.length} games
      </span>
    </div>
  );
}

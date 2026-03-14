import { useState } from "react";
import { useMLBGames } from "@/hooks/useMLBGames";
import { MLB_TEAMS } from "@/lib/teams";

export default function Dashboard() {
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const { games, loading, error } = useMLBGames(selectedTeamId);

  const selectedTeam = MLB_TEAMS.find((t) => t.id === selectedTeamId);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-5 flex items-center gap-3">
          <div className="flex items-center gap-2">
            <svg
              className="w-7 h-7 text-primary"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M5.5 8.5 Q8 11 12 12 Q16 13 18.5 15.5" />
              <path d="M18.5 8.5 Q16 11 12 12 Q8 13 5.5 15.5" />
            </svg>
            <h1 className="text-lg font-semibold tracking-tight">MLB Dashboard</h1>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-8">
          <label className="block text-sm font-medium text-muted-foreground mb-2 uppercase tracking-wider text-xs">
            Select Team
          </label>
          <div className="relative">
            <select
              className="w-full appearance-none bg-card border border-border rounded-lg px-4 py-3 pr-10 text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors cursor-pointer"
              value={selectedTeamId ?? ""}
              onChange={(e) =>
                setSelectedTeamId(e.target.value ? Number(e.target.value) : null)
              }
            >
              <option value="" disabled>
                Choose a team...
              </option>
              {MLB_TEAMS.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground">
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>
        </div>

        {!selectedTeamId && (
          <div className="text-center py-20 text-muted-foreground">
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
            <p className="text-base font-medium">Pick a team to see their recent results</p>
          </div>
        )}

        {selectedTeamId && loading && (
          <div className="text-center py-20 text-muted-foreground">
            <div className="inline-block w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-4" />
            <p className="text-sm">Loading games...</p>
          </div>
        )}

        {selectedTeamId && error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {selectedTeamId && !loading && !error && games.length === 0 && (
          <div className="text-center py-20 text-muted-foreground text-sm">
            No recent games found for {selectedTeam?.name}.
          </div>
        )}

        {selectedTeamId && !loading && games.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">
                Last {games.length} Games
              </h2>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                {selectedTeam?.name}
              </span>
            </div>
            <div className="space-y-3">
              {games.map((game) => (
                <GameCard key={game.gamePk} game={game} teamId={selectedTeamId} />
              ))}
            </div>
            <RecordSummary games={games} teamId={selectedTeamId} />
          </div>
        )}
      </main>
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
      className={`flex items-center justify-between rounded-lg border px-5 py-4 transition-colors ${
        isFinal
          ? isWin
            ? "bg-green-950/40 border-green-800/40"
            : "bg-red-950/40 border-red-800/40"
          : "bg-card border-card-border"
      }`}
    >
      <div className="flex items-center gap-4">
        <span
          className={`inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold shrink-0 ${
            isFinal
              ? isWin
                ? "bg-green-700/30 text-green-400"
                : "bg-red-700/30 text-red-400"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {isFinal ? (isWin ? "W" : "L") : "—"}
        </span>
        <div>
          <p className="text-sm font-medium leading-tight">
            {isHome ? "vs" : "@"} {opponentSide.team.name}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{dateStr}</p>
        </div>
      </div>

      <div className="text-right">
        {isFinal ? (
          <>
            <p
              className={`text-lg font-bold tabular-nums leading-tight ${
                isWin ? "text-green-400" : "text-red-400"
              }`}
            >
              {teamScore}–{opponentScore}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">Final</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{game.status.abstractGameState}</p>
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
    <div className="mt-5 flex items-center gap-3 rounded-lg border border-border bg-card/50 px-5 py-3">
      <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
        Record
      </span>
      <span className="text-sm font-semibold">
        <span className="text-green-400">{wins}W</span>
        {" – "}
        <span className="text-red-400">{losses}L</span>
      </span>
      <span className="text-xs text-muted-foreground ml-auto">last {finalGames.length} games</span>
    </div>
  );
}

import { useLeagueTrends, TeamL10, PlayerStat } from "@/hooks/useLeagueTrends";

export default function LeagueTrends() {
  const { data, loading, error } = useLeagueTrends();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-muted-foreground">
        <div className="inline-block w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-sm">Loading league trends...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-destructive">
        {error ?? "Failed to load league trends."}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-2 gap-6">
      {/* HOT SIDE */}
      <div className="flex flex-col gap-4">
        <h2 className="text-base font-bold tracking-tight text-orange-400 uppercase text-center">Who's Hot</h2>

        <TeamTable teams={data.hottestTeams} hot={true} />

        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1 text-center">
          League Leaders
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Leaders" players={data.hrLeaders} valueLabel="HR" hot={true} />
          <StatCard title="AVG Leaders" players={data.avgLeaders} valueLabel="AVG" hot={true} />
          <StatCard title="ERA Leaders" players={data.eraLeaders} valueLabel="ERA" hot={true} />
        </div>
      </div>

      {/* COLD SIDE */}
      <div className="flex flex-col gap-4">
        <h2 className="text-base font-bold tracking-tight text-blue-400 uppercase text-center">Who's Cold</h2>

        <TeamTable teams={data.coldestTeams} hot={false} />

        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1 text-center">
          League Losers
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Laggards" players={data.hrLaggards} valueLabel="HR" hot={false} />
          <StatCard title="AVG Laggards" players={data.avgLaggards} valueLabel="AVG" hot={false} />
          <StatCard title="ERA Laggards" players={data.eraLaggards} valueLabel="ERA" hot={false} />
        </div>
      </div>
    </div>
  );
}

function TeamTable({ teams, hot }: { teams: TeamL10[]; hot: boolean }) {
  const accentColor = hot ? "text-orange-400" : "text-blue-400";
  const borderColor = hot ? "border-orange-900/40" : "border-blue-900/40";
  const bgColor = hot ? "bg-orange-950/20" : "bg-blue-950/20";
  const label = hot ? "Hottest Teams" : "Coldest Teams";

  return (
    <div className={`rounded-lg border ${borderColor} ${bgColor} overflow-hidden`}>
      <div className="px-4 py-2.5 border-b border-border/50">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{label}</h3>
      </div>
      <div className="divide-y divide-border/30">
        {teams.map((team, i) => (
          <div key={team.teamId} className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}</span>
              <span className="text-sm font-medium truncate">{team.teamName}</span>
            </div>
            <span className={`text-sm font-bold tabular-nums shrink-0 ml-2 ${accentColor}`}>
              {team.wins}–{team.losses}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({
  title,
  players,
  valueLabel,
  hot,
}: {
  title: string;
  players: PlayerStat[];
  valueLabel: string;
  hot: boolean;
}) {
  const accentColor = hot ? "text-orange-400" : "text-blue-400";
  const borderColor = hot ? "border-orange-900/40" : "border-blue-900/40";
  const bgColor = hot ? "bg-orange-950/20" : "bg-blue-950/20";

  return (
    <div className={`rounded-lg border ${borderColor} ${bgColor} overflow-hidden flex flex-col`}>
      <div className="px-3 py-2 border-b border-border/50">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground leading-tight text-center">{title}</h3>
      </div>
      <div className="divide-y divide-border/30 flex-1">
        {players.map((player, i) => (
          <div key={`${player.playerName}-${i}`} className="px-3 py-2">
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate leading-tight">{player.playerName}</p>
                <p className="text-xs text-muted-foreground truncate leading-tight mt-0.5">{abbreviateTeam(player.teamName)}</p>
              </div>
              <span className={`text-xs font-bold tabular-nums shrink-0 ${accentColor}`}>
                {valueLabel === "AVG" ? player.value : player.value}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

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

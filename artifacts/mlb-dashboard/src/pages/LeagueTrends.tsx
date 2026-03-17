import { useLeagueTrends, TeamL10, PlayerStat } from "@/hooks/useLeagueTrends";

export default function LeagueTrends() {
  const { data, loading, error } = useLeagueTrends();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32" style={{ color: "var(--gold-muted)" }}>
        <div
          className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
          style={{ borderColor: "var(--gold-border)", borderTopColor: "var(--gold)" }}
        />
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
        <h2
          className="text-base font-bold tracking-tight uppercase text-center"
          style={{ color: "var(--gold)" }}
        >
          Who's Hot
        </h2>
        <TeamTable teams={data.hottestTeams} hot={true} />
        <p
          className="text-xs font-semibold uppercase text-center"
          style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px", paddingTop: "4px" }}
        >
          League Leaders
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Leaders" players={data.hrLeaders} valueLabel="HR" />
          <StatCard title="AVG Leaders" players={data.avgLeaders} valueLabel="AVG" />
          <StatCard title="ERA Leaders" players={data.eraLeaders} valueLabel="ERA" />
        </div>
      </div>

      {/* COLD SIDE */}
      <div className="flex flex-col gap-4">
        <h2
          className="text-base font-bold tracking-tight uppercase text-center"
          style={{ color: "var(--gold)" }}
        >
          Who's Cold
        </h2>
        <TeamTable teams={data.coldestTeams} hot={false} />
        <p
          className="text-xs font-semibold uppercase text-center"
          style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px", paddingTop: "4px" }}
        >
          League Losers
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Laggards" players={data.hrLaggards} valueLabel="HR" />
          <StatCard title="AVG Laggards" players={data.avgLaggards} valueLabel="AVG" />
          <StatCard title="ERA Laggards" players={data.eraLaggards} valueLabel="ERA" />
        </div>
      </div>
    </div>
  );
}

function TeamTable({ teams, hot }: { teams: TeamL10[]; hot: boolean }) {
  const label = hot ? "Hottest Teams" : "Coldest Teams";
  const recordColor = hot ? "var(--gold)" : "rgba(200,169,110,0.4)";

  return (
    <div
      className="rounded-lg overflow-hidden"
      style={{
        border: "1px solid var(--gold-border)",
        backgroundColor: "hsl(var(--card))",
      }}
    >
      <div
        className="px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--gold-divider)" }}
      >
        <h3
          className="text-xs font-semibold uppercase text-center"
          style={{ color: "var(--gold-muted)", letterSpacing: "0.1em", fontSize: "9px" }}
        >
          {label}
        </h3>
      </div>
      <div>
        {teams.map((team, i) => (
          <div
            key={team.teamId}
            className="flex items-center justify-between px-4 py-2.5"
            style={i < teams.length - 1 ? { borderBottom: "0.5px solid var(--gold-divider)" } : {}}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs w-4 shrink-0" style={{ color: "var(--gold-muted)" }}>
                {i + 1}
              </span>
              <span className="text-sm font-medium truncate">{team.teamName}</span>
            </div>
            <span
              className="text-sm font-bold tabular-nums shrink-0 ml-2"
              style={{ color: recordColor }}
            >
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
}: {
  title: string;
  players: PlayerStat[];
  valueLabel: string;
}) {
  return (
    <div
      className="rounded-lg overflow-hidden flex flex-col"
      style={{
        border: "1px solid var(--gold-border)",
        backgroundColor: "hsl(var(--card))",
      }}
    >
      <div
        className="px-3 py-2"
        style={{ borderBottom: "1px solid var(--gold-divider)" }}
      >
        <h3
          className="font-semibold uppercase leading-tight text-center"
          style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px" }}
        >
          {title}
        </h3>
      </div>
      <div className="flex-1">
        {players.map((player, i) => (
          <div
            key={`${player.playerName}-${i}`}
            className="px-3 py-2"
            style={i < players.length - 1 ? { borderBottom: "0.5px solid var(--gold-divider)" } : {}}
          >
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 flex-1">
                <p
                  className="font-medium leading-tight"
                  style={{ fontSize: "10px", color: "hsl(var(--foreground))" }}
                >
                  {player.playerName}
                </p>
                <p
                  className="leading-tight mt-0.5"
                  style={{ fontSize: "10px", color: "var(--gold-muted)" }}
                >
                  {abbreviateTeam(player.teamName)}
                </p>
              </div>
              <span
                className="font-bold tabular-nums shrink-0"
                style={{ fontSize: "10px", color: "var(--gold)" }}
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

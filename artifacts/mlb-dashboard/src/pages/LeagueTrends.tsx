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
          className="text-xs font-semibold uppercase tracking-wider pt-1 text-center"
          style={{ color: "var(--gold-muted)" }}
        >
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
        <h2
          className="text-base font-bold tracking-tight uppercase text-center"
          style={{ color: "var(--loss-blue)" }}
        >
          Who's Cold
        </h2>
        <TeamTable teams={data.coldestTeams} hot={false} />
        <p
          className="text-xs font-semibold uppercase tracking-wider pt-1 text-center"
          style={{ color: "var(--gold-muted)" }}
        >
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
  const accentColor = hot ? "var(--gold)" : "var(--loss-blue)";
  const borderColor = hot ? "rgba(200,169,110,0.25)" : "rgba(122,154,181,0.2)";
  const bgColor = hot ? "rgba(200,169,110,0.04)" : "rgba(122,154,181,0.04)";
  const label = hot ? "Hottest Teams" : "Coldest Teams";

  return (
    <div
      className="rounded-lg overflow-hidden"
      style={{ border: `1px solid ${borderColor}`, backgroundColor: bgColor }}
    >
      <div
        className="px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--gold-divider)" }}
      >
        <h3
          className="text-xs font-semibold uppercase tracking-wider text-center"
          style={{ color: "var(--gold-muted)", letterSpacing: "0.1em" }}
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
              style={{ color: accentColor }}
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
  hot,
}: {
  title: string;
  players: PlayerStat[];
  valueLabel: string;
  hot: boolean;
}) {
  const accentColor = hot ? "var(--gold)" : "var(--loss-blue)";
  const borderColor = hot ? "rgba(200,169,110,0.25)" : "rgba(122,154,181,0.2)";
  const bgColor = hot ? "rgba(200,169,110,0.04)" : "rgba(122,154,181,0.04)";

  return (
    <div
      className="rounded-lg overflow-hidden flex flex-col"
      style={{ border: `1px solid ${borderColor}`, backgroundColor: bgColor }}
    >
      <div
        className="px-3 py-2"
        style={{ borderBottom: "1px solid var(--gold-divider)" }}
      >
        <h3
          className="text-xs font-semibold uppercase tracking-wider leading-tight text-center"
          style={{ color: "var(--gold-muted)", letterSpacing: "0.1em", fontSize: "9px" }}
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
                <p className="text-xs font-medium truncate leading-tight">{player.playerName}</p>
                <p
                  className="text-xs truncate leading-tight mt-0.5"
                  style={{ color: "var(--gold-muted)" }}
                >
                  {abbreviateTeam(player.teamName)}
                </p>
              </div>
              <span
                className="text-xs font-bold tabular-nums shrink-0"
                style={{ color: accentColor }}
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

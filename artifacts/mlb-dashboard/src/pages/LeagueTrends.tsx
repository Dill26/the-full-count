import { useLeagueTrends, TeamL10, PlayerStat } from "@/hooks/useLeagueTrends";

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

interface LeagueTrendsProps {
  onTeamClick?: (teamName: string) => void;
  onPlayerClick?: (playerName: string) => void;
}

export default function LeagueTrends({ onTeamClick, onPlayerClick }: LeagueTrendsProps) {
  const { data, loading, error } = useLeagueTrends();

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
    <div className="max-w-5xl mx-auto grid grid-cols-2 gap-6">
      {/* HOT SIDE */}
      <div className="flex flex-col gap-4">
        <h2 className="text-base font-bold tracking-tight uppercase text-center" style={{ color: "var(--t-win)" }}>
          Who's Hot
        </h2>
        <TeamTable teams={data.hottestTeams} label="Hottest Teams" recordColor="var(--t-win)" onTeamClick={onTeamClick} />
        <p className="text-center" style={{ ...LABEL, paddingTop: "4px" }}>
          League Leaders
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Leaders" players={data.hrLeaders} onPlayerClick={onPlayerClick} />
          <StatCard title="AVG Leaders" players={data.avgLeaders} onPlayerClick={onPlayerClick} />
          <StatCard title="ERA Leaders" players={data.eraLeaders} onPlayerClick={onPlayerClick} />
        </div>
      </div>

      {/* COLD SIDE */}
      <div className="flex flex-col gap-4">
        <h2 className="text-base font-bold tracking-tight uppercase text-center" style={{ color: "var(--t-win)" }}>
          Who's Cold
        </h2>
        <TeamTable teams={data.coldestTeams} label="Coldest Teams" recordColor="var(--t-loss)" onTeamClick={onTeamClick} />
        <p className="text-center" style={{ ...LABEL, paddingTop: "4px" }}>
          League Losers
        </p>
        <div className="grid grid-cols-3 gap-2">
          <StatCard title="HR Laggards" players={data.hrLaggards} onPlayerClick={onPlayerClick} />
          <StatCard title="AVG Laggards" players={data.avgLaggards} onPlayerClick={onPlayerClick} />
          <StatCard title="ERA Laggards" players={data.eraLaggards} onPlayerClick={onPlayerClick} />
        </div>
      </div>
    </div>
  );
}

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

function StatCard({
  title,
  players,
  onPlayerClick,
}: {
  title: string;
  players: PlayerStat[];
  valueLabel?: string;
  onPlayerClick?: (playerName: string) => void;
}) {
  return (
    <div style={CARD} className="flex flex-col">
      <div className="px-3 py-2" style={{ borderBottom: "0.5px solid var(--t-divider)" }}>
        <h3 className="leading-tight text-center" style={LABEL}>{title}</h3>
      </div>
      <div className="flex-1">
        {players.map((player, i) => (
          <div
            key={`${player.playerName}-${i}`}
            className="px-3 py-2"
            style={i < players.length - 1 ? { borderBottom: "0.5px solid var(--t-divider)" } : {}}
          >
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 flex-1">
                <p
                  className="font-medium leading-tight"
                  style={{
                    fontSize: "10px",
                    color: "var(--t-primary)",
                    transition: "color 0.12s",
                    cursor: onPlayerClick ? "pointer" : "default",
                  }}
                  onClick={() => onPlayerClick?.(player.playerName)}
                  onMouseEnter={(e) => { if (onPlayerClick) e.currentTarget.style.color = getComputedStyle(document.documentElement).getPropertyValue("--t-win").trim(); }}
                  onMouseLeave={(e) => { if (onPlayerClick) e.currentTarget.style.color = "var(--t-primary)"; }}
                >
                  {player.playerName}
                </p>
                <p className="leading-tight mt-0.5" style={{ fontSize: "10px", color: "var(--t-secondary)" }}>
                  {abbreviateTeam(player.teamName)}
                </p>
              </div>
              <span
                className="font-bold tabular-nums shrink-0"
                style={{ fontSize: "10px", color: "var(--t-primary)" }}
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

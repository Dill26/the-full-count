import { useState, useEffect } from "react";
import { useTheme } from "@/context/ThemeContext";
import { MLB_TEAMS } from "@/lib/teams";

// ── Division IDs verified from live API ─────────────────────────────────────
// AL West = 200, NL West = 203 (not the "obvious" 203/206)
const DIV_ID_TO_LABEL: Record<number, string> = {
  201: "AL East",
  202: "AL Central",
  200: "AL West",
  204: "NL East",
  205: "NL Central",
  203: "NL West",
};

const DIVISION_ORDER = [201, 202, 200, 204, 205, 203] as const;

// ── Types ────────────────────────────────────────────────────────────────────
interface TeamRow {
  teamId:   number;
  teamName: string;
  wins:     number;
  losses:   number;
  gb:       string;
  rank:     number;
}

interface Division {
  divisionId: number;
  teams:      TeamRow[];
}

// ── Fetch + parse ─────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseStandings(json: any): Division[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const records: any[] = json.records ?? [];
  const map = new Map<number, TeamRow[]>();

  for (const rec of records) {
    const divId: number = rec.division?.id;
    if (!divId || !(divId in DIV_ID_TO_LABEL)) continue;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const teams: TeamRow[] = (rec.teamRecords ?? []).map((tr: any) => ({
      teamId:   tr.team?.id ?? 0,
      // standings API returns short names ("Yankees") — resolve full name by ID
      teamName: MLB_TEAMS.find((t) => t.id === tr.team?.id)?.name ?? tr.team?.name ?? "",
      wins:     tr.wins ?? 0,
      losses:   tr.losses ?? 0,
      gb:       tr.divisionRank === "1" || tr.gamesBack === "-" || tr.gamesBack === "0"
                  ? "—"
                  : (tr.gamesBack ?? "—"),
      rank:     parseInt(tr.divisionRank ?? "9", 10),
    }));

    teams.sort((a, b) => a.rank - b.rank);
    map.set(divId, teams);
  }

  return DIVISION_ORDER.map((id) => ({ divisionId: id, teams: map.get(id) ?? [] }));
}

// ── Component ─────────────────────────────────────────────────────────────────
interface Props {
  onTeamClick?: (teamName: string) => void;
}

// teamId → abbreviation lookup
const TEAM_ABBR: Record<number, string> = Object.fromEntries(
  MLB_TEAMS.map((t) => [t.id, t.abbreviation])
);

export default function DivisionStandings({ onTeamClick }: Props) {
  const { isDark } = useTheme();
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading]     = useState(true);
  const [isMobile, setIsMobile]   = useState(() => window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    fetch(
      "https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=2026&standingsTypes=regularSeason"
    )
      .then((r) => r.json())
      .then((json) => { setDivisions(parseStandings(json)); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const gold     = isDark ? "#c8a96e" : "#8a6a2e";
  const rowEven  = isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)";
  const mutedTxt = isDark ? "rgba(255,255,255,0.4)" : "rgba(28,20,16,0.42)";

  const LABEL: React.CSSProperties = {
    fontSize: "9px", letterSpacing: "0.09em",
    textTransform: "uppercase", fontWeight: 600,
    color: gold,
  };

  if (loading) {
    return (
      <div className="divisions-scroll-wrapper">
        <div className="divisions-grid">
          {DIVISION_ORDER.map((id) => (
            <div key={id} style={{
              backgroundColor: "var(--t-card)",
              border: "1px solid var(--t-card-border)",
              borderRadius: "8px",
              height: "148px",
            }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="divisions-scroll-wrapper">
    <div className="divisions-grid">
      {divisions.map(({ divisionId, teams }) => (
        <div
          key={divisionId}
          style={{
            backgroundColor: "var(--t-card)",
            border: "1px solid var(--t-card-border)",
            borderRadius: "8px",
            overflow: "hidden",
          }}
        >
          {/* Division header */}
          <div style={{
            padding: "7px 10px 6px",
            borderBottom: `1px solid ${isDark ? "rgba(200,169,110,0.12)" : "rgba(139,106,46,0.14)"}`,
          }}>
            <p style={{ ...LABEL, margin: 0 }}>{DIV_ID_TO_LABEL[divisionId]}</p>
          </div>

          {/* Team rows */}
          {teams.map((team, i) => {
            const isLeader = i === 0;
            return (
              <div
                key={team.teamId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "5px 10px 5px 0",
                  paddingLeft: isLeader ? "7px" : "10px",
                  backgroundColor: i % 2 === 1 ? rowEven : "transparent",
                  borderLeft: isLeader ? `3px solid ${gold}` : "3px solid transparent",
                  gap: "4px",
                }}
              >
                <span
                  style={{
                    flex: 1,
                    fontSize: "11px",
                    fontWeight: isLeader ? 600 : 400,
                    color: "var(--t-primary)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    cursor: onTeamClick ? "pointer" : "default",
                    transition: "color 0.12s",
                    lineHeight: 1.3,
                  }}
                  onClick={() => onTeamClick?.(team.teamName)}
                  onMouseEnter={(e) => {
                    if (onTeamClick) e.currentTarget.style.color = gold;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = "var(--t-primary)";
                  }}
                >
                  {isMobile ? (TEAM_ABBR[team.teamId] ?? team.teamName) : team.teamName}
                </span>

                <span style={{
                  fontSize: "10px",
                  color: isLeader ? "var(--t-primary)" : mutedTxt,
                  fontWeight: isLeader ? 600 : 400,
                  flexShrink: 0,
                } as React.CSSProperties}>
                  {team.wins}–{team.losses}
                </span>

                <span style={{
                  fontSize: "10px",
                  color: mutedTxt,
                  flexShrink: 0,
                  minWidth: "22px",
                  textAlign: "right",
                }}>
                  {team.gb}
                </span>
              </div>
            );
          })}

          {teams.length === 0 && (
            <p style={{ fontSize: "11px", color: mutedTxt, padding: "12px 10px" }}>
              No data
            </p>
          )}
        </div>
      ))}
    </div>
    </div>
  );
}

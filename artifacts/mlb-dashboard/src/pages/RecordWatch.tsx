import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { CareerCategory, CareerLeader } from "@/hooks/useRecordWatch";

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

export default function RecordWatch() {
  const { categories, loading, error } = useRecordWatch();

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24" style={{ color: "var(--t-secondary)" }}>
        <div
          className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
          style={{ borderColor: "rgba(138,106,46,0.2)", borderTopColor: "var(--t-win)" }}
        />
        <p className="text-sm">Loading career records...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="rounded-lg border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
      {categories.map((cat) => (
        <CategoryCard key={cat.id} cat={cat} />
      ))}
    </div>
  );
}

function CategoryCard({ cat }: { cat: CareerCategory }) {
  return (
    <div style={CARD}>
      {/* Card header */}
      <div className="px-4 py-2.5" style={{ borderBottom: "0.5px solid var(--t-divider)" }}>
        <p className="text-center" style={LABEL}>{cat.label}</p>
        <p className="text-center mt-0.5" style={{ color: "var(--t-secondary)", fontSize: "11px" }}>
          All-time record:{" "}
          <span className="font-semibold" style={{ color: "var(--t-primary)" }}>
            {cat.record.toLocaleString()}
          </span>{" "}
          — {cat.recordHolder}
        </p>
      </div>

      {/* Leader rows */}
      <div>
        {cat.leaders.map((leader, i) => (
          <LeaderRow
            key={leader.playerId}
            leader={leader}
            isLast={i === cat.leaders.length - 1}
          />
        ))}
      </div>
    </div>
  );
}

function LeaderRow({ leader, isLast }: { leader: CareerLeader; isLast: boolean }) {
  const pctDisplay = Math.round(leader.pct * 100);

  return (
    <div
      className="px-4 py-2.5"
      style={!isLast ? { borderBottom: "0.5px solid var(--t-divider)" } : {}}
    >
      <div className="flex items-center gap-3">
        {/* Rank */}
        <span
          className="text-sm font-black w-8 shrink-0 tabular-nums"
          style={{ color: leader.isActive ? "var(--t-rank-active)" : "var(--t-rank-retired)" }}
        >
          #{leader.isEstimatedRank && leader.allTimeRank > 100 ? "100+" : leader.allTimeRank}
        </span>

        {/* Name + team */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-semibold leading-tight truncate" style={{ color: "var(--t-primary)" }}>
              {leader.playerName}
            </span>
            {!leader.isActive && (
              <span
                className="inline-flex items-center px-1 py-px rounded uppercase tracking-wide shrink-0"
                style={{
                  fontSize: "9px",
                  fontWeight: 700,
                  backgroundColor: "rgba(28,20,16,0.06)",
                  color: "var(--t-secondary)",
                  border: "1px solid rgba(28,20,16,0.12)",
                }}
              >
                Retired
              </span>
            )}
          </div>
          {leader.teamName && (
            <p className="leading-tight truncate mt-0.5" style={{ color: "var(--t-secondary)", fontSize: "11px" }}>
              {leader.teamName}
            </p>
          )}
        </div>

        {/* Value + gap */}
        <div className="text-right shrink-0 ml-1">
          <p
            className="text-sm font-black tabular-nums leading-tight"
            style={{ color: leader.isActive ? "var(--t-win)" : "var(--t-primary)" }}
          >
            {leader.careerValue.toLocaleString()}
          </p>
          <p className="leading-tight whitespace-nowrap" style={{ color: "var(--t-secondary)", fontSize: "10px" }}>
            {leader.isActive
              ? leader.gap > 0
                ? `${leader.gap.toLocaleString()} away`
                : "Record!"
              : "Final"}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-2 flex items-center gap-2">
        <div
          className="flex-1 h-1 rounded-full overflow-hidden"
          style={{ backgroundColor: "var(--t-bar-track)" }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${pctDisplay}%`,
              backgroundColor: leader.isActive ? "var(--t-bar-active)" : "var(--t-bar-retired)",
            }}
          />
        </div>
        <span
          className="tabular-nums w-7 text-right shrink-0"
          style={{ color: "var(--t-secondary)", fontSize: "10px" }}
        >
          {pctDisplay}%
        </span>
      </div>
    </div>
  );
}

import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { CareerCategory, CareerLeader } from "@/hooks/useRecordWatch";

export default function RecordWatch() {
  const { categories, loading, error } = useRecordWatch();

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24" style={{ color: "var(--gold-muted)" }}>
        <div
          className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
          style={{ borderColor: "var(--gold-border)", borderTopColor: "var(--gold)" }}
        />
        <p className="text-sm">Loading career records...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-destructive">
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
    <div
      className="rounded-lg overflow-hidden"
      style={{
        backgroundColor: "hsl(var(--card))",
        border: "1px solid var(--gold-border)",
      }}
    >
      {/* Card header */}
      <div
        className="px-4 py-2.5"
        style={{ borderBottom: "1px solid var(--gold-divider)" }}
      >
        <p
          className="font-bold uppercase text-center"
          style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px" }}
        >
          {cat.label}
        </p>
        <p className="text-center mt-0.5" style={{ color: "var(--gold-muted)", fontSize: "11px" }}>
          All-time record:{" "}
          <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            {cat.record.toLocaleString()}
          </span>{" "}
          — {cat.recordHolder}
        </p>
      </div>

      {/* Rows */}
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

function LeaderRow({
  leader,
  isLast,
}: {
  leader: CareerLeader;
  isLast: boolean;
}) {
  const barColor = leader.isActive ? "var(--gold)" : "var(--gold-bar-retired)";
  const pctDisplay = Math.round(leader.pct * 100);

  return (
    <div
      className="px-4 py-2.5"
      style={!isLast ? { borderBottom: "0.5px solid var(--gold-divider)" } : {}}
    >
      <div className="flex items-center gap-3">
        {/* True all-time rank */}
        <span
          className="text-sm font-black w-8 shrink-0 tabular-nums"
          style={{ color: leader.isActive ? "var(--gold)" : "rgba(200,169,110,0.3)" }}
        >
          #{leader.allTimeRank}
        </span>

        {/* Name + team */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-semibold leading-tight truncate">
              {leader.playerName}
            </span>
            {!leader.isActive && (
              <span
                className="inline-flex items-center px-1 py-px rounded uppercase tracking-wide shrink-0"
                style={{
                  fontSize: "9px",
                  fontWeight: 700,
                  backgroundColor: "rgba(200,169,110,0.08)",
                  color: "rgba(200,169,110,0.4)",
                  border: "1px solid rgba(200,169,110,0.15)",
                }}
              >
                Retired
              </span>
            )}
          </div>
          {leader.teamName && (
            <p className="leading-tight truncate mt-0.5" style={{ color: "var(--gold-muted)", fontSize: "11px" }}>
              {leader.teamName}
            </p>
          )}
        </div>

        {/* Value + label */}
        <div className="text-right shrink-0 ml-1">
          <p
            className="text-sm font-black tabular-nums leading-tight"
            style={{ color: leader.isActive ? "var(--gold)" : "var(--gold-muted)" }}
          >
            {leader.careerValue.toLocaleString()}
          </p>
          <p
            className="leading-tight whitespace-nowrap"
            style={{ color: "var(--gold-muted)", fontSize: "10px" }}
          >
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
          style={{ backgroundColor: "var(--gold-track)" }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${pctDisplay}%`,
              backgroundColor: barColor,
            }}
          />
        </div>
        <span
          className="tabular-nums w-7 text-right shrink-0"
          style={{ color: "rgba(200,169,110,0.4)", fontSize: "10px" }}
        >
          {pctDisplay}%
        </span>
      </div>
    </div>
  );
}

import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { CareerCategory, CareerLeader } from "@/hooks/useRecordWatch";

export default function RecordWatch() {
  const { categories, loading, error } = useRecordWatch();

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24 text-muted-foreground">
        <div className="inline-block w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-4" />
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
    <div className="rounded-xl border border-card-border bg-card overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border/60 bg-card/80">
        <p className="text-xs font-bold uppercase tracking-wider text-center">{cat.label}</p>
        <p className="text-center text-[11px] text-muted-foreground mt-0.5">
          All-time record:{" "}
          <span className="font-semibold text-foreground/80">
            {cat.record.toLocaleString()}
          </span>{" "}
          — {cat.recordHolder}
        </p>
      </div>
      <div className="divide-y divide-border/30">
        {cat.leaders.map((leader) => (
          <LeaderRow key={leader.playerId} leader={leader} />
        ))}
      </div>
    </div>
  );
}

function LeaderRow({ leader }: { leader: CareerLeader }) {
  const barColor = !leader.isActive
    ? "bg-muted-foreground/25"
    : leader.pct >= 0.9
    ? "bg-green-500"
    : "bg-orange-500";

  const pctDisplay = Math.round(leader.pct * 100);
  const rankLabel = `#${leader.allTimeRank}`;

  return (
    <div className="px-4 py-2.5">
      <div className="flex items-center gap-3">
        {/* True all-time rank */}
        <span
          className={`text-sm font-black w-8 shrink-0 tabular-nums ${
            leader.isActive ? "text-primary" : "text-muted-foreground/50"
          }`}
        >
          {rankLabel}
        </span>

        {/* Name + team */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-semibold leading-tight truncate">
              {leader.playerName}
            </span>
            {!leader.isActive && (
              <span className="inline-flex items-center px-1 py-px rounded text-[9px] font-bold bg-muted/60 text-muted-foreground uppercase tracking-wide shrink-0">
                Retired
              </span>
            )}
          </div>
          {leader.teamName && (
            <p className="text-[11px] text-muted-foreground leading-tight truncate">
              {leader.teamName}
            </p>
          )}
        </div>

        {/* Value + label */}
        <div className="text-right shrink-0 ml-1">
          <p
            className={`text-sm font-black tabular-nums leading-tight ${
              leader.isActive ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {leader.careerValue.toLocaleString()}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight whitespace-nowrap">
            {leader.isActive
              ? leader.gap > 0
                ? `${leader.gap.toLocaleString()} away`
                : "Record!"
              : `Final`}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-2 flex items-center gap-2">
        <div className="flex-1 h-1 rounded-full bg-muted/40 overflow-hidden">
          <div
            className={`h-full rounded-full ${barColor}`}
            style={{ width: `${Math.round(leader.pct * 100)}%` }}
          />
        </div>
        <span className="text-[10px] text-muted-foreground/60 tabular-nums w-7 text-right shrink-0">
          {pctDisplay}%
        </span>
      </div>
    </div>
  );
}

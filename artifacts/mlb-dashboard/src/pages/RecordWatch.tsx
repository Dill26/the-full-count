import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { CareerChaser, CareerCategory } from "@/hooks/useRecordWatch";

export default function RecordWatch() {
  const { careerCategories, loading, error } = useRecordWatch();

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
    <div className="max-w-5xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {careerCategories.map((cat) => (
          <CareerCard key={cat.label} cat={cat} />
        ))}
      </div>
    </div>
  );
}

function CareerCard({ cat }: { cat: CareerCategory }) {
  return (
    <div className="rounded-xl border border-card-border bg-card overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-3 border-b border-border/60 bg-card/80">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">
          {cat.label}
        </p>
        <p className="text-center text-xs text-muted-foreground/60 mt-0.5">
          All-time record: <span className="font-semibold text-muted-foreground">{cat.record.toLocaleString()}</span> — {cat.recordHolder}
        </p>
      </div>

      {/* Chasers */}
      <div className="divide-y divide-border/40 flex-1">
        {cat.chasers.map((chaser) => (
          <ChaserRow key={chaser.playerName} chaser={chaser} />
        ))}
      </div>
    </div>
  );
}

function ChaserRow({ chaser }: { chaser: CareerChaser }) {
  const pctDisplay = Math.round(chaser.pct * 100);

  const barColor = !chaser.isActive
    ? "bg-muted-foreground/30"
    : chaser.pct >= 0.9
    ? "bg-green-500"
    : "bg-orange-500";

  return (
    <div className="px-5 py-3.5">
      {/* Name + value row */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold leading-tight">{chaser.playerName}</span>
              {!chaser.isActive && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted/60 text-muted-foreground uppercase tracking-wide">
                  Retired
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{chaser.playerTeam}</p>
          </div>
        </div>
        <div className="text-right shrink-0 ml-3">
          <p className={`text-lg font-black tabular-nums leading-tight ${chaser.isActive ? "text-primary" : "text-muted-foreground"}`}>
            {chaser.careerValue.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full bg-muted/40 overflow-hidden mb-1.5">
        <div
          className={`h-full rounded-full ${barColor}`}
          style={{ width: `${Math.round(chaser.pct * 100)}%` }}
        />
      </div>

      {/* Footer labels */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{pctDisplay}% of record</span>
        {chaser.isActive ? (
          <span className="text-xs font-semibold text-foreground">
            {chaser.gap > 0 ? `${chaser.gap.toLocaleString()} away` : "Record broken!"}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground italic">
            Retired — Final: {chaser.careerValue.toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}

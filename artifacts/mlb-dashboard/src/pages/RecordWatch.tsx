import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { SeasonLeader, CareerChaser, CareerCategory } from "@/hooks/useRecordWatch";

export default function RecordWatch() {
  const { seasonLeaders, careerCategories, loading, error } = useRecordWatch();

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24 text-muted-foreground">
        <div className="inline-block w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-4" />
        <p className="text-sm">Loading record data...</p>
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
    <div className="max-w-5xl mx-auto space-y-14">
      {/* Section 1: Single Season Records */}
      <section>
        <SectionHeader title="Single Season Records" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {seasonLeaders.map((rec) => (
            <SeasonCard key={rec.category} rec={rec} />
          ))}
        </div>
      </section>

      {/* Section 2: All Time Career Records */}
      <section>
        <SectionHeader title="All Time Career Records" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {careerCategories.map((cat) => (
            <CareerCategoryCard key={cat.label} cat={cat} />
          ))}
        </div>
      </section>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <h2 className="text-base font-bold tracking-tight">{title}</h2>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  const color =
    pct >= 0.9
      ? "bg-green-500"
      : pct >= 0.75
      ? "bg-yellow-400"
      : "bg-orange-500";

  return (
    <div className="h-2 w-full rounded-full bg-muted/50 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all ${color}`}
        style={{ width: `${Math.round(pct * 100)}%` }}
      />
    </div>
  );
}

function SeasonCard({ rec }: { rec: SeasonLeader }) {
  const pctDisplay = Math.round(rec.pct * 100);

  return (
    <div className="rounded-xl border border-card-border bg-card overflow-hidden">
      {/* Record banner */}
      <div className="px-5 pt-4 pb-3 border-b border-border/60">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 text-center">
          {rec.label}
        </p>
        <div className="flex items-baseline justify-center gap-2">
          <span className="text-3xl font-black tabular-nums text-foreground">{rec.record}</span>
        </div>
        <p className="text-xs text-center text-muted-foreground mt-0.5">
          {rec.recordHolder} &middot; {rec.recordYear}
        </p>
      </div>

      {/* Current leader */}
      <div className="px-5 py-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold leading-tight">{rec.leaderName}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{rec.leaderTeam}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black tabular-nums text-primary">{rec.leaderValue}</p>
            <p className="text-xs text-muted-foreground">this season</p>
          </div>
        </div>

        <ProgressBar pct={rec.pct} />

        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-muted-foreground">{pctDisplay}% of record</span>
          <span className="text-xs font-semibold text-foreground">
            {rec.gap > 0 ? `${rec.gap} away` : "Record broken!"}
          </span>
        </div>
      </div>
    </div>
  );
}

function CareerCategoryCard({ cat }: { cat: CareerCategory }) {
  return (
    <div className="rounded-xl border border-card-border bg-card overflow-hidden">
      <div className="px-5 py-3 border-b border-border/60">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">
          {cat.label}
        </p>
      </div>
      <div className="divide-y divide-border/40">
        {cat.chasers.map((chaser) => (
          <ChaserRow key={chaser.playerName} chaser={chaser} />
        ))}
      </div>
    </div>
  );
}

function ChaserRow({ chaser }: { chaser: CareerChaser }) {
  const pctDisplay = Math.round(chaser.pct * 100);

  return (
    <div className="px-5 py-4">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-sm font-semibold leading-tight">{chaser.playerName}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{chaser.playerTeam}</p>
        </div>
        <div className="text-right shrink-0 ml-4">
          <p className="text-lg font-black tabular-nums text-primary leading-tight">
            {chaser.careerValue.toLocaleString()}
          </p>
          <p className="text-xs text-muted-foreground">
            / {chaser.record.toLocaleString()} ({chaser.recordHolder})
          </p>
        </div>
      </div>
      <ProgressBar pct={chaser.pct} />
      <div className="flex items-center justify-between mt-2">
        <span className="text-xs text-muted-foreground">{pctDisplay}% of record</span>
        <span className="text-xs font-semibold text-foreground">
          {chaser.gap > 0 ? `${chaser.gap.toLocaleString()} away` : "Record broken!"}
        </span>
      </div>
    </div>
  );
}

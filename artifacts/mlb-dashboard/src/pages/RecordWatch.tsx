import { useState, useRef } from "react";
import { useRecordWatch } from "@/hooks/useRecordWatch";
import type { CareerCategory, CareerLeader } from "@/hooks/useRecordWatch";

const CARD: React.CSSProperties = {
  backgroundColor: "var(--t-card)",
  border: "1px solid var(--t-card-border)",
  borderRadius: "8px",
  overflow: "hidden",
};

const LABEL_STYLE: React.CSSProperties = {
  color: "var(--t-label)",
  fontSize: "8.5px",
  letterSpacing: "0.09em",
  textTransform: "uppercase",
  fontWeight: 700,
};

const COL_HEADER_STYLE: React.CSSProperties = {
  color: "var(--t-primary)",
  fontSize: "14px",
  fontWeight: 800,
  letterSpacing: "0.02em",
  textTransform: "uppercase",
  marginBottom: "12px",
};

const COL_HEADERS = [
  { label: "Batting", indices: [0, 1, 2] },
  { label: "Pitching", indices: [3, 4, 5] },
  { label: "Other", indices: [6, 7, 8] },
];

export default function RecordWatch() {
  const { categories, loading, error } = useRecordWatch();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto text-center py-24" style={{ color: "var(--t-secondary)" }}>
        <div
          className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
          style={{ borderColor: "var(--t-gold-border)", borderTopColor: "var(--t-win)" }}
        />
        <p className="text-sm">Loading career records...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="rounded-lg border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? categories.filter((c) => c.label.toLowerCase().includes(trimmed))
    : categories;

  const isExpanded = trimmed.length > 0 && filtered.length === 1;

  return (
    <div className="max-w-6xl mx-auto">
      {/* Search bar */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "28px" }}>
        <div
          style={{
            width: "100%",
            maxWidth: "400px",
            position: "relative",
            display: "flex",
            alignItems: "center",
            backgroundColor: "var(--t-card)",
            border: "1px solid var(--t-card-border)",
            borderRadius: "8px",
            padding: "0 12px",
          }}
        >
          {/* Search icon */}
          <svg
            width="15"
            height="15"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: "var(--t-secondary)", flexShrink: 0, marginRight: "8px" }}
          >
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M17 17l-3.5-3.5" />
          </svg>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a record category (e.g. Home Runs, Strikeouts...)"
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              fontSize: "13px",
              color: "var(--t-primary)",
              padding: "10px 0",
            }}
          />

          {/* Clear button */}
          {query && (
            <button
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "2px",
                display: "flex",
                alignItems: "center",
                color: "var(--t-secondary)",
                flexShrink: 0,
                marginLeft: "4px",
              }}
              aria-label="Clear search"
            >
              <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="5" y1="5" x2="15" y2="15" />
                <line x1="15" y1="5" x2="5" y2="15" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* No results */}
      {filtered.length === 0 && (
        <p className="text-center py-16" style={{ color: "var(--t-secondary)", fontSize: "14px" }}>
          No record category matches "{query}"
        </p>
      )}

      {/* Expanded single-card view */}
      {isExpanded && (
        <div className="record-watch-expanded" style={{ maxWidth: "680px", margin: "0 auto" }}>
          <CategoryCard cat={filtered[0]} expanded />
        </div>
      )}

      {/* Normal grid view */}
      {!isExpanded && filtered.length > 0 && (
        <>
          {/* ── Desktop: col headers + column-flow grid (hidden on mobile) ── */}
          {!trimmed && (
            <div className="record-watch-desktop-only">
              <div className="record-watch-col-headers">
                {COL_HEADERS.map((col) => (
                  <p key={col.label} className="text-center" style={COL_HEADER_STYLE}>
                    {col.label}
                  </p>
                ))}
              </div>
              <div
                className="record-watch-grid"
                style={{
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gridTemplateRows: "repeat(3, auto)",
                  gridAutoFlow: "column",
                }}
              >
                {filtered.map((cat) => (
                  <CategoryCard key={cat.id} cat={cat} />
                ))}
              </div>
            </div>
          )}

          {/* ── Mobile: grouped sections with header per group (hidden on desktop) ── */}
          {!trimmed && (
            <div className="record-watch-mobile-groups">
              {COL_HEADERS.map((group) => (
                <div key={group.label}>
                  <p className="text-center" style={{ ...COL_HEADER_STYLE, marginBottom: "10px" }}>
                    {group.label}
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {group.indices.map((i) =>
                      filtered[i] ? <CategoryCard key={filtered[i].id} cat={filtered[i]} /> : null
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Filtered multi-match grid (both desktop and mobile) ── */}
          {trimmed && (
            <div
              className="record-watch-grid"
              style={{
                gridTemplateColumns: `repeat(${Math.min(filtered.length, 3)}, 1fr)`,
              }}
            >
              {filtered.map((cat) => (
                <CategoryCard key={cat.id} cat={cat} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CategoryCard({ cat, expanded = false }: { cat: CareerCategory; expanded?: boolean }) {
  return (
    <div style={CARD}>
      {/* Card header */}
      <div
        className="px-3 py-2"
        style={{ borderBottom: "0.5px solid var(--t-divider)", padding: expanded ? "12px 16px" : undefined }}
      >
        <p className="text-center" style={expanded ? { ...LABEL_STYLE, fontSize: "11px" } : LABEL_STYLE}>
          {cat.label}
        </p>
        <p
          className="text-center mt-0.5 leading-tight"
          style={{ color: "var(--t-secondary)", fontSize: expanded ? "12px" : "10px" }}
        >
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
            expanded={expanded}
          />
        ))}
        {cat.leaders.length === 0 && (
          <p
            className="px-3 py-3 text-center"
            style={{ color: "var(--t-secondary)", fontSize: "11px" }}
          >
            No data available
          </p>
        )}
      </div>
    </div>
  );
}

function LeaderRow({ leader, isLast, expanded = false }: { leader: CareerLeader; isLast: boolean; expanded?: boolean }) {
  const pctDisplay = Math.round(leader.pct * 100);
  const rankLabel =
    leader.isEstimatedRank && leader.allTimeRank > 100
      ? "#100+"
      : `#${leader.allTimeRank}`;

  const gapLabel = leader.isActive
    ? leader.gap > 0
      ? `${leader.gap.toLocaleString()} away`
      : "Record!"
    : `Final: ${leader.careerValue.toLocaleString()}`;

  return (
    <div
      className="px-3 py-2"
      style={{
        ...(!isLast ? { borderBottom: "0.5px solid var(--t-divider)" } : {}),
        ...(expanded ? { padding: "10px 16px" } : {}),
      }}
    >
      <div className="flex items-center gap-2">
        {/* Rank */}
        <span
          className="font-black shrink-0 tabular-nums"
          style={{
            fontSize: expanded ? "13px" : "11px",
            width: expanded ? "40px" : "34px",
            color: leader.isActive ? "var(--t-rank-active)" : "var(--t-rank-retired)",
          }}
        >
          {rankLabel}
        </span>

        {/* Name + badges */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap">
            <span
              className="font-semibold leading-tight truncate"
              style={{ fontSize: expanded ? "13px" : "11px", color: "var(--t-primary)" }}
            >
              {leader.playerName}
            </span>
            {!leader.isActive && (
              <span
                className="inline-flex items-center px-1 rounded uppercase tracking-wide shrink-0"
                style={{
                  fontSize: "8px",
                  fontWeight: 700,
                  lineHeight: "14px",
                  backgroundColor: "var(--t-shimmer)",
                  color: "var(--t-secondary)",
                  border: "1px solid var(--t-card-border)",
                }}
              >
                Retired
              </span>
            )}
          </div>
          {leader.teamName && (
            <p
              className="leading-tight truncate"
              style={{ color: "var(--t-secondary)", fontSize: expanded ? "11px" : "9.5px" }}
            >
              {leader.teamName}
            </p>
          )}
        </div>

        {/* Value + gap label */}
        <div className="text-right shrink-0">
          <p
            className="font-black tabular-nums leading-tight"
            style={{
              fontSize: expanded ? "14px" : "12px",
              color: leader.isActive ? "var(--t-win)" : "var(--t-primary)",
            }}
          >
            {leader.careerValue.toLocaleString()}
          </p>
          <p
            className="leading-tight whitespace-nowrap"
            style={{ color: "var(--t-secondary)", fontSize: expanded ? "10px" : "9px" }}
          >
            {gapLabel}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-1.5 flex items-center gap-1.5">
        <div
          className="flex-1 rounded-full overflow-hidden"
          style={{ height: expanded ? "4px" : "3px", backgroundColor: "var(--t-bar-track)" }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${pctDisplay}%`,
              backgroundColor: leader.isActive
                ? "var(--t-bar-active)"
                : "var(--t-bar-retired)",
            }}
          />
        </div>
        <span
          className="tabular-nums shrink-0 text-right"
          style={{ color: "var(--t-secondary)", fontSize: expanded ? "10px" : "9px", width: "26px" }}
        >
          {pctDisplay}%
        </span>
      </div>
    </div>
  );
}

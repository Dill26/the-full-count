import { useRef, useState } from "react";
import { usePlayerSearch } from "@/hooks/usePlayerSearch";

export default function MyPlayer() {
  const {
    query,
    setQuery,
    suggestions,
    selectedPlayer,
    loadingStats,
    statsError,
    selectPlayer,
    clearPlayer,
    playersLoaded,
  } = usePlayerSearch();

  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isPitcher = selectedPlayer?.pitchingStats && !selectedPlayer?.hittingStats;
  const isTwoWay = selectedPlayer?.hittingStats && selectedPlayer?.pitchingStats;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Search */}
      <div className="mb-8">
        <label
          className="block text-xs font-medium mb-2 uppercase tracking-wider"
          style={{ color: "var(--gold-muted)" }}
        >
          Search Player
        </label>
        <div className="relative">
          <div
            className="flex items-center rounded-lg px-4 py-3 transition-colors"
            style={{
              backgroundColor: "hsl(var(--card))",
              border: "1px solid var(--gold-border)",
            }}
          >
            <svg
              className="w-4 h-4 shrink-0 mr-2"
              style={{ color: "var(--gold-muted)" }}
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="M17 17l-3.5-3.5" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              className="flex-1 bg-transparent text-sm outline-none"
              style={{ color: "hsl(var(--foreground))" }}
              placeholder={playersLoaded ? "Type a player's name..." : "Loading players..."}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                if (!e.target.value) clearPlayer();
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              disabled={!playersLoaded}
            />
            {query && (
              <button
                onClick={() => { clearPlayer(); inputRef.current?.focus(); }}
                className="shrink-0 ml-2 transition-colors"
                style={{ color: "var(--gold-muted)" }}
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>

          {/* Dropdown */}
          {open && suggestions.length > 0 && (
            <div
              className="absolute z-20 mt-1 w-full rounded-lg shadow-lg overflow-hidden"
              style={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid var(--gold-border)",
              }}
            >
              {suggestions.map((player) => (
                <button
                  key={player.id}
                  className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors"
                  style={{ borderBottom: "0.5px solid var(--gold-divider)" }}
                  onMouseDown={() => {
                    selectPlayer(player);
                    setOpen(false);
                  }}
                >
                  <span className="text-sm font-medium">{player.fullName}</span>
                  <span className="text-xs ml-4 shrink-0" style={{ color: "var(--gold-muted)" }}>
                    {player.teamName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Loading */}
      {loadingStats && (
        <div className="text-center py-16" style={{ color: "var(--gold-muted)" }}>
          <div
            className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-4"
            style={{ borderColor: "var(--gold-border)", borderTopColor: "var(--gold)" }}
          />
          <p className="text-sm">Loading stats...</p>
        </div>
      )}

      {/* Error */}
      {statsError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-5 py-4 text-sm text-destructive">
          {statsError}
        </div>
      )}

      {/* Empty state */}
      {!loadingStats && !statsError && !selectedPlayer && (
        <div className="text-center py-20" style={{ color: "var(--gold-muted)" }}>
          <svg
            className="w-14 h-14 mx-auto mb-4 opacity-30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
          <p className="text-base font-medium" style={{ color: "hsl(var(--foreground))" }}>
            Search for any MLB player
          </p>
          <p className="text-sm mt-1 opacity-60">Hitters and pitchers from the 2025 season</p>
        </div>
      )}

      {/* Player stat card */}
      {!loadingStats && selectedPlayer && (
        <div
          className="rounded-xl overflow-hidden"
          style={{
            backgroundColor: "hsl(var(--card))",
            border: "1px solid var(--gold-border)",
          }}
        >
          {/* Header */}
          <div
            className="px-6 py-5"
            style={{ borderBottom: "1px solid var(--gold-divider)" }}
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">{selectedPlayer.fullName}</h2>
                <p className="text-sm mt-0.5" style={{ color: "var(--gold-muted)" }}>
                  {selectedPlayer.teamName}
                  {selectedPlayer.position && (
                    <span
                      className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                      style={{
                        backgroundColor: "rgba(200,169,110,0.12)",
                        color: "var(--gold)",
                        border: "1px solid rgba(200,169,110,0.25)",
                      }}
                    >
                      {selectedPlayer.position}
                    </span>
                  )}
                  {isTwoWay && (
                    <span
                      className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                      style={{
                        backgroundColor: "rgba(200,169,110,0.15)",
                        color: "var(--gold)",
                        border: "1px solid rgba(200,169,110,0.3)",
                      }}
                    >
                      Two-Way
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Hitting stats */}
          {selectedPlayer.hittingStats && (
            <div className="px-6 py-5">
              {isTwoWay && (
                <p
                  className="text-xs font-semibold uppercase tracking-wider mb-4"
                  style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px" }}
                >
                  Hitting
                </p>
              )}
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                <StatBox label="AVG" value={selectedPlayer.hittingStats.avg} />
                <StatBox label="HR" value={selectedPlayer.hittingStats.homeRuns} />
                <StatBox label="RBI" value={selectedPlayer.hittingStats.rbi} />
                <StatBox label="OBP" value={selectedPlayer.hittingStats.obp} />
                <StatBox label="SLG" value={selectedPlayer.hittingStats.slg} />
                <StatBox label="OPS" value={selectedPlayer.hittingStats.ops} highlight />
              </div>
              <p className="text-xs mt-3" style={{ color: "var(--gold-muted)" }}>
                {selectedPlayer.hittingStats.gamesPlayed} games played · 2025 season
              </p>
            </div>
          )}

          {/* Divider for two-way */}
          {isTwoWay && (
            <div
              className="mx-6"
              style={{ borderTop: "0.5px solid var(--gold-divider)" }}
            />
          )}

          {/* Pitching stats */}
          {selectedPlayer.pitchingStats && (
            <div className="px-6 py-5">
              {isTwoWay && (
                <p
                  className="text-xs font-semibold uppercase tracking-wider mb-4"
                  style={{ color: "var(--gold)", letterSpacing: "0.1em", fontSize: "9px" }}
                >
                  Pitching
                </p>
              )}
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                <StatBox label="ERA" value={selectedPlayer.pitchingStats.era} highlight={!isTwoWay} />
                <StatBox label="W-L" value={`${selectedPlayer.pitchingStats.wins}-${selectedPlayer.pitchingStats.losses}`} />
                <StatBox label="WHIP" value={selectedPlayer.pitchingStats.whip} />
                <StatBox label="K" value={selectedPlayer.pitchingStats.strikeOuts} />
                <StatBox label="IP" value={selectedPlayer.pitchingStats.inningsPitched} />
                <StatBox label="GS" value={selectedPlayer.pitchingStats.gamesStarted} />
              </div>
              <p className="text-xs mt-3" style={{ color: "var(--gold-muted)" }}>
                {selectedPlayer.pitchingStats.gamesStarted} starts · 2025 season
              </p>
            </div>
          )}

          {/* No stats */}
          {!selectedPlayer.hittingStats && !selectedPlayer.pitchingStats && (
            <div className="px-6 py-8 text-center text-sm" style={{ color: "var(--gold-muted)" }}>
              No 2025 season stats available for this player.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div
      className="flex flex-col items-center text-center rounded-lg px-3 py-3"
      style={{ backgroundColor: "rgba(200,169,110,0.06)" }}
    >
      <span
        className="text-xs uppercase tracking-wider font-medium mb-1"
        style={{ color: "var(--gold-muted)", letterSpacing: "0.1em", fontSize: "9px" }}
      >
        {label}
      </span>
      <span
        className="text-lg font-bold tabular-nums"
        style={{ color: highlight ? "var(--gold)" : "hsl(var(--foreground))" }}
      >
        {value}
      </span>
    </div>
  );
}

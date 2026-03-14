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

  const isPitcher =
    selectedPlayer?.pitchingStats &&
    !selectedPlayer?.hittingStats;

  const isTwoWay =
    selectedPlayer?.hittingStats && selectedPlayer?.pitchingStats;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Search */}
      <div className="mb-8">
        <label className="block text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">
          Search Player
        </label>
        <div className="relative">
          <div className="flex items-center bg-card border border-border rounded-lg px-4 py-3 focus-within:ring-2 focus-within:ring-primary/50 focus-within:border-primary transition-colors">
            <svg className="w-4 h-4 text-muted-foreground shrink-0 mr-2" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="M17 17l-3.5-3.5" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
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
                className="shrink-0 ml-2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>

          {/* Suggestions dropdown */}
          {open && suggestions.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-border bg-card shadow-lg overflow-hidden">
              {suggestions.map((player) => (
                <button
                  key={player.id}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-accent transition-colors"
                  onMouseDown={() => {
                    selectPlayer(player);
                    setOpen(false);
                  }}
                >
                  <span className="text-sm font-medium">{player.fullName}</span>
                  <span className="text-xs text-muted-foreground ml-4 shrink-0">{player.teamName}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Loading */}
      {loadingStats && (
        <div className="text-center py-16 text-muted-foreground">
          <div className="inline-block w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-4" />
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
        <div className="text-center py-20 text-muted-foreground">
          <svg className="w-14 h-14 mx-auto mb-4 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
          <p className="text-base font-medium">Search for any MLB player</p>
          <p className="text-sm mt-1 opacity-60">Hitters and pitchers from the 2025 season</p>
        </div>
      )}

      {/* Player stat card */}
      {!loadingStats && selectedPlayer && (
        <div className="rounded-xl border border-card-border bg-card overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 border-b border-border bg-card/80">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold">{selectedPlayer.fullName}</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {selectedPlayer.teamName}
                  {selectedPlayer.position && (
                    <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/15 text-primary">
                      {selectedPlayer.position}
                    </span>
                  )}
                  {isTwoWay && (
                    <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-accent text-accent-foreground">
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
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Hitting</p>
              )}
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                <StatBox label="AVG" value={selectedPlayer.hittingStats.avg} />
                <StatBox label="HR" value={selectedPlayer.hittingStats.homeRuns} />
                <StatBox label="RBI" value={selectedPlayer.hittingStats.rbi} />
                <StatBox label="OBP" value={selectedPlayer.hittingStats.obp} />
                <StatBox label="SLG" value={selectedPlayer.hittingStats.slg} />
                <StatBox label="OPS" value={selectedPlayer.hittingStats.ops} highlight />
              </div>
              <p className="text-xs text-muted-foreground mt-3">{selectedPlayer.hittingStats.gamesPlayed} games played · 2025 season</p>
            </div>
          )}

          {/* Divider for two-way players */}
          {isTwoWay && <div className="border-t border-border mx-6" />}

          {/* Pitching stats */}
          {selectedPlayer.pitchingStats && (
            <div className="px-6 py-5">
              {isTwoWay && (
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Pitching</p>
              )}
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
                <StatBox label="ERA" value={selectedPlayer.pitchingStats.era} highlight={!isTwoWay} />
                <StatBox label="W-L" value={`${selectedPlayer.pitchingStats.wins}-${selectedPlayer.pitchingStats.losses}`} />
                <StatBox label="WHIP" value={selectedPlayer.pitchingStats.whip} />
                <StatBox label="K" value={selectedPlayer.pitchingStats.strikeOuts} />
                <StatBox label="IP" value={selectedPlayer.pitchingStats.inningsPitched} />
                <StatBox label="GS" value={selectedPlayer.pitchingStats.gamesStarted} />
              </div>
              <p className="text-xs text-muted-foreground mt-3">{selectedPlayer.pitchingStats.gamesStarted} starts · 2025 season</p>
            </div>
          )}

          {/* No stats found */}
          {!selectedPlayer.hittingStats && !selectedPlayer.pitchingStats && (
            <div className="px-6 py-8 text-center text-muted-foreground text-sm">
              No 2025 season stats available for this player.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value, highlight = false }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center text-center bg-muted/30 rounded-lg px-3 py-3">
      <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">{label}</span>
      <span className={`text-lg font-bold tabular-nums ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}

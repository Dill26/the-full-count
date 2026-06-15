import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Dashboard from "@/pages/Dashboard";
import LeagueTrends from "@/pages/LeagueTrends";
import MyPlayer from "@/pages/MyPlayer";
import RecordWatch from "@/pages/RecordWatch";
import DailyBrief from "@/pages/DailyBrief";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";

const queryClient = new QueryClient();

type Tab = "league" | "team" | "player" | "records" | "brief";

const TABS: { id: Tab; label: string }[] = [
  { id: "league", label: "League Overview" },
  { id: "brief", label: "Daily Brief" },
  { id: "team", label: "Team Analysis" },
  { id: "player", label: "Player Analysis" },
  { id: "records", label: "Record Watch" },
];

function SunIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2" x2="12" y2="4" />
      <line x1="12" y1="20" x2="12" y2="22" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="2" y1="12" x2="4" y2="12" />
      <line x1="20" y1="12" x2="22" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MoonIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function ThemeToggle() {
  const { isDark, toggleDark } = useTheme();

  return (
    <button
      onClick={toggleDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      style={{
        display: "flex",
        alignItems: "center",
        gap: "2px",
        padding: "4px 6px",
        borderRadius: "20px",
        border: "1px solid rgba(200,169,110,0.25)",
        backgroundColor: "rgba(200,169,110,0.08)",
        cursor: "pointer",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "24px",
          height: "24px",
          borderRadius: "50%",
          color: isDark ? "rgba(200,169,110,0.35)" : "#c8a96e",
          backgroundColor: isDark ? "transparent" : "rgba(200,169,110,0.18)",
          transition: "all 0.2s",
        }}
      >
        <SunIcon size={14} />
      </span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "24px",
          height: "24px",
          borderRadius: "50%",
          color: isDark ? "#c8a96e" : "rgba(200,169,110,0.35)",
          backgroundColor: isDark ? "rgba(200,169,110,0.18)" : "transparent",
          transition: "all 0.2s",
        }}
      >
        <MoonIcon size={13} />
      </span>
    </button>
  );
}

function AppShell() {
  const [activeTab, setActiveTab] = useState<Tab>("league");
  const [pendingTeam, setPendingTeam] = useState<string | null>(null);
  const [pendingPlayer, setPendingPlayer] = useState<string | null>(null);

  function navigateToTeam(teamName: string) {
    setPendingTeam(teamName);
    setActiveTab("team");
  }

  function navigateToPlayer(playerName: string) {
    setPendingPlayer(playerName);
    setActiveTab("player");
  }

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "var(--t-bg)", color: "var(--t-primary)" }}>
      <header
        className="sticky top-0 z-10"
        style={{
          backgroundColor: "var(--t-nav-bg)",
          borderBottom: "2px solid var(--t-gold)",
        }}
      >
        <div className="max-w-5xl mx-auto px-6 pt-5 pb-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <svg
                className="w-7 h-7"
                style={{ color: "var(--t-gold)" }}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M5.5 8.5 Q8 11 12 12 Q16 13 18.5 15.5" />
                <path d="M18.5 8.5 Q16 11 12 12 Q8 13 5.5 15.5" />
              </svg>
              <h1 className="text-lg font-semibold tracking-tight" style={{ color: "var(--t-gold)" }}>
                The Full Count
              </h1>
            </div>
            <ThemeToggle />
          </div>

          <nav className="flex gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="px-4 py-2 text-sm font-medium transition-colors border-b-2"
                style={
                  activeTab === tab.id
                    ? { color: "var(--t-gold)", borderColor: "var(--t-gold)" }
                    : { color: "var(--t-nav-inactive)", borderColor: "transparent" }
                }
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={{
        paddingTop: "40px",
        paddingBottom: "40px",
        paddingLeft: activeTab === "league" ? "calc(180px + 24px)" : "24px",
        paddingRight: "24px",
      }}>
        {activeTab === "league" && (
          <LeagueTrends
            onTeamClick={navigateToTeam}
            onPlayerClick={navigateToPlayer}
          />
        )}
        {activeTab === "team" && (
          <Dashboard
            initialTeam={pendingTeam}
            onTeamConsumed={() => setPendingTeam(null)}
          />
        )}
        {activeTab === "player" && (
          <MyPlayer
            initialPlayer={pendingPlayer}
            onPlayerConsumed={() => setPendingPlayer(null)}
          />
        )}
        {activeTab === "records" && <RecordWatch />}
        {activeTab === "brief" && <DailyBrief />}
      </main>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AppShell />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;

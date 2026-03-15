import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Dashboard from "@/pages/Dashboard";
import LeagueTrends from "@/pages/LeagueTrends";
import MyPlayer from "@/pages/MyPlayer";
import RecordWatch from "@/pages/RecordWatch";

const queryClient = new QueryClient();

type Tab = "league" | "team" | "player" | "records";

const TABS: { id: Tab; label: string }[] = [
  { id: "league", label: "League Trends" },
  { id: "team", label: "How's My Team Doing" },
  { id: "player", label: "How's My Player Doing" },
  { id: "records", label: "Record Watch" },
];

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-32 text-muted-foreground">
      <div className="w-16 h-16 rounded-full bg-muted/40 flex items-center justify-center mb-4">
        <svg
          className="w-7 h-7 opacity-40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M9 21V9" />
        </svg>
      </div>
      <p className="text-base font-medium">{title}</p>
      <p className="text-sm mt-1 opacity-60">Coming soon</p>
    </div>
  );
}

function AppShell() {
  const [activeTab, setActiveTab] = useState<Tab>("team");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 pt-5 pb-0">
          <div className="flex items-center gap-2 mb-4">
            <svg
              className="w-7 h-7 text-primary"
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
            <h1 className="text-lg font-semibold tracking-tight">MLB Dashboard</h1>
          </div>

          <nav className="flex gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === tab.id
                    ? "text-primary border-primary"
                    : "text-muted-foreground border-transparent hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="px-6 py-10">
        {activeTab === "league" && <LeagueTrends />}
        {activeTab === "team" && <Dashboard />}
        {activeTab === "player" && <MyPlayer />}
        {activeTab === "records" && <RecordWatch />}
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}

export default App;

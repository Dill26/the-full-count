import { useState, useEffect, useCallback } from "react";
import { useTheme } from "@/context/ThemeContext";

interface BriefSections {
  theLead: string;
  lastNight: string;
  onARun: string;
  aroundTheLeague: string;
  tonight: string;
}

interface BriefHeadlines {
  theLead: string;
  lastNight: string;
  onARun: string;
  aroundTheLeague: string;
  tonight: string;
}

interface BriefResponse {
  forDate: string;
  sections: BriefSections;
  headlines?: BriefHeadlines;
  generatedAt: string;
  cached: boolean;
  error?: string;
}

const SECTIONS: { key: keyof BriefSections; label: string }[] = [
  { key: "theLead",         label: "Top Story" },
  { key: "lastNight",       label: "Last Night" },
  { key: "onARun",          label: "On a Run" },
  { key: "aroundTheLeague", label: "Around the League" },
  { key: "tonight",         label: "Tonight" },
];

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric", year: "numeric",
    });
  } catch {
    return iso;
  }
}

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric", minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

const API_BASE = "/api";

export default function DailyBrief() {
  const { isDark } = useTheme();
  const [brief, setBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBrief = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = forceRefresh
        ? `${API_BASE}/daily-brief?refresh=true`
        : `${API_BASE}/daily-brief`;
      const res = await fetch(url);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? `Server error ${res.status}`);
      }
      const data = await res.json() as BriefResponse;
      setBrief(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate brief.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBrief(false);
  }, [fetchBrief]);

  const gold      = isDark ? "#c8a96e" : "#8a6a2e";
  const goldMuted = isDark ? "rgba(200,169,110,0.4)" : "rgba(138,106,46,0.4)";

  const cardStyle: React.CSSProperties = {
    backgroundColor: "var(--t-card)",
    border: "1px solid var(--t-card-border)",
    borderRadius: "8px",
  };

  const labelStyle: React.CSSProperties = {
    color: "var(--t-label)",
    fontSize: "9px",
    letterSpacing: "0.09em",
    textTransform: "uppercase",
    fontWeight: 600,
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* ── Page header ── */}
      <div className="flex items-start justify-between mb-8 gap-4">
        <div>
          <p style={labelStyle}>Daily Brief</p>
          <p className="mt-1 text-xl font-semibold tracking-tight" style={{ color: gold }}>
            {todayLabel()}
          </p>
        </div>

        <button
          onClick={() => fetchBrief(true)}
          disabled={loading}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors"
          style={{
            backgroundColor: "transparent",
            color: loading ? "var(--t-label)" : "var(--t-secondary)",
            border: "1px solid var(--t-card-border)",
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          <svg
            className={loading ? "animate-spin" : ""}
            width="12" height="12" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round"
          >
            <path d="M21 2v6h-6" />
            <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
            <path d="M3 22v-6h6" />
            <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
          </svg>
          Refresh
        </button>
      </div>

      {/* ── Loading state ── */}
      {loading && (
        <div style={cardStyle} className="px-8 py-16 text-center">
          <div
            className="inline-block w-8 h-8 border-2 rounded-full animate-spin mb-5"
            style={{ borderColor: "var(--t-gold-border)", borderTopColor: gold }}
          />
          <p className="text-base font-medium mb-1" style={{ color: gold }}>
            Generating today's brief…
          </p>
          <p className="text-sm" style={{ color: "var(--t-secondary)" }}>
            Searching for the latest MLB news and compiling the report.
            This takes about 15–30 seconds.
          </p>
        </div>
      )}

      {/* ── Error state ── */}
      {!loading && error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-6 py-5 text-sm text-red-700">
          <p className="font-semibold mb-1">Could not generate brief</p>
          <p>{error}</p>
          <button
            onClick={() => fetchBrief(false)}
            className="mt-3 text-xs underline opacity-75 hover:opacity-100"
          >
            Try again
          </button>
        </div>
      )}

      {/* ── Brief content ── */}
      {!loading && brief && !error && (
        <>
          <div
            className="space-y-0"
            style={{ borderRadius: "8px", overflow: "hidden", border: "1px solid var(--t-card-border)" }}
          >
            {SECTIONS.map((s, i) => {
              const body     = brief.sections[s.key];
              const headline = brief.headlines?.[s.key] ?? "";
              return (
                <div
                  key={s.key}
                  className="px-7 py-6"
                  style={{
                    backgroundColor: "var(--t-card)",
                    borderBottom: i < SECTIONS.length - 1
                      ? "0.5px solid var(--t-divider)"
                      : "none",
                  }}
                >
                  {/* Section label + gold rule */}
                  <div className="flex items-center gap-3 mb-3">
                    <span style={{ ...labelStyle, color: gold }}>
                      {s.label}
                    </span>
                    <div style={{ flex: 1, height: "0.5px", backgroundColor: goldMuted }} />
                  </div>

                  {/* Headline */}
                  {headline && (
                    <p
                      className="mb-2"
                      style={{
                        color: "var(--t-primary)",
                        fontSize: "17px",
                        fontWeight: 600,
                        lineHeight: "1.4",
                      }}
                    >
                      {headline}
                    </p>
                  )}

                  {/* Body prose */}
                  <p
                    style={{
                      color: "var(--t-primary)",
                      fontSize: "15px",
                      lineHeight: "1.75",
                      fontWeight: 400,
                    }}
                  >
                    {body}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-4 flex items-center justify-between px-1">
            <p style={{ color: "var(--t-label)", fontSize: "10px" }}>
              Generated {fmtTime(brief.generatedAt)} · {fmtDate(brief.generatedAt)}
              {brief.cached && " · cached"}
            </p>
            <p style={{ color: "var(--t-label)", fontSize: "10px" }}>
              Powered by Claude
            </p>
          </div>
        </>
      )}
    </div>
  );
}

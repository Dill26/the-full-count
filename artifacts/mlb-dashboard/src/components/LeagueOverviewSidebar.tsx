import { useState, useEffect } from "react";

const SECTIONS = [
  { id: "scoreboard",       label: "Scoreboard" },
  { id: "standings",        label: "Standings" },
  { id: "whos-hot",         label: "Who's Hot / Cold" },
  { id: "league-landscape", label: "League Landscape" },
  { id: "league-leaders",   label: "League Leaders" },
  { id: "stat-search",      label: "Stat Search" },
];

const GOLD       = "#c8a96e";
const GOLD_DIM   = "rgba(200,169,110,0.4)";
const GOLD_BRIGHT= "#e8d4a8";
const NAV_BG     = "#1c1410";
const BORDER     = "rgba(200,169,110,0.28)";
const SIDEBAR_W  = 180; // px — fixed width, always expanded
const NAV_TOP    = 96;  // px — matches sticky header height

export default function LeagueOverviewSidebar() {
  const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);

  // Scroll listener — finds the last section whose top edge is at/above the
  // viewport threshold. This is the most reliable pattern for sidebar nav.
  useEffect(() => {
    const THRESHOLD = NAV_TOP + 32; // px below viewport top to trigger activation

    const updateActive = () => {
      const scrollTop = window.scrollY;
      let current = SECTIONS[0].id;
      for (const { id } of SECTIONS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const elTop = el.getBoundingClientRect().top + scrollTop;
        if (elTop <= scrollTop + THRESHOLD) {
          current = id;
        }
      }
      setActiveId(current);
    };

    updateActive(); // run on mount to set initial state
    window.addEventListener("scroll", updateActive, { passive: true });
    return () => window.removeEventListener("scroll", updateActive);
  }, []);

  const scrollTo = (id: string) => {
    setActiveId(id); // immediate visual feedback on click
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - NAV_TOP - 12;
    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <div
      className="league-sidebar"
      style={{
        position: "fixed",
        top: `${NAV_TOP}px`,
        left: 0,
        width: `${SIDEBAR_W}px`,
        height: `calc(100vh - ${NAV_TOP}px)`,
        backgroundColor: NAV_BG,
        borderRight: `1px solid ${BORDER}`,
        zIndex: 50,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        paddingTop: "20px",
        boxSizing: "border-box",
      }}
    >
      {SECTIONS.map(({ id, label }) => {
        const active = activeId === id;
        return (
          <button
            key={id}
            onClick={() => scrollTo(id)}
            title={label}
            style={{
              display: "flex",
              alignItems: "center",
              width: "100%",
              padding: "9px 0 9px 13px",
              border: "none",
              background: "none",
              cursor: "pointer",
              borderLeft: active ? `3px solid ${GOLD}` : "3px solid transparent",
              outline: "none",
              transition: "border-left-color 0.15s",
            }}
          >
            {/* Dot indicator — visible in both states */}
            <span
              style={{
                display: "inline-block",
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                flexShrink: 0,
                backgroundColor: active ? GOLD : GOLD_DIM,
                transition: "background-color 0.15s",
              }}
            />

            {/* Label */}
            <span
              className="sidebar-label"
              style={{
                marginLeft: "10px",
                fontSize: "12px",
                fontWeight: active ? 600 : 400,
                color: active ? GOLD_BRIGHT : GOLD,
                whiteSpace: "nowrap",
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

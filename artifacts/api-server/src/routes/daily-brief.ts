import { Router } from "express";
import { anthropic } from "@workspace/integrations-anthropic-ai";

const router = Router();

// ── Types ────────────────────────────────────────────────────────────────────

interface BriefSections {
  theLead: string;
  lastNight: string;
  onARun: string;
  aroundTheLeague: string;
  tonight: string;
}

interface CachedBrief {
  forDate: string;
  sections: BriefSections;
  generatedAt: string;
}

// ── In-memory cache (persists for the server process lifetime) ────────────────
let cache: CachedBrief | null = null;

function todayDateString(): string {
  return new Date().toISOString().split("T")[0];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function extractTextFromContent(
  content: Array<{ type: string; text?: string; content?: unknown }>
): string {
  const parts: string[] = [];
  for (const block of content) {
    if (block.type === "text" && typeof block.text === "string") {
      parts.push(block.text);
    }
    // server-side web_search tool embeds results as nested content blocks
    if (block.type === "tool_result" && Array.isArray(block.content)) {
      for (const inner of block.content as Array<{ type: string; text?: string }>) {
        if (inner.type === "text" && typeof inner.text === "string") {
          parts.push(inner.text);
        }
      }
    }
  }
  return parts.join("\n\n").trim();
}

function parseSections(text: string): BriefSections {
  const HEADERS = [
    { key: "theLead",          pattern: /Top Story|The Lead/i },
    { key: "lastNight",        pattern: /Last Night/i },
    { key: "onARun",           pattern: /On a Run/i },
    { key: "aroundTheLeague",  pattern: /Around the League/i },
    { key: "tonight",          pattern: /Tonight/i },
  ] as const;

  // Split the text on any line that IS a section header (possibly with leading ##)
  const result: Partial<BriefSections> = {};
  const headerRegex = /^(?:#{1,3}\s*)?(The Lead|Last Night|On a Run|Around the League|Tonight)\s*$/im;
  const parts = text.split(headerRegex);

  // parts alternates: [preamble, header, body, header, body, ...]
  for (let i = 1; i < parts.length; i += 2) {
    const header = parts[i]?.trim() ?? "";
    const body = parts[i + 1]?.trim() ?? "";
    const match = HEADERS.find((h) => h.pattern.test(header));
    if (match) {
      (result as Record<string, string>)[match.key] = body;
    }
  }

  return {
    theLead:         result.theLead         ?? "No content generated.",
    lastNight:       result.lastNight       ?? "No content generated.",
    onARun:          result.onARun          ?? "No content generated.",
    aroundTheLeague: result.aroundTheLeague ?? "No content generated.",
    tonight:         result.tonight         ?? "No content generated.",
  };
}

// ── Core generation logic ─────────────────────────────────────────────────────

async function generateDailyBrief(): Promise<CachedBrief> {
  const today = todayDateString();

  // ── CALL 1: Web search for current MLB data ────────────────────────────────
  let searchResults = "";
  try {
    const searchResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      tools: [
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        { type: "web_search_20250305", name: "web_search" } as any,
      ],
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Search for the following current MLB information. Today's date is ${today}.\n\n1. Yesterday's MLB game scores and notable results (wins, losses, walk-offs, shutouts)\n2. Current MLB news and major storylines this week\n3. Significant player injuries or roster moves from the past week\n4. Tonight's MLB schedule — list the most notable matchups`,
            },
          ],
        },
      ],
    });

    searchResults = extractTextFromContent(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      searchResponse.content as any[]
    );
  } catch (err) {
    // If web_search is unavailable, fall back to a note; generation will still run
    console.error("Web search step failed, proceeding without search data:", err);
    searchResults = "Live web search was unavailable. Use your best knowledge of current MLB events as of today.";
  }

  // ── CALL 2: Generate the brief using the search results ───────────────────
  const SYSTEM_PROMPT = `You are a baseball beat reporter writing the daily MLB briefing. You have watched every game, read every transaction, and know every storyline. Write with authority and specificity. Never hedge. Never use passive voice. Never say things like "it remains to be seen" or "worth noting" or "at the end of the day" or "as the season progresses." Write like someone who has opinions and is not afraid to share them. Short sentences when something is important. Longer sentences for context. Sound like a person, not an algorithm.

Write exactly five sections in this order. Use these exact section headers on their own line:

Top Story
Last Night
On a Run
Around the League
Tonight

Each section is prose only — no bullet points, no lists, no bold text within paragraphs. Two to four sentences per section maximum. Be specific with names, teams, and stats. If you do not have current data for a section say so briefly and move on — do not make up facts.`;

  const briefResponse = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Write today's MLB Daily Brief using these current facts: ${searchResults}\n\nToday's date is ${today}.`,
      },
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const briefText = extractTextFromContent(briefResponse.content as any[]);
  const sections = parseSections(briefText);

  return {
    forDate: today,
    sections,
    generatedAt: new Date().toISOString(),
  };
}

// ── Route ─────────────────────────────────────────────────────────────────────

router.get("/daily-brief", async (req, res) => {
  try {
    const today = todayDateString();
    const forceRefresh = req.query.refresh === "true";

    // Serve from cache if same day and no force refresh
    if (cache && cache.forDate === today && !forceRefresh) {
      return res.json({ ...cache, cached: true });
    }

    const brief = await generateDailyBrief();
    cache = brief;
    return res.json({ ...brief, cached: false });
  } catch (err) {
    console.error("Daily brief generation failed:", err);
    return res.status(500).json({ error: "Failed to generate daily brief. Please try again." });
  }
});

export default router;

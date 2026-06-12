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

interface BriefHeadlines {
  theLead: string;
  lastNight: string;
  onARun: string;
  aroundTheLeague: string;
  tonight: string;
}

interface CachedBrief {
  forDate: string;
  sections: BriefSections;
  headlines: BriefHeadlines;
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

// Extract "Headline: ..." line from raw section text, return headline + cleaned body
function parseHeadlineAndBody(raw: string): { headline: string; body: string } {
  const lines = raw.split("\n");
  let headline = "";
  const bodyLines: string[] = [];

  for (const line of lines) {
    const m = line.match(/^Headline:\s*(.+)$/i);
    if (m && !headline) {
      headline = m[1].trim();
    } else {
      bodyLines.push(line);
    }
  }

  // Remove trailing "---" artifacts and collapse extra blank lines
  const body = bodyLines
    .join("\n")
    .replace(/\s*-{2,}\s*$/g, "")
    .trim();

  return { headline, body };
}

function parseSections(text: string): { sections: BriefSections; headlines: BriefHeadlines } {
  const HEADERS = [
    { key: "theLead",          pattern: /Top Story|The Lead/i },
    { key: "lastNight",        pattern: /Last Night/i },
    { key: "onARun",           pattern: /On a Run/i },
    { key: "aroundTheLeague",  pattern: /Around the League/i },
    { key: "tonight",          pattern: /Tonight/i },
  ] as const;

  // Split the text on any line that IS a section header (possibly with leading ##)
  const resultSections: Partial<BriefSections> = {};
  const resultHeadlines: Partial<BriefHeadlines> = {};

  const headerRegex = /^(?:#{1,3}\s*)?(The Lead|Last Night|On a Run|Around the League|Tonight)\s*$/im;
  const parts = text.split(headerRegex);

  // parts alternates: [preamble, header, body, header, body, ...]
  for (let i = 1; i < parts.length; i += 2) {
    const header = parts[i]?.trim() ?? "";
    const raw = parts[i + 1]?.trim() ?? "";
    const match = HEADERS.find((h) => h.pattern.test(header));
    if (match) {
      const { headline, body } = parseHeadlineAndBody(raw);
      (resultSections as Record<string, string>)[match.key] = body;
      (resultHeadlines as Record<string, string>)[match.key] = headline;
    }
  }

  const fallback = "No content generated.";
  return {
    sections: {
      theLead:         resultSections.theLead         ?? fallback,
      lastNight:       resultSections.lastNight       ?? fallback,
      onARun:          resultSections.onARun          ?? fallback,
      aroundTheLeague: resultSections.aroundTheLeague ?? fallback,
      tonight:         resultSections.tonight         ?? fallback,
    },
    headlines: {
      theLead:         resultHeadlines.theLead         ?? "",
      lastNight:       resultHeadlines.lastNight       ?? "",
      onARun:          resultHeadlines.onARun          ?? "",
      aroundTheLeague: resultHeadlines.aroundTheLeague ?? "",
      tonight:         resultHeadlines.tonight         ?? "",
    },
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
  const SYSTEM_PROMPT = `You are a baseball beat reporter writing the daily MLB briefing. You have watched every game, read every transaction, and know every storyline.

WRITING RULES — follow these without exception:
- Never use em dashes. Use a period or rewrite the sentence instead.
- Never use the word 'quietly' to describe a team building something
- Never use the phrase 'could not be better'
- Never use the phrase 'officially over'
- Never start a sentence with 'Meanwhile'
- Never use passive voice
- Never hedge or qualify with phrases like 'it remains to be seen' or 'worth noting'
- Vary sentence length. Short when something matters. Longer for context and nuance.
- Write like you have a point of view and are not afraid to share it
- Specific names, stats, and situations only
- No filler. Every sentence earns its place.
- Sound like a person who loves baseball and has watched every game

Write exactly five sections with these exact headers. Each section must follow this exact format:

[Section Header]
Headline: [one punchy, specific, declarative sentence — factual and direct, reads like a newspaper front page, no puns, no questions, no vague language]
[Two to four sentences of prose]

The five section headers in order:
The Lead
Last Night
On a Run
Around the League
Tonight

Prose only in the body — no bullet points, no bold text within paragraphs. Be specific with names, stats, and situations. If you lack current data for a section say so briefly and move on. Never fabricate facts. Do not add any separator lines or dashes between sections.`;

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
  const { sections, headlines } = parseSections(briefText);

  return {
    forDate: today,
    sections,
    headlines,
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

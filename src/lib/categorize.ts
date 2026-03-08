import type { Category } from "@/types";

// ============================================================
// Hybrid categorization: domain/subreddit rules → GPT-4o-mini
// Source: research.md Decision 3, specs/001-reddit-ai-news/
// ============================================================

// --- Rule-based signals (high-precision, ~97% accuracy for matched cases) ---

const RESEARCH_DOMAINS = new Set([
  "arxiv.org",
  "ar5iv.org",
  "semanticscholar.org",
  "paperswithcode.com",
  "openreview.net",
  "aclanthology.org",
  "proceedings.mlr.press",
  "jmlr.org",
  "nature.com",
  "science.org",
  "dl.acm.org",
]);

const TOOLS_DOMAINS = new Set([
  "github.com",
  "gitlab.com",
  "huggingface.co",
  "producthunt.com",
  "pypi.org",
  "npmjs.com",
  "ollama.com",
  "civitai.com",
  "replicate.com",
]);

const NEWS_DOMAINS = new Set([
  "techcrunch.com",
  "theverge.com",
  "wired.com",
  "reuters.com",
  "bloomberg.com",
  "venturebeat.com",
  "arstechnica.com",
  "thenextweb.com",
  "businessinsider.com",
  "cnbc.com",
  "wsj.com",
  "nytimes.com",
  "washingtonpost.com",
  "ft.com",
  "apnews.com",
  "bbc.com",
  "bbc.co.uk",
]);

const OPINION_DOMAINS = new Set([
  "substack.com",
  "lesswrong.com",
  "alignmentforum.org",
  "astralcodexten.com",
]);

// Title keyword patterns (lowercase match)
const RESEARCH_KEYWORDS = [
  "we present",
  "we propose",
  "we introduce",
  "we show",
  "benchmark",
  "dataset",
  "evaluation of",
  "survey of",
  "a study of",
  "empirical",
  "technical report",
  "preprint",
  "outperforms",
  "state-of-the-art",
  "sota",
];

const TOOLS_KEYWORDS = [
  "open source",
  "open-source",
  " v1.",
  " v2.",
  " v3.",
  " v4.",
  "now available",
  "just released",
  "weights released",
  "github",
  "introducing ",
  "launching ",
];

const NEWS_KEYWORDS = [
  "raises $",
  "acquired by",
  "acquires",
  "announces",
  "partnership",
  "regulation",
  "eu ai act",
  "congress",
  "senate",
  "ban",
  "policy",
  "funding round",
  "series a",
  "series b",
  "ipo",
  "ceo",
];

const OPINION_KEYWORDS = [
  "the problem with",
  "why ",
  "should we",
  "is ai",
  "will ai",
  "i think",
  "unpopular opinion",
  "my take",
  "the case for",
  "the case against",
  "let's talk",
  "thoughts on",
];

function matchesDomain(domain: string, set: Set<string>): boolean {
  const d = domain.toLowerCase();
  return set.has(d) || [...set].some((s) => d.endsWith("." + s));
}

function matchesKeywords(title: string, keywords: string[]): boolean {
  const lower = title.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

/**
 * Rule-based classifier. Returns a category if confident, null if uncertain.
 */
function ruleBasedClassify(
  title: string,
  domain: string,
  flairText: string | null,
): Category | null {
  // Flair from r/MachineLearning is highly reliable
  if (flairText) {
    const flair = flairText.toLowerCase();
    if (flair.includes("research") || flair.includes("paper"))
      return "Research";
    if (flair.includes("project") || flair.includes("tool"))
      return "Tools & Products";
    if (flair.includes("news")) return "News & Announcements";
    if (flair.includes("discussion")) return "Discussion & Opinion";
  }

  if (matchesDomain(domain, RESEARCH_DOMAINS)) return "Research";
  if (matchesDomain(domain, TOOLS_DOMAINS)) return "Tools & Products";
  if (matchesDomain(domain, NEWS_DOMAINS)) return "News & Announcements";
  if (matchesDomain(domain, OPINION_DOMAINS)) return "Discussion & Opinion";

  if (matchesKeywords(title, RESEARCH_KEYWORDS)) return "Research";
  if (matchesKeywords(title, NEWS_KEYWORDS)) return "News & Announcements";
  if (matchesKeywords(title, TOOLS_KEYWORDS)) return "Tools & Products";
  if (matchesKeywords(title, OPINION_KEYWORDS)) return "Discussion & Opinion";

  return null;
}

// --- LLM fallback (GPT-4o-mini) ---

let openaiClient: import("openai").OpenAI | null = null;

function getOpenAI(): import("openai").OpenAI {
  if (!openaiClient) {
    // Dynamic import to keep this server-only
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const OpenAI = require("openai").default ?? require("openai").OpenAI;
    openaiClient = new OpenAI({ apiKey: process.env["OPENAI_API_KEY"] });
  }
  return openaiClient!;
}

const CATEGORIES_LIST =
  "Research | Tools & Products | News & Announcements | Discussion & Opinion";

async function llmClassify(
  title: string,
  domain: string,
  subreddit: string,
): Promise<Category> {
  try {
    const client = getOpenAI();
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are an AI news article classifier. Classify articles into exactly one of these four categories:\n${CATEGORIES_LIST}\n\nRespond with ONLY the category name, nothing else.`,
        },
        {
          role: "user",
          content: `Title: "${title}"\nDomain: ${domain}\nSubreddit: r/${subreddit}`,
        },
      ],
      max_tokens: 10,
      temperature: 0,
    });

    const raw = completion.choices[0]?.message?.content?.trim() ?? "";
    const valid: Category[] = [
      "Research",
      "Tools & Products",
      "News & Announcements",
      "Discussion & Opinion",
    ];
    const match = valid.find(
      (c) => raw.toLowerCase() === c.toLowerCase(),
    ) as Category | undefined;
    return match ?? "News & Announcements";
  } catch (err) {
    console.warn("[categorize] LLM fallback failed, defaulting:", err);
    return "News & Announcements";
  }
}

/**
 * Classify an article into one of the four topic categories.
 * Uses high-confidence domain/keyword rules first; falls back to GPT-4o-mini.
 */
export async function categorizeArticle(
  title: string,
  domain: string,
  subreddit: string,
  flairText: string | null,
): Promise<Category> {
  const ruleResult = ruleBasedClassify(title, domain, flairText);
  if (ruleResult) return ruleResult;
  return llmClassify(title, domain, subreddit);
}

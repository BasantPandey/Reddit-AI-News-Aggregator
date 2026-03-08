import { categorizeArticle } from "@/lib/categorize";

// Mock OpenAI so tests don't make real API calls
jest.mock("openai", () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn().mockResolvedValue({
            choices: [{ message: { content: "News & Announcements" } }],
          }),
        },
      },
    })),
    OpenAI: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn().mockResolvedValue({
            choices: [{ message: { content: "News & Announcements" } }],
          }),
        },
      },
    })),
  };
});

describe("categorizeArticle — rule-based", () => {
  it("classifies arxiv.org as Research", async () => {
    const result = await categorizeArticle(
      "Attention Is All You Need",
      "arxiv.org",
      "MachineLearning",
      null,
    );
    expect(result).toBe("Research");
  });

  it("classifies paperswithcode.com as Research", async () => {
    const result = await categorizeArticle(
      "New SOTA on ImageNet",
      "paperswithcode.com",
      "MachineLearning",
      null,
    );
    expect(result).toBe("Research");
  });

  it("classifies github.com as Tools & Products", async () => {
    const result = await categorizeArticle(
      "Open source LLM toolkit",
      "github.com",
      "LocalLLaMA",
      null,
    );
    expect(result).toBe("Tools & Products");
  });

  it("classifies huggingface.co as Tools & Products", async () => {
    const result = await categorizeArticle(
      "Llama 3 weights released",
      "huggingface.co",
      "LocalLLaMA",
      null,
    );
    expect(result).toBe("Tools & Products");
  });

  it("classifies techcrunch.com as News & Announcements", async () => {
    const result = await categorizeArticle(
      "OpenAI raises $6B in new funding round",
      "techcrunch.com",
      "artificial",
      null,
    );
    expect(result).toBe("News & Announcements");
  });

  it("classifies substack.com as Discussion & Opinion", async () => {
    const result = await categorizeArticle(
      "Why I think AGI is closer than we think",
      "substack.com",
      "singularity",
      null,
    );
    expect(result).toBe("Discussion & Opinion");
  });

  it("uses flair text when available", async () => {
    const result = await categorizeArticle(
      "Some Paper Title",
      "unknown-blog.com",
      "MachineLearning",
      "Research",
    );
    expect(result).toBe("Research");
  });

  it("classifies by title keyword — benchmark → Research", async () => {
    const result = await categorizeArticle(
      "A new benchmark for reasoning tasks",
      "unknown-journal.com",
      "MachineLearning",
      null,
    );
    expect(result).toBe("Research");
  });

  it("classifies by title keyword — raises $ → News", async () => {
    const result = await categorizeArticle(
      "AI startup raises $500M Series B",
      "unknowndomain.com",
      "artificial",
      null,
    );
    expect(result).toBe("News & Announcements");
  });
});

describe("categorizeArticle — LLM fallback", () => {
  it("calls LLM for unrecognized domain/title and returns a valid category", async () => {
    const result = await categorizeArticle(
      "Some completely ambiguous post",
      "completely-unknown-domain-xyz.com",
      "OpenAI",
      null,
    );
    const valid = [
      "Research",
      "Tools & Products",
      "News & Announcements",
      "Discussion & Opinion",
    ];
    expect(valid).toContain(result);
  });
});

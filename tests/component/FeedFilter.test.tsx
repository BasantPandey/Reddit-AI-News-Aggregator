import { render, screen, fireEvent } from "@testing-library/react";
import { FeedFilter } from "@/components/FeedFilter";
import type { Category, Subreddit } from "@/types";
import { SUBREDDITS, CATEGORIES, SUBREDDIT_DISPLAY } from "@/types";

function renderFilter(overrides: Partial<React.ComponentProps<typeof FeedFilter>> = {}) {
  const defaults = {
    selectedSubreddit: "" as Subreddit | "",
    selectedCategory: "" as Category | "",
    onSubredditChange: jest.fn(),
    onCategoryChange: jest.fn(),
    onClear: jest.fn(),
  };
  const props = { ...defaults, ...overrides };
  render(<FeedFilter {...props} />);
  return props;
}

describe("FeedFilter", () => {
  describe("subreddit select", () => {
    it("renders the subreddit select with aria-label", () => {
      renderFilter();
      expect(screen.getByRole("combobox", { name: "Filter by subreddit" })).toBeInTheDocument();
    });

    it("has 'All subreddits' as default option", () => {
      renderFilter();
      const select = screen.getByRole("combobox", { name: "Filter by subreddit" });
      expect(select).toHaveValue("");
    });

    it("renders all 5 subreddit options", () => {
      renderFilter();
      SUBREDDITS.forEach((sub) => {
        expect(screen.getByRole("option", { name: SUBREDDIT_DISPLAY[sub] })).toBeInTheDocument();
      });
    });

    it("calls onSubredditChange when a subreddit is selected", () => {
      const { onSubredditChange } = renderFilter();
      const select = screen.getByRole("combobox", { name: "Filter by subreddit" });
      fireEvent.change(select, { target: { value: "LocalLLaMA" } });
      expect(onSubredditChange).toHaveBeenCalledWith("LocalLLaMA");
    });

    it("reflects the selectedSubreddit prop", () => {
      renderFilter({ selectedSubreddit: "OpenAI" });
      const select = screen.getByRole("combobox", { name: "Filter by subreddit" });
      expect(select).toHaveValue("OpenAI");
    });
  });

  describe("category select", () => {
    it("renders the category select with aria-label", () => {
      renderFilter();
      expect(screen.getByRole("combobox", { name: "Filter by category" })).toBeInTheDocument();
    });

    it("has 'All categories' as default option", () => {
      renderFilter();
      const select = screen.getByRole("combobox", { name: "Filter by category" });
      expect(select).toHaveValue("");
    });

    it("renders all 4 category options", () => {
      renderFilter();
      CATEGORIES.forEach((cat) => {
        expect(screen.getByRole("option", { name: cat })).toBeInTheDocument();
      });
    });

    it("calls onCategoryChange when a category is selected", () => {
      const { onCategoryChange } = renderFilter();
      const select = screen.getByRole("combobox", { name: "Filter by category" });
      fireEvent.change(select, { target: { value: "Research" } });
      expect(onCategoryChange).toHaveBeenCalledWith("Research");
    });

    it("reflects the selectedCategory prop", () => {
      renderFilter({ selectedCategory: "Research" });
      const select = screen.getByRole("combobox", { name: "Filter by category" });
      expect(select).toHaveValue("Research");
    });
  });

  describe("clear button", () => {
    it("does not render when no filter is active", () => {
      renderFilter({ selectedSubreddit: "", selectedCategory: "" });
      expect(screen.queryByRole("button", { name: "Clear all filters" })).not.toBeInTheDocument();
    });

    it("renders when subreddit filter is active", () => {
      renderFilter({ selectedSubreddit: "artificial" });
      expect(screen.getByRole("button", { name: "Clear all filters" })).toBeInTheDocument();
    });

    it("renders when category filter is active", () => {
      renderFilter({ selectedCategory: "Tools & Products" });
      expect(screen.getByRole("button", { name: "Clear all filters" })).toBeInTheDocument();
    });

    it("renders when both filters are active", () => {
      renderFilter({ selectedSubreddit: "OpenAI", selectedCategory: "News & Announcements" });
      expect(screen.getByRole("button", { name: "Clear all filters" })).toBeInTheDocument();
    });

    it("calls onClear when clicked", () => {
      const { onClear } = renderFilter({ selectedSubreddit: "singularity" });
      fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
      expect(onClear).toHaveBeenCalledTimes(1);
    });
  });
});

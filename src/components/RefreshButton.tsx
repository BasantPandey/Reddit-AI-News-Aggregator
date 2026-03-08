"use client";

interface RefreshButtonProps {
  isPending: boolean;
  onClick: () => void;
}

export function RefreshButton({ isPending, onClick }: RefreshButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={isPending}
      className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      aria-label={isPending ? "Refreshing feed" : "Refresh feed"}
    >
      <svg
        className={`w-4 h-4 ${isPending ? "animate-spin" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
        />
      </svg>
      {isPending ? "Refreshing…" : "Refresh"}
    </button>
  );
}

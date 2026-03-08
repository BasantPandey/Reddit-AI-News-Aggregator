"use client";

import type { ReactNode } from "react";

interface LoadingStateProps {
  isLoading: boolean;
  error: string | null;
  children: ReactNode;
}

export function LoadingState({ isLoading, error, children }: LoadingStateProps) {
  return (
    <div className="relative">
      {/* Loading overlay — children remain visible underneath */}
      {isLoading && (
        <div
          className="absolute inset-0 z-10 flex items-start justify-center pt-16 bg-white/60 backdrop-blur-sm rounded"
          aria-label="Loading"
        >
          <div className="flex flex-col items-center gap-2">
            <svg
              className="animate-spin h-6 w-6 text-blue-600"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            <span className="text-sm text-gray-600">Refreshing feed…</span>
          </div>
        </div>
      )}

      {/* Error banner */}
      {error && !isLoading && (
        <div
          className="mb-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
          role="alert"
        >
          {error}
        </div>
      )}

      {children}
    </div>
  );
}

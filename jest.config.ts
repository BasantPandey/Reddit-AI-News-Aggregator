import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  dir: "./",
});

const config: Config = {
  coverageProvider: "v8",
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testMatch: [
    "<rootDir>/tests/unit/**/*.test.ts",
    "<rootDir>/tests/component/**/*.test.tsx",
  ],
  // normalize-url is ESM-only — exclude it from CJS transform ignore list
  transformIgnorePatterns: [
    "/node_modules/(?!(normalize-url)/)",
  ],
};

export default createJestConfig(config);

import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const IGNORED = ["<rootDir>/e2e/", "<rootDir>/.next/", "<rootDir>/src/generated/"];

const base: Config = {
  testEnvironment: "node",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testPathIgnorePatterns: IGNORED,
};

/**
 * Two projects. `unit` is the default `npm test` run and needs nothing external. `db` runs
 * `*.db.test.ts` against the Postgres in TEST_DATABASE_URL and skips when it is unset.
 */
export default async function config(): Promise<Config> {
  const resolved = await createJestConfig(base)();
  return {
    coverageProvider: "v8",
    collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.test.{ts,tsx}", "!src/generated/**", "!src/test/**", "!src/**/*.d.ts"],
    coverageThreshold: {
      global: { statements: 33, branches: 62, functions: 52, lines: 33 },
    },
    projects: [
      {
        ...resolved,
        displayName: "unit",
        testPathIgnorePatterns: [...IGNORED, "\\.db\\.test\\.ts$"],
      },
      {
        ...resolved,
        displayName: "db",
        testMatch: ["<rootDir>/src/**/*.db.test.ts"],
      },
    ],
  };
}

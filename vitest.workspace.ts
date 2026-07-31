import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  {
    test: {
      name: "unit",
      include: [
        "packages/**/src/**/*.test.ts",
        "apps/extension/src/**/*.test.ts",
        "apps/api/src/**/*.unit.test.ts",
      ],
      environment: "node",
    },
  },
  {
    test: {
      name: "integration",
      include: ["apps/api/src/**/*.integration.test.ts"],
      environment: "node",
      testTimeout: 30_000,
    },
  },
]);

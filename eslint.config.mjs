import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Enforce safe logging: prohibit console.* in src (except logger, dev email provider, and test guard)
  {
    files: ["src/**/*.{ts,tsx,js,jsx}"],
    ignores: ["src/lib/logger.ts", "src/lib/email.ts", "src/lib/test-guard.ts", "src/lib/test-email-outbox.ts"],
    rules: {
      "no-console": "error",
    },
  },
  // Allow flexible types and disable React hook rules in test scripts and Playwright test fixtures
  {
    files: ["scripts/**/*.{ts,tsx,js,jsx}", "tests/**/*.{ts,tsx,js,jsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "react-hooks/rules-of-hooks": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

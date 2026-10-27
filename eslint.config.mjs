import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Enforce safe logging: prohibit console.* in src (except logger and dev email provider)
  {
    files: ["src/**/*.{ts,tsx,js,jsx}"],
    ignores: ["src/lib/logger.ts", "src/lib/email.ts"],
    rules: {
      "no-console": "error",
    },
  },
  // Allow flexible types in test/verification scripts
  {
    files: ["scripts/**/*.{ts,tsx,js,jsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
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

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "next", "next/*", "@supabase/*"],
              message: "Domen je čist TypeScript.",
            },
            {
              group: ["@/application/*", "@/infrastructure/*", "@/app/*", "@/ui/*"],
              message: "Domen ne zavisi od spoljnih slojeva.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/application/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "next", "next/*", "@supabase/*"],
              message: "Use case-ovi ne zavise od framework-a.",
            },
            {
              group: ["@/infrastructure/*", "@/app/*", "@/ui/*"],
              message: "Aplikacioni sloj ne zavisi od spoljnih slojeva.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*", "@/infrastructure/supabase/*"],
              message: "UI ne poziva Supabase direktno; koristi use case preko src/server.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "supabase/**", "coverage/**"]),
]);

export default eslintConfig;

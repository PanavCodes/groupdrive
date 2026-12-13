import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "Identifier[name='phone']:not(ImportSpecifier > Identifier)",
          message:
            "Never query/expose raw `phone` columns; use `phoneEncrypted`/`phoneHmac` or `lib/privacy/reveal.ts`.",
        },
      ],
    },
  },
  {
    files: [
      "lib/privacy/**/*.ts",
      "lib/validators/**/*.ts",
      "lib/auth/**/*.ts",
      "**/*.test.ts",
      "**/*.test.tsx",
      "components/domain/OtpLoginForm.tsx",
      "app/**/login/**",
    ],
    rules: {
      "no-restricted-syntax": "off",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

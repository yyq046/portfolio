import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ['app/**/*.{ts,tsx}', 'lib/model.ts', 'lib/server.ts'], rules: {
    // Server-validated JSON content records have heterogeneous editor fields.
    '@typescript-eslint/no-explicit-any': 'off',
    // Native links enable cross-document View Transitions and fresh database reads.
    '@next/next/no-html-link-for-pages': 'off',
    // R2 assets require per-request authorization; use native images with lazy loading.
    '@next/next/no-img-element': 'off'
  } },
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "work/**",
  ]),
  {
    files: ["components/ui/**/*.{ts,tsx}", "hooks/use-mobile.ts"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;

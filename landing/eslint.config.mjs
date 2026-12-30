// eslint.config.js
import nextPlugin from "@next/eslint-plugin-next";
import prettierPlugin from "eslint-plugin-prettier";
import eslintConfigPrettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";
import pluginReact from "eslint-plugin-react";
import pluginReactHooks from "eslint-plugin-react-hooks";
import unusedImports from "eslint-plugin-unused-imports";

export default [
  {
    ignores: ["node_modules", ".next", "out", "dist", "next-env.d.ts"],
  },

  ...tseslint.configs.recommended,

  pluginReact.configs.flat.recommended,
  {
    settings: {
      react: {
        version: "detect",
      },
    },
  },

  pluginReactHooks.configs["recommended-latest"],

  eslintConfigPrettier,

  {
    files: ["**/*.{js,jsx,ts,tsx}"],

    plugins: {
      "@next/next": nextPlugin,
      prettier: prettierPlugin,
      "unused-imports": unusedImports,
    },

    languageOptions: {
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },

    rules: {
      ...nextPlugin.configs["core-web-vitals"].rules,

      // Prettier
      "prettier/prettier": "error",

      // TS
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        { vars: "all", varsIgnorePattern: "^_", args: "after-used", argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-non-null-asserted-optional-chain": ["warn"],
      "@typescript-eslint/no-explicit-any": "off",

      // React
      "react/react-in-jsx-scope": "off", // Not needed with modern React
      "react/prop-types": ["warn"],
    },
  },
];

import { defineConfig } from "vitest/config";

// JSX in tests (tests/*.test.tsx) without importing React, as Next does.
export default defineConfig({ esbuild: { jsx: "automatic" } });

import {fileURLToPath} from "node:url";
import {defineConfig} from "vitest/config";

// The benchmarks of redrawing, run with npm run bench, apart from the tests.
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["*.spec.js"],
    testTimeout: 600000,
  },
  root: fileURLToPath(new URL(".", import.meta.url)),
});

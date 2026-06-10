import { build } from "esbuild";
import { mkdir } from "node:fs/promises";

await mkdir("dist/content", { recursive: true });
await mkdir("dist/background", { recursive: true });

await build({
  entryPoints: ["src/content/contentScript.ts"],
  bundle: true,
  format: "iife",
  target: "chrome116",
  platform: "browser",
  sourcemap: true,
  outfile: "dist/content/contentScript.js",
  logLevel: "info",
  define: {
    "process.env.NODE_ENV": '"production"'
  }
});

await build({
  entryPoints: ["src/background/serviceWorker.ts"],
  bundle: true,
  format: "esm",
  target: "chrome116",
  platform: "browser",
  sourcemap: true,
  outfile: "dist/background/serviceWorker.js",
  logLevel: "info",
  define: {
    "process.env.NODE_ENV": '"production"'
  }
});

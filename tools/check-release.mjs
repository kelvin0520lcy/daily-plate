import { readFileSync } from "node:fs";

// Check Metro's generated release map locally. Never upload a source map.
// This checks module inclusion only. Check the APK signature and manifest separately.
const path =
  process.argv[2] ??
  "apps/mobile/android/app/build/generated/sourcemaps/react/release/index.android.bundle.map";
const { sources } = JSON.parse(readFileSync(path === "-" ? 0 : path, "utf8"));
if (!Array.isArray(sources) || !sources.every((s) => typeof s === "string"))
  throw Error("Expected a Metro release source map.");
const files = sources.map(
  (s) => "/" + s.replaceAll("\\", "/").replace(/^\/+/, ""),
);
for (const entry of [
  "/node_modules/expo-router/entry.js",
  "/apps/mobile/app/index.tsx",
  "/apps/mobile/src/features/capture/camera/MealCamera.tsx",
]) {
  if (!files.some((file) => file.endsWith(entry)))
    throw Error("Missing release module " + entry);
}
// See docs/releases/build-28.md. A new import needs dependency review before shipping.
const blocked =
  /\/node_modules\/(css-select|css-what|domutils|node-forge|minimatch|glob)\//;
for (const file of files) {
  if (blocked.test(file))
    throw Error("Review bundled dependency " + blocked.exec(file)[1]);
  if (
    !file.includes("/node_modules/") &&
    (/^\/private\//.test(file) ||
      /\/(?:eval|test|__tests__|__fixtures__)\//.test(file) ||
      /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file))
  )
    throw Error("Test or private module included in release.");
}
console.log(
  "Android release module checks passed for " + files.length + " sources.",
);

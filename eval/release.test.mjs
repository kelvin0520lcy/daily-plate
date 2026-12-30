import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("release check requires normal entry points and rejects fixtures or parser imports", () => {
  const files = [
    "node_modules/expo-router/entry.js",
    "apps/mobile/app/index.tsx",
    "apps/mobile/src/features/capture/camera/MealCamera.tsx",
  ];
  const run = (sources) =>
    spawnSync(process.execPath, ["tools/check-release.mjs", "-"], {
      encoding: "utf8",
      input: JSON.stringify({ sources }),
    });
  const good = run([
    ...files,
    "/node_modules/react-native/src/private/setup/foo.js",
  ]);
  assert.equal(good.status, 0, good.stderr);
  assert.match(run([]).stderr, /Missing release/);
  for (const name of [
    "/private/fixtures.json",
    "apps/mobile/test/foo.ts",
    "apps/mobile/a.test.ts",
    "node_modules/css-select/a.js",
    "node_modules\\x\\node_modules\\domutils\\index.js",
  ]) {
    const result = run([...files, name]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /private module|bundled dependency/);
  }
});

import { Resvg } from "@resvg/resvg-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { mark } from "./brand.mjs";
import { edges, names, sticker } from "./stickers.mjs";

const out = new URL("../apps/mobile/assets/", import.meta.url);
mkdirSync(new URL("stickers/", out), { recursive: true });
for (const [name, adaptive] of [
  ["daily-plate", false],
  ["foreground", true],
]) {
  const png = new Resvg(mark(adaptive)).render().asPng();
  writeFileSync(new URL(name + ".png", out), png);
}
for (const name of names)
  for (const [suffix, edge] of Object.entries(edges))
    writeFileSync(
      new URL("stickers/" + name + suffix + ".png", out),
      sticker(name, edge),
    );

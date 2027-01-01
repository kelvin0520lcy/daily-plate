import { readFileSync, readdirSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const art = new URL("./stickers/", import.meta.url);
export const names = readdirSync(art).map((file) => file.slice(0, -4));
/** The paper edge around each food, light and then dark. */
export const edges = { "": "#FFFFFF", "-dark": "#B9C6BF" };

/** Our own drawing of a food, cut out of paper with a thin edge. */
export function sticker(name, edge) {
  const svg = readFileSync(new URL(name + ".svg", art), "utf8");
  const drawing = svg.slice(svg.indexOf(">") + 1, svg.lastIndexOf("</svg>"));
  // 88 points at most on screen, at three pixels a point.
  return new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="264" height="264" viewBox="-14 -12 228 228">
<filter id="cut" x="-20%" y="-20%" width="140%" height="140%">
<feMorphology in="SourceAlpha" operator="dilate" radius="7.5" result="a"/>
<feGaussianBlur in="a" stdDeviation="2.4" result="b"/>
<feComponentTransfer in="b" result="c"><feFuncA type="linear" slope="7" intercept="-3"/></feComponentTransfer>
<feFlood flood-color="${edge}"/><feComposite in2="c" operator="in" result="d"/>
<feDropShadow in="d" dx="0" dy="3" stdDeviation="3" flood-color="#1E283C" flood-opacity=".32" result="e"/>
<feMerge><feMergeNode in="e"/><feMergeNode in="d"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter><g filter="url(#cut)">${drawing}</g></svg>`,
  )
    .render()
    .asPng();
}

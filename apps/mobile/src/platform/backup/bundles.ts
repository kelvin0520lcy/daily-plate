import { z } from "zod";
import type { Connection } from "../storage/database";
import { photoSize, readPhoto, type Hash } from "../storage/photos";
import { digest } from "./outline";
import { checkImage } from "./portable";

/** Photos sealed together. A bundle never changes once it is written. */
export const bundleSchema = z.strictObject({
  id: z.uuid(),
  size: z.int().positive(),
  photos: z.array(digest).min(1),
});
export type Bundle = z.infer<typeof bundleSchema>;
const body = z.strictObject({
  format: z.literal(1),
  owner: z.string(),
  id: z.uuid(),
  photos: z.array(z.strictObject({ digest, jpeg: z.string().max(130000) })),
});

/**
 * Cover every photo with bundles, reusing full ones. A bundle holding a deleted
 * photo is replaced. Small bundles are only rewritten when there is something to
 * add, so a new meal uploads one bundle rather than the whole diary.
 */
export function pack(
  db: Connection,
  photos: Set<string>,
  existing: Bundle[],
  target: number,
  newId: () => string,
) {
  const loose = new Set(photos);
  const kept: Bundle[] = [],
    small: Bundle[] = [];
  for (const bundle of existing) {
    if (!bundle.photos.every((p) => loose.has(p))) continue;
    for (const p of bundle.photos) loose.delete(p);
    (bundle.size * 2 >= target ? kept : small).push(bundle);
  }
  if (!loose.size) return { bundles: [...kept, ...small], fresh: [] };
  const fresh: Bundle[] = [];
  for (const p of [...small.flatMap((b) => b.photos), ...loose]) {
    const size = photoSize(db, p);
    const last = fresh.at(-1);
    if (last && last.size + size <= target) {
      last.photos.push(p);
      last.size += size;
    } else fresh.push({ id: newId(), size, photos: [p] });
  }
  return { bundles: [...kept, ...fresh], fresh };
}
export function covers(bundles: Bundle[], photos: Set<string>) {
  const held = new Set(bundles.flatMap((b) => b.photos));
  return [...photos].every((p) => held.has(p));
}
export function writeBundle(db: Connection, bundle: Bundle, owner: string) {
  return JSON.stringify({
    format: 1,
    owner,
    id: bundle.id,
    photos: bundle.photos.map((p) => ({ digest: p, jpeg: readPhoto(db, p) })),
  });
}
/** Returns checked photos. The list itself comes from an authenticated outline. */
export async function readBundle(
  text: string,
  bundle: Bundle,
  owner: string,
  hash: Hash,
) {
  const data = body.parse(JSON.parse(text));
  if (
    data.owner !== owner ||
    data.id !== bundle.id ||
    data.photos.length !== bundle.photos.length
  )
    throw Error("Wrong photo bundle");
  for (const [i, photo] of data.photos.entries()) {
    if (
      photo.digest !== bundle.photos[i] ||
      (await hash(photo.jpeg)) !== photo.digest
    )
      throw Error("Altered photo");
    checkImage(photo.jpeg);
  }
  return data.photos;
}

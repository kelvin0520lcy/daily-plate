import { OpenFailure } from "./failure";
import { mealSchema, photoLabels } from "./schema";
import {
  type Nutrient,
  type Snapshot,
  type Values,
  keys,
  sameBarcodes,
} from "@diary/core";
import {
  type Diary,
  type Meal,
  preview,
  StaleMeal,
} from "../../features/diary/model";

// Shared subset of Expo SQLite and the host SQLite adapter used in tests.
type Params = (number | string)[];
export interface Connection {
  execSync(sql: string): void;
  runSync(sql: string, ...params: Params): { changes: number };
  getFirstSync<T>(sql: string, ...params: Params): T | null;
  getAllSync<T>(sql: string, ...params: Params): T[];
}
const migrations = [
  `
 CREATE TABLE meals (
 id TEXT PRIMARY KEY NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
 day TEXT NOT NULL, createdAt TEXT NOT NULL, zone TEXT NOT NULL);
 CREATE INDEX meals_day ON meals(day,createdAt);
 CREATE TABLE meal_items (
 meal TEXT NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
 position INTEGER NOT NULL, name TEXT NOT NULL,
 basis REAL NOT NULL CHECK(basis>0), amount REAL NOT NULL CHECK(amount>0),
 PRIMARY KEY(meal,position));
 CREATE TABLE nutrient_snapshots (
 meal TEXT NOT NULL, position INTEGER NOT NULL, nutrient TEXT NOT NULL,
 original REAL NOT NULL CHECK(original>=0), scaled REAL NOT NULL CHECK(scaled>=0),
 PRIMARY KEY(meal,position,nutrient),
 FOREIGN KEY(meal,position) REFERENCES meal_items(meal,position) ON DELETE CASCADE);
 CREATE TABLE operation_receipts (operation TEXT PRIMARY KEY NOT NULL);
`,
  `
ALTER TABLE meals ADD COLUMN details TEXT NOT NULL DEFAULT '{}';
ALTER TABLE meal_items ADD COLUMN provenance TEXT NOT NULL DEFAULT '{}';
CREATE TABLE saved_orders (
 id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0), payload TEXT NOT NULL,
 PRIMARY KEY (id,version));
CREATE TABLE goals (day TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL);
`,
  `-- Version 3 guards older clients from the estimated purchase kind in details JSON.
SELECT 1;`,
  `CREATE TABLE meal_photos(meal TEXT PRIMARY KEY REFERENCES meals(id) ON DELETE CASCADE, jpeg TEXT NOT NULL);
CREATE TABLE order_photos(id TEXT PRIMARY KEY, version INTEGER NOT NULL, jpeg TEXT NOT NULL, FOREIGN KEY(id,version) REFERENCES saved_orders(id,version) ON DELETE CASCADE);`,
  `ALTER TABLE meal_photos ADD COLUMN caption TEXT;`,
  `CREATE TABLE sync_state (id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,epoch INTEGER NOT NULL,base TEXT,pending TEXT);`,
  `ALTER TABLE meal_photos ADD COLUMN labels TEXT;`,
  `CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);`,
  `CREATE TABLE unfinished_meal (id INTEGER PRIMARY KEY CHECK(id=1), until INTEGER NOT NULL, payload TEXT NOT NULL);`,
  `-- Digests name a photo so sync and large backups can handle records without photo bytes.
ALTER TABLE meal_photos ADD COLUMN digest TEXT;
ALTER TABLE order_photos ADD COLUMN digest TEXT;
CREATE INDEX meal_photos_digest ON meal_photos(digest);
CREATE INDEX order_photos_digest ON order_photos(digest);
-- Holds received photos until one transaction moves them into the diary.
CREATE TABLE photo_inbox (digest TEXT PRIMARY KEY NOT NULL, jpeg TEXT NOT NULL);
ALTER TABLE sync_state ADD COLUMN parts TEXT;`,
  `-- Version 11 guards older clients from meal names and recipe marks in details JSON.
SELECT 1;`,
  `-- Version 12 guards older clients from the mark on cleared goals.
SELECT 1;`,
  `-- Version 13 guards older clients from meal kinds in details JSON.
SELECT 1;`,
  `CREATE TABLE person (id INTEGER PRIMARY KEY CHECK(id=1), name TEXT NOT NULL DEFAULT '', greeted TEXT NOT NULL DEFAULT '');`,
  `-- Version 15 guards older clients from the mark on meals logged from memory.
SELECT 1;`,
];

// One keyed connection owns every statement. Never yield inside the transaction.
export function transaction(db: Connection, write: () => void) {
  db.execSync("BEGIN EXCLUSIVE");
  try {
    write();
    db.execSync("COMMIT");
  } catch (error) {
    db.execSync("ROLLBACK");
    throw error;
  }
}
export function migrate(db: Connection, target = migrations.length) {
  db.execSync("PRAGMA foreign_keys=ON");
  const version = db.getFirstSync<{ user_version: number }>(
    "PRAGMA user_version",
  )!.user_version;
  if (version > target) throw new OpenFailure("newer");
  if (version === target) return;
  transaction(db, () => {
    for (let i = version; i < target; i++) {
      db.execSync(migrations[i]!);
      db.execSync("PRAGMA user_version=" + (i + 1));
    }
  });
}

type Details = Pick<
  Meal,
  "purchase" | "stall" | "caption" | "recipe" | "kind" | "memory"
>;
interface Row extends Omit<Meal, "items"> {
  details: string;
  provenance: string;
  position: number;
  name: string;
  basis: number;
  amount: number;
  nutrient: Nutrient;
  original: number;
  scaled: number;
}
export function checkPhoto(photo: string) {
  if (photo.length > 130000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))
    throw Error("Invalid thumbnail");
}
function assemble(rows: Row[]) {
  const meals = new Map<string, Meal>();
  for (const row of rows) {
    const {
      id,
      revision,
      day,
      createdAt,
      zone,
      position,
      name,
      basis,
      amount,
      nutrient,
      original,
      scaled,
    } = row;
    let meal = meals.get(id);
    if (!meal) {
      meal = {
        id,
        revision,
        day,
        createdAt,
        zone,
        ...(JSON.parse(row.details) as Details),
        items: [],
      };
      meals.set(id, meal);
    }
    const item: Snapshot = meal.items[position] ?? {
      name,
      basis,
      amount,
      ...JSON.parse(row.provenance),
      values: {},
      scaled: {},
    };
    item.values[nutrient] = original;
    item.scaled[nutrient] = scaled;
    meal.items[position] = item;
  }
  return meals;
}

export function list(
  db: Connection,
  day: string,
  photos = true,
  only?: string,
) {
  return readMeals(
    db,
    photos,
    only ? "m.day=? AND m.id=?" : "m.day=?",
    only ? [day, only] : [day],
  );
}
const recentWithPhotos = `m.id IN (
  SELECT m.id FROM meals m JOIN meal_photos p ON p.meal=m.id
  ORDER BY m.createdAt DESC,m.id LIMIT 24
)`;
function readMeals(
  db: Connection,
  photos: boolean,
  condition: "m.day=? AND m.id=?" | "m.day=?" | typeof recentWithPhotos,
  params: string[],
) {
  const rows = db.getAllSync<Row>(
    `SELECT m.*,i.position,i.provenance,i.name,i.basis,i.amount,n.nutrient,n.original,n.scaled
 FROM meals m JOIN meal_items i ON m.id=i.meal
 JOIN nutrient_snapshots n ON n.meal=m.id AND n.position=i.position
 WHERE ${condition} ORDER BY m.createdAt DESC,m.id,i.position`,
    ...params,
  );
  const meals = assemble(rows);
  if (photos && meals.size) {
    const images = db.getAllSync<{
      meal: string;
      jpeg: string;
      caption: string | null;
      labels: string | null;
    }>(
      `SELECT p.meal,p.jpeg,p.caption,p.labels FROM meal_photos p JOIN meals m ON m.id=p.meal WHERE ${condition}`,
      ...params,
    );
    for (const row of images) {
      const meal = meals.get(row.meal);
      if (!meal) continue;
      meal.photo = row.jpeg;
      if (row.labels) meal.labels = photoLabels.parse(JSON.parse(row.labels));
      if (row.caption) meal.caption = row.caption;
    }
  }
  return [...meals.values()];
}

export function repository(db: Connection): Diary {
  function once(operation: string, write: () => void) {
    transaction(db, () => {
      if (
        db.runSync(
          "INSERT OR IGNORE INTO operation_receipts VALUES (?)",
          operation,
        ).changes
      )
        write();
    });
  }
  return {
    unfinished: {
      read: () =>
        db.getFirstSync<{ text: string; until: number }>(
          "SELECT payload AS text,until FROM unfinished_meal WHERE id=1",
        ) ?? undefined,
      write(text, until) {
        db.runSync(
          "INSERT INTO unfinished_meal(id,until,payload) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET until=excluded.until,payload=excluded.payload",
          until,
          text,
        );
      },
      clear() {
        db.runSync("DELETE FROM unfinished_meal");
      },
    },
    list(day, photos = true) {
      const meals = list(db, day, photos);
      if (photos) return meals;
      // The name of a photo meal is stored beside its photo.
      const names = new Map(
        db
          .getAllSync<{ meal: string; caption: string }>(
            "SELECT p.meal,p.caption FROM meal_photos p JOIN meals m ON m.id=p.meal WHERE m.day=? AND p.caption<>''",
            day,
          )
          .map(({ meal, caption }) => [meal, caption]),
      );
      return meals.map((meal) => {
        const caption = names.get(meal.id);
        return caption ? { ...meal, caption } : meal;
      });
    },
    // Limit meals before joining. A row limit here would truncate nutrients.
    recentEntries: () => [
      ...assemble(
        db.getAllSync<Row>(
          `WITH recent AS (
         SELECT m.* FROM meals m WHERE NOT EXISTS
           (SELECT 1 FROM meal_photos p WHERE p.meal=m.id)
         ORDER BY m.createdAt DESC,m.id LIMIT 24
       )
       SELECT m.*,i.position,i.provenance,i.name,i.basis,i.amount,n.nutrient,n.original,n.scaled
       FROM recent m JOIN meal_items i ON m.id=i.meal
       JOIN nutrient_snapshots n ON n.meal=m.id AND n.position=i.position
       ORDER BY m.createdAt DESC,m.id,i.position`,
        ),
      ).values(),
    ],
    recentPhotos: () =>
      readMeals(db, true, recentWithPhotos, [])
        .filter((m, i, all) => all.findIndex((a) => a.photo === m.photo) === i)
        .slice(0, 12),
    packaged(barcode) {
      const codes = sameBarcodes(barcode);
      const item = db.getFirstSync<{
        meal: string;
        position: number;
        name: string;
        basis: number;
        amount: number;
      }>(
        `SELECT i.meal,i.position,i.name,i.basis,i.amount
         FROM meal_items i JOIN meals m ON m.id=i.meal
         WHERE ${codes.map(() => "instr(i.provenance,?)").join(" OR ")}
         ORDER BY m.createdAt DESC,m.id,i.position LIMIT 1`,
        ...codes.map((code) => '"barcode":' + JSON.stringify(code)),
      );
      if (!item) return undefined;
      const values: Values = {};
      for (const row of db.getAllSync<{ nutrient: Nutrient; original: number }>(
        "SELECT nutrient,original FROM nutrient_snapshots WHERE meal=? AND position=?",
        item.meal,
        item.position,
      ))
        values[row.nutrient] = row.original;
      const { name, basis, amount } = item;
      return { barcode, name, basis, amount, values };
    },
    save({
      operation,
      id,
      revision,
      day,
      createdAt,
      zone,
      foods,
      purchase,
      stall,
      photo,
      caption,
      labels,
      recipe,
      kind,
      memory,
    }) {
      once(operation, () => {
        const items = preview(day, foods);
        const title = caption?.trim().slice(0, 100) || undefined;
        // With a photo the caption is stored beside it, not in the records.
        const details = {
          purchase,
          stall,
          caption: photo ? undefined : title,
          recipe,
          kind,
          memory,
        };
        mealSchema.parse({
          id,
          revision: revision + 1,
          day,
          zone,
          createdAt,
          items,
          ...details,
        });
        if (revision === 0) {
          db.runSync(
            "INSERT INTO meals(id,revision,day,createdAt,zone) VALUES (?,1,?,?,?)",
            id,
            day,
            createdAt,
            zone,
          );
        } else {
          if (
            !db.runSync(
              "UPDATE meals SET revision=revision+1,day=? WHERE id=? AND revision=?",
              day,
              id,
              revision,
            ).changes
          )
            throw new StaleMeal();
          db.runSync("DELETE FROM meal_items WHERE meal=?", id);
        }
        writeDetails(db, { id, items, ...details });
        db.runSync("DELETE FROM meal_photos WHERE meal=?", id);
        if (photo) {
          checkPhoto(photo);
          db.runSync(
            "INSERT INTO meal_photos(meal,jpeg,caption) VALUES (?,?,?)",
            id,
            photo,
            title ?? "",
          );
          if (labels) {
            if (labels.length !== items.length)
              throw Error("Mismatched labels");
            db.runSync(
              "UPDATE meal_photos SET labels=? WHERE meal=?",
              JSON.stringify(photoLabels.parse(labels)),
              id,
            );
          }
        }
      });
    },
    remove(operation, id, revision) {
      once(operation, () => {
        if (
          !db.runSync(
            "DELETE FROM meals WHERE id=? AND revision=?",
            id,
            revision,
          ).changes
        )
          throw new StaleMeal();
      });
    },
  };
}

export function writeDetails(
  db: Connection,
  {
    id,
    items,
    purchase,
    stall,
    caption,
    recipe,
    kind,
    memory,
  }: Details & Pick<Meal, "id" | "items">,
) {
  db.runSync(
    "UPDATE meals SET details=? WHERE id=?",
    JSON.stringify({ purchase, stall, caption, recipe, kind, memory }),
    id,
  );
  items.forEach((item, index) => {
    db.runSync(
      "INSERT INTO meal_items(meal,position,name,basis,amount,provenance) VALUES (?,?,?,?,?,?)",
      id,
      index,
      item.name,
      item.basis,
      item.amount,
      JSON.stringify({
        barcode: item.barcode,
        source: item.source,
        batch: item.batch,
      }),
    );
    for (const key of keys) {
      if (item.values[key] !== undefined)
        db.runSync(
          "INSERT INTO nutrient_snapshots(meal,position,nutrient,original,scaled) VALUES (?,?,?,?,?)",
          id,
          index,
          key,
          item.values[key],
          item.scaled[key]!,
        );
    }
  });
}

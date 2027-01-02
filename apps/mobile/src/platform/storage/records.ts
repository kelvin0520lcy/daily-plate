import {
  goalsOn,
  type Goals,
  type Order,
  type Profile,
  tidyName,
} from "@diary/core";
import type { Library, PersonStore, ProfileStore, Targets } from "../../book";
import { type Connection, transaction, checkPhoto } from "./database";
import { goalSchema, orderSchema, profileSchema } from "./schema";
function unpack<T>(row: { payload: string }): T {
  return JSON.parse(row.payload);
}
export function orders(db: Connection): Order[] {
  return db
    .getAllSync<{ payload: string }>(
      "SELECT payload FROM saved_orders ORDER BY id,version",
    )
    .map(unpack<Order>);
}
export function library(db: Connection): Library {
  function current(id: string) {
    return db.getFirstSync<{ v: number }>(
      "SELECT coalesce(max(version),0) v FROM saved_orders WHERE id=?",
      id,
    )!.v;
  }
  return {
    list: (includePhotos = true, limit) =>
      db
        .getAllSync<{ payload: string; jpeg?: string | null }>(
          `SELECT s.payload ${includePhotos ? ",p.jpeg" : ""} FROM saved_orders s
        JOIN (SELECT id,max(version) version FROM saved_orders GROUP BY id) USING(id,version)
        ${includePhotos ? "LEFT JOIN order_photos p ON p.id=s.id AND p.version=s.version" : ""}
        ORDER BY s.rowid DESC LIMIT ?`,
          limit ?? -1,
        )
        .map((row) => {
          const o = unpack<Order>(row);
          return row.jpeg ? { ...o, photo: row.jpeg } : o;
        }),
    save(value) {
      const { photo, ...data } = value;
      const order = orderSchema.parse(data);
      transaction(db, () => {
        if (current(order.id) !== order.version - 1)
          throw Error("Saved meal changed. Reopen it to try again.");
        db.runSync(
          "INSERT INTO saved_orders VALUES (?,?,?)",
          order.id,
          order.version,
          JSON.stringify(order),
        );
        db.runSync("DELETE FROM order_photos WHERE id=?", order.id);
        if (photo) {
          checkPhoto(photo);
          db.runSync(
            "INSERT INTO order_photos(id,version,jpeg) VALUES(?,?,?)",
            order.id,
            order.version,
            photo,
          );
        }
      });
    },
    remove(id, version) {
      transaction(db, () => {
        if (current(id) !== version) throw Error("Saved meal changed.");
        db.runSync("DELETE FROM saved_orders WHERE id=?", id);
      });
    },
  };
}
export function targets(db: Connection): Targets {
  const history = () =>
    db
      .getAllSync<{ payload: string }>(
        "SELECT payload FROM goals ORDER BY day DESC",
      )
      .map(unpack<Goals>);
  return {
    effective: (day) => goalsOn(day, history()),
    lookup() {
      const saved = history();
      return (day) => goalsOn(day, saved);
    },
    set(input) {
      const goal = goalSchema.parse(input);
      db.runSync(
        "INSERT INTO goals VALUES (?,?) ON CONFLICT(day) DO UPDATE SET payload=excluded.payload",
        goal.day,
        JSON.stringify(goal),
      );
    },
    history,
  };
}
export function profileStore(db: Connection): ProfileStore {
  return {
    read() {
      const row = db.getFirstSync<{ payload: string }>(
        "SELECT payload FROM profile WHERE id=1",
      );
      return row ? unpack<Profile>(row) : undefined;
    },
    save(input) {
      db.runSync(
        "INSERT INTO profile VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
        JSON.stringify(profileSchema.parse(input)),
      );
    },
    remove() {
      db.runSync("DELETE FROM profile");
    },
  };
}
export function personStore(db: Connection): PersonStore {
  const read = (column: "name" | "greeted") =>
    db.getFirstSync<{ value: string }>(
      `SELECT ${column} AS value FROM person WHERE id=1`,
    )?.value || undefined;
  return {
    name: () => read("name"),
    rename(name) {
      // Today may have greeted nobody in particular already. One statement, so a name is never
      // saved without its greeting.
      db.runSync(
        "INSERT INTO person(id,name) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,greeted=CASE excluded.name WHEN '' THEN greeted ELSE '' END",
        tidyName(name),
      );
    },
    greeted: () => read("greeted"),
    greet: (day) =>
      void db.runSync(
        "INSERT INTO person(id,greeted) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET greeted=excluded.greeted",
        day,
      ),
  };
}

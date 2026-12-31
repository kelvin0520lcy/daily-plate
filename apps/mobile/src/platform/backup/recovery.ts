import {
  checkPhoto,
  list,
  transaction,
  writeDetails,
  type Connection,
} from "../storage/database";
import { generation } from "./portable";
import { mealSchema } from "../storage/schema";

type Candidate = {
  id: string;
  day: string;
  revision: number;
  createdAt: string;
  photo: number;
};
function candidates(source: Connection, target: Connection) {
  const known = new Set(
    target
      .getAllSync<{ id: string }>(
        "SELECT id FROM meals UNION SELECT substr(operation,6) AS id FROM operation_receipts WHERE operation LIKE 'copy:%'",
      )
      .map((row) => row.id),
  );
  return source
    .getAllSync<Candidate>(
      "SELECT m.id,m.day,m.revision,m.createdAt,p.meal IS NOT NULL AS photo FROM meals m LEFT JOIN meal_photos p ON m.id=p.meal ORDER BY m.day,m.id",
    )
    .filter((m) => !known.has(m.id));
}

// Keep only the manifest between review and confirmation. Load one photo at a time.
export function reviewDevice(source: Connection, target: Connection) {
  const rows = candidates(source, target),
    revision = generation(target);
  let used = false;
  return {
    count: rows.length,
    from: rows[0]?.day,
    to: rows.at(-1)?.day,
    photos: rows.filter((r) => r.photo).length,
    apply(current: Connection) {
      if (used || generation(target) !== revision)
        throw Error("Expired review");
      used = true;
      transaction(target, () => {
        if (
          JSON.stringify(candidates(current, target)) !== JSON.stringify(rows)
        )
          throw Error("Device meals changed");
        for (const row of rows) {
          const meal = list(current, row.day, true, row.id)[0];
          if (!meal || meal.id.length > 123) throw Error("Invalid meal");
          const { photo, labels, ...data } = meal;
          const { caption } = meal;
          if (photo) delete data.caption;
          mealSchema.parse(data);
          target.runSync(
            "INSERT INTO meals(id,revision,day,createdAt,zone) VALUES(?,?,?,?,?)",
            meal.id,
            meal.revision,
            meal.day,
            meal.createdAt,
            meal.zone,
          );
          writeDetails(target, data);
          if (photo) {
            checkPhoto(photo);
            target.runSync(
              "INSERT INTO meal_photos(meal,jpeg,caption) VALUES (?,?,?)",
              meal.id,
              photo,
              caption ?? "",
            );
            if (labels)
              target.runSync(
                "UPDATE meal_photos SET labels=? WHERE meal=?",
                JSON.stringify(labels),
                meal.id,
              );
          }
          target.runSync(
            "INSERT INTO operation_receipts(operation) VALUES (?)",
            "copy:" + meal.id,
          );
        }
      });
    },
  };
}

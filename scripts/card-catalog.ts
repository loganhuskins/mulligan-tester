// Read an uncompressed MTGJSON AtomicCards file on stdin. Keep only play facts.
import { readFileSync } from "node:fs";
import { z } from "zod";
import { front, infoSchema, type Catalog } from "../src/features/practice/card-info.ts";

const faceSchema = z.object({
  type: z.string(),
  colors: z.array(z.string()),
  colorIdentity: z.array(z.string()),
  manaCost: z.string().optional(),
});
const input = z
  .object({ data: z.record(z.string(), z.unknown()) })
  .parse(JSON.parse(readFileSync(0, "utf8")));
const entries: Catalog = {};
for (const [name, faces] of Object.entries(input.data)) {
  const [face] = z.array(faceSchema).parse(faces);
  if (!face) continue;
  const info = infoSchema.parse({
    type: face.type.split(" — ")[0],
    cost: face.manaCost ?? "",
    colors: (face.colors.length ? face.colors : face.colorIdentity).join(""),
  });
  Object.defineProperty(entries, front(name), {
    value: info,
    enumerable: true,
    configurable: true,
  });
}
console.log(JSON.stringify(entries));

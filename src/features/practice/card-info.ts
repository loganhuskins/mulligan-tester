import { z } from "zod";

export const infoSchema = z.object({
  cost: z.string().max(120),
  type: z.string().max(180),
  colors: z.string().max(8),
});
export type CardInfo = z.infer<typeof infoSchema>;
export type Catalog = Record<string, CardInfo>;

export function front(name: string) {
  return (name.split("//")[0] ?? name).trim().replaceAll("’", "'").toLowerCase();
}

export function getCardInfo(name: string, catalog: Catalog) {
  const key = front(name);
  return Object.hasOwn(catalog, key) ? catalog[key] : undefined;
}

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Immutable setup and deals keep old runs reproducible after changes to the dealer.
export const runs = sqliteTable("runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  source: integer("source"),
  setup: text("setup").notNull(),
  hands: text("hands").notNull(),
  choices: text("choices").notNull().default("[]"),
  revision: integer("revision").notNull().default(0),
  kept: integer("kept").notNull().default(0),
  created: integer("created").notNull(),
  updated: integer("updated").notNull(),
});

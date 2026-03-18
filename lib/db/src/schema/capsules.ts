import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const capsulesTable = pgTable("capsules", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  unlockDate: timestamp("unlock_date", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  isOpened: boolean("is_opened").notNull().default(false),
  mood: text("mood"),
});

export type Capsule = typeof capsulesTable.$inferSelect;

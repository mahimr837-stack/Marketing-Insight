import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const friendMessagesTable = pgTable("friend_messages", {
  id: text("id").primaryKey(),
  senderId: integer("sender_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  receiverId: integer("receiver_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  unlockDate: timestamp("unlock_date", { withTimezone: true }).notNull(),
  isOpened: boolean("is_opened").notNull().default(false),
  isNew: boolean("is_new").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FriendMessage = typeof friendMessagesTable.$inferSelect;

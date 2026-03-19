import { Router, type IRouter } from "express";
import { db, friendMessagesTable, usersTable, friendshipsTable, pushTokensTable } from "@workspace/db";
import { eq, and, or } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { sendPushNotification } from "../lib/notifications";

const router: IRouter = Router();

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substring(2, 11);
}

router.get("/friend-messages", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const messages = await db
    .select({
      id: friendMessagesTable.id,
      senderId: friendMessagesTable.senderId,
      senderUsername: usersTable.username,
      message: friendMessagesTable.message,
      unlockDate: friendMessagesTable.unlockDate,
      isOpened: friendMessagesTable.isOpened,
      isNew: friendMessagesTable.isNew,
      createdAt: friendMessagesTable.createdAt,
    })
    .from(friendMessagesTable)
    .innerJoin(usersTable, eq(usersTable.id, friendMessagesTable.senderId))
    .where(eq(friendMessagesTable.receiverId, req.userId!));

  await db
    .update(friendMessagesTable)
    .set({ isNew: false })
    .where(and(eq(friendMessagesTable.receiverId, req.userId!), eq(friendMessagesTable.isNew, true)));

  res.json(
    messages.map((m) => ({
      id: m.id,
      senderUsername: m.senderUsername,
      senderId: m.senderId,
      message: m.isOpened ? m.message : null,
      unlockDate: m.unlockDate.toISOString(),
      isOpened: m.isOpened,
      isNew: m.isNew,
      createdAt: m.createdAt.toISOString(),
    }))
  );
});

router.get("/friend-messages/has-new", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const messages = await db
    .select({ isNew: friendMessagesTable.isNew })
    .from(friendMessagesTable)
    .where(and(eq(friendMessagesTable.receiverId, req.userId!), eq(friendMessagesTable.isNew, true)));

  res.json({ hasNew: messages.length > 0 });
});

router.post("/friend-messages", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const { toUserId, message, unlockDate } = req.body || {};

  if (!toUserId || !message?.trim() || !unlockDate) {
    res.status(400).json({ error: "toUserId, message, and unlockDate are required" });
    return;
  }

  const [friendship] = await db
    .select()
    .from(friendshipsTable)
    .where(
      and(
        or(
          and(eq(friendshipsTable.requesterId, req.userId!), eq(friendshipsTable.receiverId, Number(toUserId))),
          and(eq(friendshipsTable.requesterId, Number(toUserId)), eq(friendshipsTable.receiverId, req.userId!))
        ),
        eq(friendshipsTable.status, "accepted")
      )
    );

  if (!friendship) {
    res.status(400).json({ error: "You can only message friends" });
    return;
  }

  const [msg] = await db
    .insert(friendMessagesTable)
    .values({
      id: generateId(),
      senderId: req.userId!,
      receiverId: Number(toUserId),
      message: message.trim(),
      unlockDate: new Date(unlockDate),
      isOpened: false,
      isNew: true,
    })
    .returning();

  const receiverTokens = await db
    .select({ token: pushTokensTable.token })
    .from(pushTokensTable)
    .where(eq(pushTokensTable.userId, Number(toUserId)));

  const unlockAt = new Date(unlockDate);
  const formattedDate = unlockAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  await sendPushNotification(
    receiverTokens.map((t) => t.token),
    `${req.username} sealed a message for you — opens ${formattedDate}`,
    "New Sealed Message"
  );

  const [sender] = await db
    .select({ username: usersTable.username })
    .from(usersTable)
    .where(eq(usersTable.id, req.userId!));

  res.status(201).json({
    id: msg.id,
    senderUsername: sender.username,
    senderId: msg.senderId,
    message: null,
    unlockDate: msg.unlockDate.toISOString(),
    isOpened: msg.isOpened,
    isNew: msg.isNew,
    createdAt: msg.createdAt.toISOString(),
  });
});

router.patch("/friend-messages/:id/open", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const msgId = req.params.id;

  const [msg] = await db
    .select()
    .from(friendMessagesTable)
    .where(and(eq(friendMessagesTable.id, msgId), eq(friendMessagesTable.receiverId, req.userId!)));

  if (!msg) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  if (new Date() < msg.unlockDate) {
    res.status(400).json({ error: "This message is still sealed" });
    return;
  }

  const [updated] = await db
    .update(friendMessagesTable)
    .set({ isOpened: true, isNew: false })
    .where(eq(friendMessagesTable.id, msgId))
    .returning();

  const [sender] = await db
    .select({ username: usersTable.username })
    .from(usersTable)
    .where(eq(usersTable.id, updated.senderId));

  res.json({
    id: updated.id,
    senderUsername: sender.username,
    senderId: updated.senderId,
    message: updated.message,
    unlockDate: updated.unlockDate.toISOString(),
    isOpened: updated.isOpened,
    isNew: updated.isNew,
    createdAt: updated.createdAt.toISOString(),
  });
});

export default router;

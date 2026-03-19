import { Router, type IRouter } from "express";
import { db, friendshipsTable, usersTable, pushTokensTable } from "@workspace/db";
import { eq, or, and, ilike, ne } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";
import { sendPushNotification } from "../lib/notifications";

const router: IRouter = Router();

router.get("/friends/search", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q || q.length < 2) {
    res.status(400).json({ error: "Query must be at least 2 characters" });
    return;
  }

  const users = await db
    .select({ userId: usersTable.id, username: usersTable.username })
    .from(usersTable)
    .where(and(ilike(usersTable.username, `%${q}%`), ne(usersTable.id, req.userId!)))
    .limit(20);

  const myFriendships = await db
    .select()
    .from(friendshipsTable)
    .where(
      or(
        eq(friendshipsTable.requesterId, req.userId!),
        eq(friendshipsTable.receiverId, req.userId!)
      )
    );

  const results = users.map((u) => {
    const fs = myFriendships.find(
      (f) => f.requesterId === u.userId || f.receiverId === u.userId
    );
    return {
      userId: u.userId,
      username: u.username,
      isFriend: fs?.status === "accepted",
      requestPending: fs?.status === "pending",
    };
  });

  res.json(results);
});

router.get("/friends/requests", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const requests = await db
    .select({
      id: friendshipsTable.id,
      fromUserId: friendshipsTable.requesterId,
      fromUsername: usersTable.username,
      status: friendshipsTable.status,
      createdAt: friendshipsTable.createdAt,
    })
    .from(friendshipsTable)
    .innerJoin(usersTable, eq(usersTable.id, friendshipsTable.requesterId))
    .where(
      and(
        eq(friendshipsTable.receiverId, req.userId!),
        eq(friendshipsTable.status, "pending")
      )
    );

  res.json(
    requests.map((r) => ({
      id: r.id,
      fromUsername: r.fromUsername,
      fromUserId: r.fromUserId,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    }))
  );
});

router.post("/friends/requests", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const toUserId = Number(req.body?.toUserId);
  if (!toUserId || isNaN(toUserId)) {
    res.status(400).json({ error: "toUserId is required" });
    return;
  }
  if (toUserId === req.userId) {
    res.status(400).json({ error: "Cannot add yourself" });
    return;
  }

  const [target] = await db.select().from(usersTable).where(eq(usersTable.id, toUserId));
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const [existing] = await db
    .select()
    .from(friendshipsTable)
    .where(
      or(
        and(eq(friendshipsTable.requesterId, req.userId!), eq(friendshipsTable.receiverId, toUserId)),
        and(eq(friendshipsTable.requesterId, toUserId), eq(friendshipsTable.receiverId, req.userId!))
      )
    );

  if (existing) {
    res.status(400).json({ error: "Friend request already exists or already friends" });
    return;
  }

  const [fs] = await db
    .insert(friendshipsTable)
    .values({ requesterId: req.userId!, receiverId: toUserId })
    .returning();

  const receiverTokens = await db
    .select({ token: pushTokensTable.token })
    .from(pushTokensTable)
    .where(eq(pushTokensTable.userId, toUserId));

  await sendPushNotification(
    receiverTokens.map((t) => t.token),
    `${req.username} wants to be your friend!`,
    "Time Capsule"
  );

  res.status(201).json({
    id: fs.id,
    fromUsername: req.username!,
    fromUserId: req.userId!,
    status: fs.status,
    createdAt: fs.createdAt.toISOString(),
  });
});

router.patch("/friends/requests/:id/accept", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = Number(req.params.id);

  const [fs] = await db
    .update(friendshipsTable)
    .set({ status: "accepted" })
    .where(
      and(eq(friendshipsTable.id, id), eq(friendshipsTable.receiverId, req.userId!))
    )
    .returning();

  if (!fs) {
    res.status(404).json({ error: "Friend request not found" });
    return;
  }

  const [friend] = await db
    .select({ userId: usersTable.id, username: usersTable.username })
    .from(usersTable)
    .where(eq(usersTable.id, fs.requesterId));

  res.json({ friendshipId: fs.id, username: friend.username, userId: friend.userId });
});

router.get("/friends", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const friendships = await db
    .select({
      id: friendshipsTable.id,
      requesterId: friendshipsTable.requesterId,
      receiverId: friendshipsTable.receiverId,
    })
    .from(friendshipsTable)
    .where(
      and(
        or(
          eq(friendshipsTable.requesterId, req.userId!),
          eq(friendshipsTable.receiverId, req.userId!)
        ),
        eq(friendshipsTable.status, "accepted")
      )
    );

  const friendIds = friendships.map((f) =>
    f.requesterId === req.userId ? f.receiverId : f.requesterId
  );

  if (friendIds.length === 0) {
    res.json([]);
    return;
  }

  const friends = await Promise.all(
    friendships.map(async (f) => {
      const friendUserId = f.requesterId === req.userId ? f.receiverId : f.requesterId;
      const [user] = await db
        .select({ userId: usersTable.id, username: usersTable.username })
        .from(usersTable)
        .where(eq(usersTable.id, friendUserId));
      return { friendshipId: f.id, username: user.username, userId: user.userId };
    })
  );

  res.json(friends);
});

export default router;

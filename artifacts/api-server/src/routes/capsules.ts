import { Router, type IRouter } from "express";
import { db, capsulesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreateCapsuleBody, UpdateCapsuleBody } from "@workspace/api-zod";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/capsules", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const capsules = await db
    .select()
    .from(capsulesTable)
    .where(eq(capsulesTable.userId, req.userId!));

  const mapped = capsules.map((c) => ({
    id: c.id,
    title: c.title,
    message: c.message,
    unlockDate: c.unlockDate.toISOString(),
    createdAt: c.createdAt.toISOString(),
    isOpened: c.isOpened,
    mood: c.mood ?? null,
  }));

  res.json(mapped);
});

router.post("/capsules", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const parsed = CreateCapsuleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { id, title, message, unlockDate, mood } = parsed.data;

  const [capsule] = await db
    .insert(capsulesTable)
    .values({
      id,
      userId: req.userId!,
      title,
      message,
      unlockDate: new Date(unlockDate),
      mood: mood ?? null,
      isOpened: false,
    })
    .returning();

  res.status(201).json({
    id: capsule.id,
    title: capsule.title,
    message: capsule.message,
    unlockDate: capsule.unlockDate.toISOString(),
    createdAt: capsule.createdAt.toISOString(),
    isOpened: capsule.isOpened,
    mood: capsule.mood ?? null,
  });
});

router.patch("/capsules/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const capsuleId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const parsed = UpdateCapsuleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [capsule] = await db
    .update(capsulesTable)
    .set({ isOpened: parsed.data.isOpened })
    .where(and(eq(capsulesTable.id, capsuleId), eq(capsulesTable.userId, req.userId!)))
    .returning();

  if (!capsule) {
    res.status(404).json({ error: "Capsule not found" });
    return;
  }

  res.json({
    id: capsule.id,
    title: capsule.title,
    message: capsule.message,
    unlockDate: capsule.unlockDate.toISOString(),
    createdAt: capsule.createdAt.toISOString(),
    isOpened: capsule.isOpened,
    mood: capsule.mood ?? null,
  });
});

router.delete("/capsules/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const capsuleId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const [deleted] = await db
    .delete(capsulesTable)
    .where(and(eq(capsulesTable.id, capsuleId), eq(capsulesTable.userId, req.userId!)))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Capsule not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;

import { Router, type IRouter } from "express";
import { db, pushTokensTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, AuthenticatedRequest } from "../middlewares/auth";

const router: IRouter = Router();

router.post("/push-tokens", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const { token } = req.body || {};
  if (!token?.trim()) {
    res.status(400).json({ error: "token is required" });
    return;
  }

  await db
    .insert(pushTokensTable)
    .values({ userId: req.userId!, token: token.trim() })
    .onConflictDoNothing();

  res.sendStatus(200);
});

export default router;

import { Request, Response, NextFunction } from "express";
import { db, authTokensTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthenticatedRequest extends Request {
  userId?: number;
  username?: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = authHeader.slice(7);
  const [row] = await db
    .select({ userId: authTokensTable.userId, username: usersTable.username })
    .from(authTokensTable)
    .innerJoin(usersTable, eq(usersTable.id, authTokensTable.userId))
    .where(eq(authTokensTable.token, token));

  if (!row) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  req.userId = row.userId;
  req.username = row.username;
  next();
}

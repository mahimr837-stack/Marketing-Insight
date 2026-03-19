import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import capsulesRouter from "./capsules";
import friendsRouter from "./friends";
import friendMessagesRouter from "./friendMessages";
import pushTokensRouter from "./pushTokens";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(capsulesRouter);
router.use(friendsRouter);
router.use(friendMessagesRouter);
router.use(pushTokensRouter);

export default router;

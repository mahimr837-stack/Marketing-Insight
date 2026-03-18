import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import capsulesRouter from "./capsules";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(capsulesRouter);

export default router;

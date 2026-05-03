import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dailyBriefRouter from "./daily-brief";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dailyBriefRouter);

export default router;

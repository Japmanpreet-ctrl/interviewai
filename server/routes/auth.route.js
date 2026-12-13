import express from 'express';
import { googleAuth, logOut } from '../controllers/auth.controller.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';

const authRouter = express.Router();

authRouter.post('/google', createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 }), googleAuth);
authRouter.post('/logout', createRateLimiter({ windowMs: 60 * 1000, max: 30 }), logOut);

export default authRouter;

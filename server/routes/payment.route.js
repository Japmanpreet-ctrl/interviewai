import express from 'express';
import isAuth from '../middlewares/isAuth.js';
import { createOrder, verifyPayment } from '../controllers/payment.controller.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';

const paymentRouter = express.Router();

const paymentLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 10 });
paymentRouter.post('/order', isAuth, paymentLimiter, createOrder);
paymentRouter.post('/verify', isAuth, paymentLimiter, verifyPayment);

export default paymentRouter;

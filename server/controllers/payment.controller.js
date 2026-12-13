import crypto from 'node:crypto';
import Payment from '../models/payment.model.js';
import User from '../models/user.model.js';
import { getRazorpay } from '../services/razorpay.service.js';

const PLANS = Object.freeze({
  basic: { amount: 1, credits: 150 },
  pro: { amount: 10, credits: 650 },
});

export const createOrder = async (req, res) => {
  try {
    const plan = PLANS[req.body?.planId];
    if (!plan) return res.status(400).json({ message: 'Choose a valid paid plan.' });

    const order = await getRazorpay().orders.create({
      amount: plan.amount * 100,
      currency: 'INR',
      receipt: `receipt_${crypto.randomUUID()}`,
    });
    await Payment.create({
      userId: req.userId,
      planId: req.body.planId,
      amount: plan.amount,
      credits: plan.credits,
      razorpayOrderId: order.id,
      status: 'created',
    });
    return res.status(201).json(order);
  } catch (error) {
    console.error('Payment order creation failed:', error.message);
    return res.status(502).json({ message: 'Could not create the payment order.' });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body || {};
    if (
      ![orderId, paymentId, signature].every(
        (value) => typeof value === 'string' && value.length < 200,
      )
    ) {
      return res.status(400).json({ message: 'Payment verification details are invalid.' });
    }

    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest();
    const supplied = Buffer.from(signature, 'hex');
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(expected, supplied)) {
      return res.status(400).json({ message: 'Invalid payment signature.' });
    }

    const payment = await Payment.findOne({ razorpayOrderId: orderId, userId: req.userId });
    if (!payment) return res.status(404).json({ message: 'Payment not found.' });
    if (payment.status === 'paid') {
      const user = await User.findById(payment.userId);
      return res.status(200).json({ success: true, message: 'Payment already processed.', user });
    }

    const paidPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, status: 'created' },
      { $set: { status: 'paid', razorpayPaymentId: paymentId } },
      { new: true },
    );
    if (!paidPayment)
      return res.status(409).json({ message: 'Payment is already being processed.' });

    const user = await User.findByIdAndUpdate(
      payment.userId,
      { $inc: { credits: payment.credits } },
      { new: true },
    );
    if (!user)
      return res
        .status(500)
        .json({ message: 'Payment was verified, but the account update failed.' });
    return res
      .status(200)
      .json({ success: true, message: 'Payment verified and credits added.', user });
  } catch (error) {
    console.error('Payment verification failed:', error.message);
    return res.status(500).json({ message: 'Payment verification failed.' });
  }
};

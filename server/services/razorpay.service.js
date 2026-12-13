import Razorpay from 'razorpay';

/** Defer SDK initialization until a payment request so API routes can load without payment credentials. */
export const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error('Razorpay credentials are not configured.');
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

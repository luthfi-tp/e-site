const crypto = require('crypto');
const { Payment } = require('../models/commerce');

// Preserve the original bytes in express.json's verify hook.
module.exports = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = String(req.headers['x-razorpay-signature'] || '');
  if (!secret) return res.status(503).json({ error: 'Payment webhook is not configured' });
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody || Buffer.alloc(0)).digest('hex');
  if (!/^[a-f0-9]{64}$/i.test(signature) || !crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'))) return res.status(401).json({ error: 'Invalid signature' });
  try {
    const event = req.body.event, payment = req.body.payload?.payment?.entity;
    if (payment && payment.order_id && ['payment.captured', 'payment.failed'].includes(event)) {
      const captured = event === 'payment.captured';
      // A late failure must never downgrade a captured payment. Updates are idempotent.
      await Payment.updateOne({ providerOrderId: payment.order_id, ...(captured ? { status: { $ne: 'Paid' } } : { status: { $nin: ['Paid', 'Captured'] } }) }, { $set: { status: captured ? 'Captured' : 'Failed', paymentId: payment.id, note: captured ? 'Provider confirmed payment. Check the order list for checkout completion.' : String(payment.error_description || 'Provider confirmed payment failure').slice(0, 300) } });
    }
    res.json({ received: true });
  } catch (error) { res.status(500).json({ error: 'Unable to record event. Please retry.' }); }
};

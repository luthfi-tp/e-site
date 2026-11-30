const router = require('express').Router();
const { loginCheck, isAdmin } = require('../middleware/auth');
const Order = require('../models/orders');
const User = require('../models/users');
const call = async (url, token, method = 'GET', body) => {
  const response = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
  const result = await response.json(); if (!response.ok) throw new Error('The provider rejected this request. Check your connection and shipment details'); return result;
};
router.use(loginCheck, isAdmin);
router.get('/', (req, res) => res.json([
  { name: 'Online payments & refunds', ready: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET), setup: 'Add Razorpay keys to the server to accept payments and issue refunds.' },
  { name: 'Payment status updates', ready: !!process.env.RAZORPAY_WEBHOOK_SECRET, setup: 'Configure payment.captured and payment.failed events at /api/razorpay/webhook in Razorpay.' },
  { name: 'Automatic Shiprocket updates', ready: process.env.COURIER_AUTO_SYNC === 'true' && !!process.env.SHIPROCKET_TOKEN, setup: 'Set COURIER_AUTO_SYNC=true. Shipments with courier named Shiprocket are refreshed every 15 minutes while the server runs.' },
  { name: 'Email', ready: !!(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL), setup: 'Connect a verified Resend sender for confirmations, campaigns and cart reminders.' },
  { name: 'Shiprocket', ready: !!process.env.SHIPROCKET_TOKEN, setup: 'Add a Shiprocket API token. Save a tracking number on the Shipping page before syncing.' },
  { name: 'Courier webhooks', ready: !!process.env.COURIER_WEBHOOK_SECRET, setup: 'Your courier adapter can post signed shipment events to /api/order/courier-webhook.' },
  { name: 'WhatsApp', ready: !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && process.env.WHATSAPP_TEMPLATE && process.env.WHATSAPP_API_VERSION), setup: 'Add a Meta access token, phone ID, API version and approved order-update template with order ID and status variables.' }
]));
router.post('/orders/:id/courier-sync', async (req, res) => {
  try {
    res.json(await require('../config/courierSync').sync(await Order.findById(req.params.id)));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
router.post('/orders/:id/whatsapp', async (req, res) => {
  try {
    const { WHATSAPP_TOKEN: token, WHATSAPP_PHONE_ID: phone, WHATSAPP_TEMPLATE: template, WHATSAPP_API_VERSION: version } = process.env;
    if (!token || !phone || !template || !/^v\d+\.\d+$/.test(version || '')) throw new Error('WhatsApp needs setup in Connections');
    const order = await Order.findById(req.params.id); const user = order && await User.findById(order.user);
    if (!user?.whatsappConsent) throw new Error('This customer has not opted into WhatsApp updates');
    let to = String(order.phone).replace(/\D/g, ''); if (to.length === 10) to = `91${to}`;
    await call(`https://graph.facebook.com/${version}/${encodeURIComponent(phone)}/messages`, token, 'POST', { messaging_product: 'whatsapp', to, type: 'template', template: { name: template, language: { code: process.env.WHATSAPP_LANGUAGE || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: order.orderCode || String(order._id) }, { type: 'text', text: order.status }] }] } });
    res.json({ message: 'WhatsApp update submitted to Meta' });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
module.exports = router;

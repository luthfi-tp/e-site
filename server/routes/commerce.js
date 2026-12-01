const router = require('express').Router();
const mongoose = require('mongoose');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { loginCheck, isAdmin } = require('../middleware/auth');
const { Return, Audit, Checkout, Payment, Visit, Campaign } = require('../models/commerce');
const Order = require('../models/orders'), Product = require('../models/products'), User = require('../models/users'), Settings = require('../models/storeSettings');
const { money, refundable, returnTransitions, permissions } = require('../config/commerceRules');
const run = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(e.status || 400).json({ error: e.message || 'Unable to complete this action' }); } };
const fail = (message, status = 400) => { const e = new Error(message); e.status = status; throw e; };
const razorpay = () => new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
const ownOrder = async (req) => { const order = await Order.findOne({ _id: req.params.id, user: req.userDetails._id }).populate('allProduct.id', 'pName'); if (!order) fail('Order not found', 404); return order; };
const publicSettings = (s) => ({ codEnabled: !!s.codEnabled, taxEnabled: !!s.taxEnabled, returnDays: s.returnDays ?? 10, navigation: s.navigation || [] });
router.get('/public', run(async (req, res) => {
  const settings = publicSettings(await Settings.findOne({ key: 'store' }).lean() || {});
  const { features } = await require('../config/features').load();
  res.json({ ...settings, codEnabled: settings.codEnabled && features.cod, onlinePayments: features.onlinePayments });
}));
router.get('/seo/:kind/:id', run(async (req, res) => { const model = req.params.kind === 'product' ? Product : require('../models/categories'); const item = await model.findById(req.params.id).select('seoTitle seoDescription pName cName pDescription cDescription').lean(); res.json(item || {}); }));
router.post('/visit', run(async (req, res) => { const id = String(req.body.sessionId || ''); if (!/^[a-f0-9-]{16,80}$/i.test(id)) fail('Invalid session'); await Visit.updateOne({ sessionId: id }, { $setOnInsert: { expires: new Date(Date.now() + 90 * 86400000) } }, { upsert: true }); res.json({ ok: true }); }));
router.use(loginCheck);
router.post('/quote', run(async (req, res) => { if (req.body.couponCode && !req.featureAccess.features.coupons) fail('Coupons are not enabled for this shop', 403); const p = await require('../config/orderPricing').calculateOrder(req.body.items, req.body.couponCode, req.body.state); res.json({ ...p, items: p.items.map(({ unitCost, ...item }) => item) }); }));
router.get('/my/returns', run(async (req, res) => res.json(await Return.find({ user: req.userDetails._id }).populate('order', 'orderCode refunds').sort({ createdAt: -1 }))));
router.post('/my/orders/:id/return', run(async (req, res) => {
  const order = await ownOrder(req);
  if (order.status !== 'Delivered') fail('Returns are available after delivery');
  const settings = await Settings.findOne({ key: 'store' }).lean() || {};
  const delivered = (order.shipmentEvents || []).filter((e) => e.status === 'Delivered').pop();
  const deliveryDate = delivered ? delivered.at : order.updatedAt;
  if (Date.now() - new Date(deliveryDate).getTime() > (settings.returnDays ?? 10) * 86400000) fail('The return window has ended. Contact the store for help');
  if (!['Return', 'Exchange'].includes(req.body.type) || !String(req.body.reason || '').trim()) fail('Choose return or exchange and provide a reason');
  const existing = await Return.findOne({ order: order._id });
  if (existing) fail('A request already exists for this order');
  const request = await Return.create({ order: order._id, user: req.userDetails._id, type: req.body.type, reason: req.body.reason, requestedExchange: String(req.body.requestedExchange || '').slice(0, 300), history: [{ status: 'Requested', note: 'Customer submitted request' }] });
  res.json(request);
}));
router.get('/my/orders/:id/invoice', run(async (req, res) => { const order = await ownOrder(req); res.type('html').send(require('../config/invoice').html(order)); }));
router.put('/my/preferences', run(async (req, res) => { await User.updateOne({ _id: req.userDetails._id }, { $set: { marketingConsent: req.body.marketingConsent === true, whatsappConsent: req.body.whatsappConsent === true } }); res.json({ saved: true }); }));
router.get('/my/preferences', run(async (req, res) => res.json(await User.findById(req.userDetails._id).select('marketingConsent whatsappConsent').lean())));
router.put('/my/cart', run(async (req, res) => {
  const items = req.body.items;
  if (!Array.isArray(items) || items.length > 100) fail('Invalid cart');
  if (items.some((i) => !mongoose.isValidObjectId(i.id) || (i.variantId && !mongoose.isValidObjectId(i.variantId)) || !Number.isInteger(i.quantitiy) || i.quantitiy < 1 || i.quantitiy > 10000)) fail('Invalid cart items');
  await Checkout.findOneAndUpdate({ user: req.userDetails._id }, { $set: { items: items.map((i) => ({ id: i.id, variantId: i.variantId, quantitiy: i.quantitiy })), recovered: items.length === 0 } }, { upsert: true }); res.json({ saved: true });
}));
router.get('/my/cart', run(async (req, res) => res.json(await Checkout.findOne({ user: req.userDetails._id }).lean() || { items: [] })));
router.post('/my/payment-failed', run(async (req, res) => { await Payment.updateOne({ user: req.userDetails._id, providerOrderId: req.body.providerOrderId, status: 'Started' }, { $set: { status: 'Customer reported failure', note: String(req.body.note || '').slice(0, 300) } }); res.json({ saved: true }); }));
router.get('/access', run(async (req, res) => {
  const user = await User.findById(req.userDetails._id);
  const superAdmin = require('../config/features').isSuperAdmin(user);
  const owner = superAdmin || (user && user.userRole === 1 && (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map((v) => v.trim()).includes(user.email.toLowerCase()));
  res.set('Cache-Control', 'no-store').json({ owner: Boolean(owner), superAdmin, role: superAdmin ? 'Super admin' : owner ? 'Owner' : user?.staffRole, permissions: owner ? ['all'] : permissions[user?.staffRole] || [] });
}));
router.use(isAdmin);
router.get('/catalog-products', run(async (req, res) => res.json({ products: await Product.find({}).select('+costPrice').sort({ pName: 1 }).lean() })));
router.get('/returns', run(async (req, res) => res.json(await Return.find({}).populate('order', 'orderCode amount refunds paymentStatus').populate('user', 'name email').sort({ createdAt: -1 }))));
router.patch('/returns/:id', run(async (req, res) => {
  const item = await Return.findById(req.params.id); if (!item) fail('Request not found');
  if (!(returnTransitions[item.status] || []).includes(req.body.status)) fail('This status change is not available');
  if (item.type === 'Exchange' && req.body.status === 'Completed' && item.status !== 'Exchange shipped') fail('Record the replacement shipment before closing this exchange');
  if (req.body.status === 'Exchange shipped' && (item.type !== 'Exchange' || !req.body.exchangeTracking || !req.body.exchangeCourier)) fail('Enter the exchange courier and tracking number');
  if (req.body.status === 'Completed' && item.type === 'Return') { const order = await Order.findById(item.order); if (!order.refunds.some((r) => r.status === 'processed')) fail('Record a processed refund under Payments first'); }
  const updated = await Return.findOneAndUpdate({ _id: item._id, status: item.status }, { $set: { status: req.body.status, note: String(req.body.note || '').slice(0, 500), exchangeCourier: req.body.exchangeCourier, exchangeTracking: req.body.exchangeTracking }, $push: { history: { status: req.body.status, note: String(req.body.note || '').slice(0, 500) } } }, { new: true });
  if (!updated) fail('Request changed. Refresh and try again', 409); res.json(updated);
}));
router.get('/payments', run(async (req, res) => res.json({ orders: await Order.find({}).select('orderCode amount transactionId paymentMethod paymentStatus paymentHistory refunds refundLock codVerified codNote customerName createdAt').sort({ createdAt: -1 }), attempts: await Payment.find({}).sort({ createdAt: -1 }).limit(200) })));
router.post('/payments/:id/refund', run(async (req, res) => {
  const amount = money(req.body.amount); if (!Number.isFinite(amount) || amount <= 0 || !String(req.body.reason || '').trim()) fail('Enter a refund amount and reason');
  const order = await Order.findOneAndUpdate({ _id: req.params.id, refundLock: { $ne: true }, $or: [{ refundSyncUntil: null }, { refundSyncUntil: { $lt: new Date() } }], paymentStatus: { $in: ['Paid', 'Partially refunded'] } }, { $set: { refundLock: true } }, { new: true });
  if (!order) fail('This order cannot be refunded, or another refund needs reconciliation', 409);
  const reference = crypto.randomBytes(12).toString('hex'); let recorded = false;
  try {
    if (amount > refundable(order)) fail('Amount is greater than the remaining refundable balance');
    if (order.paymentMethod === 'COD' && !String(req.body.manualReference || '').trim()) fail('Enter the bank/cash refund reference after returning the money');
    await Order.updateOne({ _id: order._id }, { $push: { refunds: { reference, amount, status: 'pending', reason: req.body.reason } } }); recorded = true;
    const result = order.paymentMethod === 'COD' ? { id: String(req.body.manualReference).slice(0, 100), status: 'processed' } : await razorpay().payments.refund(order.transactionId, { amount: Math.round(amount * 100), receipt: reference, notes: { reason: String(req.body.reason).slice(0, 200), order: String(order._id) } });
    const processed = money(order.refunds.filter((r) => r.status === 'processed').reduce((s, r) => s + r.amount, 0) + (result.status === 'processed' ? amount : 0));
    await Order.updateOne({ _id: order._id, 'refunds.reference': reference }, { $set: { 'refunds.$.providerId': result.id, 'refunds.$.status': result.status || 'pending', refundLock: false, paymentStatus: processed >= order.amount ? 'Refunded' : processed > 0 ? 'Partially refunded' : 'Paid' }, $push: { paymentHistory: { status: 'Refund requested', note: reference, amount } } });
    res.json({ message: 'Refund recorded. Refresh refund status for provider confirmation.' });
  } catch (e) {
    if (!recorded) await Order.updateOne({ _id: order._id }, { $set: { refundLock: false } });
    if (recorded && [400, 401, 403, 404, 422].includes(e.statusCode)) {
      await Order.updateOne({ _id: order._id, 'refunds.reference': reference }, { $set: { 'refunds.$.status': 'failed', refundLock: false }, $push: { paymentHistory: { status: 'Refund rejected by provider', note: reference, amount } } });
      fail('The payment provider rejected the refund. Check payment details and connection settings.');
    }
    // An ambiguous provider response must be reconciled before another payout.
    if (recorded) fail('Refund outcome needs reconciliation. Use Refresh refund status before retrying');
    throw e;
  }
}));
router.post('/payments/:id/refunds/sync', run(async (req, res) => {
  const token = crypto.randomBytes(16).toString('hex');
  const order = await Order.findOneAndUpdate({ _id: req.params.id, paymentMethod: { $ne: 'COD' }, $and: [{ $or: [{ refundSyncUntil: null }, { refundSyncUntil: { $lt: new Date() } }] }, { $or: [{ refundLock: { $ne: true } }, { updatedAt: { $lt: new Date(Date.now() - 90000) } }] }] }, { $set: { refundSyncToken: token, refundSyncUntil: new Date(Date.now() + 120000) } }, { new: true });
  if (!order) fail('A refund is still processing. Wait two minutes before refreshing, or check that this is an online order.');
  try {
  const result = await razorpay().payments.fetchMultipleRefund(order.transactionId, { count: 100 });
  for (const refund of order.refunds) { const match = (result.items || []).find((r) => r.id === refund.providerId || r.receipt === refund.reference); if (match) { refund.status = match.status; refund.providerId = match.id; } }
  const unresolved = order.refunds.some((r) => !r.providerId && r.status === 'pending');
  order.refundLock = unresolved;
  const processed = money(order.refunds.filter((r) => r.status === 'processed').reduce((sum, r) => sum + r.amount, 0));
  order.paymentStatus = processed >= order.amount ? 'Refunded' : processed > 0 ? 'Partially refunded' : 'Paid';
  await Order.updateOne({ _id: order._id, refundSyncToken: token }, { $set: { refunds: order.refunds, paymentStatus: order.paymentStatus, refundLock: unresolved }, $unset: { refundSyncUntil: 1, refundSyncToken: 1 } });
  res.json({ message: unresolved ? 'Provider has not confirmed an earlier request. Review it in Razorpay before another refund.' : 'Refund status updated' });
  } finally { await Order.updateOne({ _id: order._id, refundSyncToken: token }, { $unset: { refundSyncUntil: 1, refundSyncToken: 1 } }); }
}));
router.patch('/payments/:id/cod', run(async (req, res) => {
  if (!String(req.body.note || '').trim()) fail('Add a verification or collection note');
  if (!['Verified', 'Collected'].includes(req.body.action)) fail('Invalid COD action');
  const order = await Order.findOne({ _id: req.params.id, paymentMethod: 'COD' }); if (!order) fail('COD order not found');
  if (req.body.action === 'Collected' && !order.codVerified) fail('Verify this COD order before recording collection');
  if (req.body.action === 'Collected' && order.paymentStatus !== 'Pending') fail('Payment already recorded');
  const set = { codNote: req.body.note, codVerified: true }; if (req.body.action === 'Collected') set.paymentStatus = 'Paid';
  await Order.updateOne({ _id: order._id, paymentStatus: order.paymentStatus }, { $set: set, $push: { paymentHistory: { status: req.body.action, note: req.body.note, amount: order.amount } } }); res.json({ saved: true });
}));
router.get('/orders/:id/invoice', run(async (req, res) => { const order = await Order.findById(req.params.id).populate('allProduct.id', 'pName'); if (!order) fail('Order not found'); res.type('html').send(require('../config/invoice').html(order)); }));
router.get('/settings', run(async (req, res) => res.json(await Settings.findOne({ key: 'store' }).lean() || {})));
router.patch('/settings', run(async (req, res) => {
  const keys = ['businessName', 'businessAddress', 'gstin', 'originState', 'invoicePrefix', 'taxEnabled', 'taxRate', 'stateTaxRates', 'codEnabled', 'returnDays'];
  const value = Object.fromEntries(keys.filter((k) => req.body[k] !== undefined).map((k) => [k, req.body[k]]));
  if (value.invoicePrefix && !/^[A-Z0-9-]{1,10}$/.test(value.invoicePrefix)) fail('Invoice prefix must be 1–10 uppercase letters or numbers');
  if (value.stateTaxRates && (!Array.isArray(value.stateTaxRates) || value.stateTaxRates.some((r) => !String(r.state || '').trim() || !Number.isFinite(Number(r.rate)) || r.rate < 0 || r.rate > 100) || new Set(value.stateTaxRates.map((r) => r.state.trim().toLowerCase())).size !== value.stateTaxRates.length)) fail('Use one valid tax rate per state, between 0 and 100');
  if (value.taxEnabled && (!value.businessName || !value.businessAddress || !value.gstin || !value.originState)) fail('Enter business name, address, GSTIN and home state before enabling tax');
  res.json(await Settings.findOneAndUpdate({ key: 'store' }, { $set: value }, { new: true, upsert: true, runValidators: true }));
}));
router.get('/staff', run(async (req, res) => res.json(await User.find({ $or: [{ userRole: 1 }, { staffRole: { $nin: ['', null] } }] }).select('name email staffRole userRole'))));
router.patch('/staff', run(async (req, res) => {
  if (!req.isOwner) fail('Only the store owner can manage staff', 403);
  const email = String(req.body.email || '').trim().toLowerCase();
  if ((process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map((v) => v.trim()).includes(email)) fail('The owner account cannot be changed here');
  if (require('../config/features').isSuperAdmin(await User.findOne({ email }).select('_id'))) fail('This account cannot be changed here', 403);
  if (req.body.role && !permissions[req.body.role]) fail('Unknown role');
  const user = await User.findOneAndUpdate({ email }, { $set: { staffRole: req.body.role || '', userRole: req.body.role ? 1 : 0 } }, { new: true });
  if (!user) fail('Ask this person to create a customer account first'); res.json({ saved: true });
}));
router.get('/audit', run(async (req, res) => res.json(await Audit.find({}).sort({ createdAt: -1 }).limit(300))));
router.get('/customers', run(async (req, res) => res.json(await User.find({}).select('name email phoneNumber customerGroup marketingConsent whatsappConsent').sort({ name: 1 }))));
router.patch('/customers/:id', run(async (req, res) => { const group = String(req.body.group || '').trim(); if (!group || group.length > 80) fail('Enter a group name'); await User.updateOne({ _id: req.params.id }, { $set: { customerGroup: group } }); res.json({ saved: true }); }));
router.get('/campaigns', run(async (req, res) => res.json(await Campaign.find({}).sort({ createdAt: -1 }))));
router.post('/campaigns', run(async (req, res) => { const { title, message, group } = req.body; if (!title || !message || title.length > 160 || message.length > 10000) fail('Enter a subject and message'); res.json(await Campaign.create({ title, message, group: group || 'All' })); }));
router.post('/campaigns/:id/send', run(async (req, res) => {
  if (!process.env.RESEND_API_KEY || !process.env.NOTIFICATION_FROM_EMAIL) fail('Email service needs setup in Connections');
  const campaign = await Campaign.findOneAndUpdate({ _id: req.params.id, status: 'Draft' }, { $set: { status: 'Sending' } }, { new: true }); if (!campaign) fail('Campaign already sent or sending');
  try {
    const recipients = await User.find({ marketingConsent: true, ...(campaign.group !== 'All' ? { customerGroup: campaign.group } : {}) }).select('email _id');
    for (const user of recipients) {
      const existing = campaign.recipients.find((r) => String(r.user) === String(user._id)); if (existing) continue;
      let status = 'Sent', note = '';
      try { await require('../config/notifications').sendMarketing(user.email, campaign.title, campaign.message); } catch (e) { status = 'Failed'; note = 'Email provider rejected the request'; }
      campaign.recipients.push({ user: user._id, status, note }); await campaign.save();
    }
    campaign.status = 'Finished'; campaign.sentAt = new Date(); await campaign.save(); res.json(campaign);
  } catch (e) { campaign.status = 'Needs review'; await campaign.save(); throw e; }
}));
router.get('/abandoned', run(async (req, res) => res.json(await Checkout.find({ recovered: false, 'items.0': { $exists: true }, updatedAt: { $lt: new Date(Date.now() - 3600000) } }).populate('user', 'name email marketingConsent').sort({ updatedAt: -1 }))));
router.post('/recovery/:id', run(async (req, res) => {
  const cart = await Checkout.findById(req.params.id).populate('user', 'email marketingConsent');
  if (!cart || cart.recovered || !cart.user?.marketingConsent) fail('This customer has not opted in, or the cart is already recovered');
  if (cart.reminderAt && Date.now() - cart.reminderAt.getTime() < 86400000) fail('A reminder was already sent in the last 24 hours');
  const claimed = await Checkout.findOneAndUpdate({ _id: cart._id, recovered: false, $or: [{ reminderAt: null }, { reminderAt: { $lt: new Date(Date.now() - 86400000) } }] }, { $set: { reminderAt: new Date() } });
  if (!claimed) fail('A reminder is already sending or this cart was recovered');
  await require('../config/notifications').sendMarketing(cart.user.email, 'Your Hayroo cart is saved', `Your items are waiting. Sign in and restore your saved cart: ${process.env.FRONTEND_URL || 'http://localhost:3000'}/user/orders`);
  res.json({ sent: true });
}));
router.get('/analytics', run(async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30)); const since = new Date(Date.now() - days * 86400000);
  const orders = await Order.find({ createdAt: { $gte: since }, paymentStatus: { $in: ['Paid', 'Partially refunded', 'Refunded'] } }).lean();
  const sessions = await Visit.countDocuments({ createdAt: { $gte: since } });
  const convertedSessions = await Visit.countDocuments({ createdAt: { $gte: since }, sessionId: { $in: [...new Set(orders.map((o) => o.sessionId).filter(Boolean))] } });
  const buyers = {}; let revenue = 0, costs = 0, missingCost = 0;
  for (const o of orders) { buyers[o.user] = (buyers[o.user] || 0) + 1; revenue += o.amount - (o.refunds || []).filter((r) => r.status === 'processed').reduce((s, r) => s + r.amount, 0); for (const line of o.allProduct) { if (line.unitCost == null) missingCost++; else costs += line.unitCost * line.quantitiy; } }
  const repeat = Object.values(buyers).filter((n) => n > 1).length;
  res.json({ days, orders: orders.length, revenue: money(revenue), averageOrder: orders.length ? money(revenue / orders.length) : 0, repeatCustomers: repeat, sessions, conversionRate: sessions ? money(convertedSessions / sessions * 100) : null, estimatedMargin: missingCost ? null : money(revenue - costs - orders.reduce((s, o) => s + (o.shippingCharge || 0) + (o.pricing?.tax?.amount || 0), 0)), missingCost });
}));
router.post('/orders/bulk', run(async (req, res) => { const { ids, status } = req.body; if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !['Processing', 'Packed'].includes(status)) fail('Select up to 100 orders and a status'); const result = await Order.updateMany({ _id: { $in: ids }, status: { $in: ['Confirmed', 'Not processed', 'Processing'] }, $or: [{ paymentMethod: { $ne: 'COD' } }, { codVerified: true }] }, { $set: { status }, $push: { shipmentEvents: { status, note: 'Bulk admin update' } } }); res.json({ updated: result.nModified }); }));
router.post('/catalog/bulk', run(async (req, res) => { const { ids, status } = req.body; if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !['Active', 'Disabled'].includes(status)) fail('Select products and a valid status'); const result = await Product.updateMany({ _id: { $in: ids } }, { $set: { pStatus: status } }); res.json({ updated: result.nModified }); }));
router.get('/navigation', run(async (req, res) => res.json((await Settings.findOne({ key: 'store' }).lean())?.navigation || [])));
router.patch('/navigation', run(async (req, res) => { const rows = req.body.items; if (!Array.isArray(rows) || rows.length > 20 || rows.some((r) => !r.label || r.label.length > 60 || !/^\/(?!\/)[a-zA-Z0-9/?#=&_%.-]*$/.test(r.path))) fail('Use a label and an internal path such as /cart for each link'); await Settings.findOneAndUpdate({ key: 'store' }, { $set: { navigation: rows } }, { upsert: true }); res.json({ saved: true }); }));
router.patch('/catalog/:id/seo', run(async (req, res) => { const { seoTitle, seoDescription, hsn, costPrice } = req.body; if (String(seoTitle).length > 160 || String(seoDescription).length > 320 || (costPrice !== '' && (!Number.isFinite(Number(costPrice)) || Number(costPrice) < 0))) fail('Check SEO lengths and cost price'); await Product.updateOne({ _id: req.params.id }, { $set: { seoTitle, seoDescription, hsn, costPrice: costPrice === '' ? null : Number(costPrice) } }, { runValidators: true }); res.json({ saved: true }); }));
router.patch('/categories/:id/seo', run(async (req, res) => { const { seoTitle, seoDescription } = req.body; await require('../models/categories').updateOne({ _id: req.params.id }, { $set: { seoTitle, seoDescription } }, { runValidators: true }); res.json({ saved: true }); }));
module.exports = router;

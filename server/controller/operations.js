const Product = require('../models/products');
const Order = require('../models/orders');
const crypto = require('crypto');
const notifications = require('../config/notifications');
const statuses = ['Confirmed', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
exports.inventory = async (req, res) => {
  try { res.json({ products: await Product.find({}).select('+stockHistory +costPrice').sort({ pName: 1 }).lean() }); }
  catch (e) { res.status(500).json({ error: 'Unable to load inventory' }); }
};
exports.stock = async (req, res) => {
  const changes = req.body.changes;
  if (!Array.isArray(changes) || !changes.length || changes.length > 200) return res.status(400).json({ error: 'Provide 1–200 stock changes' });
  const results = [];
  for (const change of changes) {
    try {
      const product = await Product.findById(change.id);
      if (!product) throw new Error('Product not found');
      const quantity = Number(change.stock);
      if (!Number.isInteger(quantity) || quantity < 0 || !String(change.reason || '').trim()) throw new Error('Stock must be a nonnegative integer and a reason is required');
      const variant = change.variantId ? product.variants.id(change.variantId) : null;
      if (change.variantId && !variant) throw new Error('Variant not found');
      if (product.variants.length && !variant) throw new Error('Update individual variant stock');
      const before = variant ? variant.stock : product.pQuantity;
      if (change.expectedStock !== undefined && Number(change.expectedStock) !== before) throw new Error('Stock changed since this page was opened. Refresh and enter the new count');
      const query = { _id: product._id, pQuantity: product.pQuantity, updatedAt: product.updatedAt };
      const set = variant ? { [`variants.${product.variants.indexOf(variant)}.stock`]: quantity, pQuantity: product.pQuantity + quantity - before } : { pQuantity: quantity };
      const updated = await Product.findOneAndUpdate(query, { $set: set, $push: { stockHistory: { variantId: change.variantId || '', delta: quantity - before, reason: change.reason.trim().slice(0, 300), actor: String(req.userDetails._id) } } }, { new: true });
      if (!updated) throw new Error('Stock changed while editing. Refresh and retry');
      results.push({ id: change.id, success: true });
    } catch (e) { results.push({ id: change.id, error: e.message }); }
  }
  res.json({ results });
};
exports.variants = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (req.body.updatedAt && new Date(req.body.updatedAt).getTime() !== product.updatedAt.getTime()) throw new Error('Product stock changed. Close this editor and refresh before editing variants');
    const threshold = Number(req.body.lowStockThreshold);
    if (!Number.isInteger(threshold) || threshold < 0) throw new Error('Invalid low stock threshold');
    const variants = req.body.variants;
    if (!Array.isArray(variants) || variants.length > 100) throw new Error('Invalid variants');
    const skus = new Set();
    for (const v of variants) {
      if (!v.sku || skus.has(v.sku) || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) throw new Error('Each variant needs a unique SKU and valid stock');
      skus.add(v.sku);
      if (v._id && !product.variants.id(v._id)) throw new Error('Unknown variant');
    }
    const next = variants.length ? variants.reduce((sum, v) => sum + Number(v.stock), 0) : product.pQuantity;
    const history = variants.map((v) => ({ variantId: v._id || v.sku, delta: Number(v.stock) - (v._id ? product.variants.id(v._id).stock : 0), reason: `Variant configuration: ${v.sku}`, actor: String(req.userDetails._id) }));
    history.push({ delta: next - product.pQuantity, reason: 'Variant configuration total updated', actor: String(req.userDetails._id) });
    const updated = await Product.findOneAndUpdate({ _id: product._id, updatedAt: product.updatedAt }, { $set: { variants, lowStockThreshold: threshold, pQuantity: next }, $push: { stockHistory: { $each: history } } }, { new: true, runValidators: true });
    if (!updated) return res.status(409).json({ error: 'Inventory changed. Refresh and retry' });
    res.json({ product: updated });
  } catch (e) { res.status(400).json({ error: e.message }); }
};
exports.fulfillment = async (req, res) => {
  try {
    const { courier, trackingNumber, trackingUrl, status, attempt } = req.body;
    if (status && !statuses.includes(status)) throw new Error('Invalid shipment status');
    const current = await Order.findById(req.params.id);
    if (!current) return res.status(404).json({ error: 'Order not found' });
    if (['Delivered', 'Cancelled'].includes(current.status) && status && status !== current.status) throw new Error('A completed or cancelled shipment cannot be reopened');
    if (current.paymentMethod === 'COD' && !current.codVerified && ['Processing', 'Packed', 'Shipped', 'Delivered'].includes(status)) throw new Error('Verify this cash-on-delivery order under Payments first');
    if (trackingUrl && !/^https:\/\//i.test(trackingUrl)) throw new Error('Tracking URL must use HTTPS');
    const update = { $set: { shipment: { courier: String(courier || '').slice(0, 100), trackingNumber: String(trackingNumber || '').slice(0, 100), trackingUrl: trackingUrl || '' } }, $push: {} };
    if (status) { update.$set.status = status; update.$push.shipmentEvents = { status, note: 'Admin shipment update' }; }
    if (attempt) update.$push.deliveryAttempts = { note: String(attempt).slice(0, 500) };
    if (!Object.keys(update.$push).length) delete update.$push;
    const order = await Order.findOneAndUpdate({ _id: req.params.id, updatedAt: current.updatedAt }, update, { new: true, runValidators: true }).populate('user', 'email name');
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (status) notifications.sendStatusUpdate(order);
    res.json({ order });
  } catch (e) { res.status(400).json({ error: e.message }); }
};
// Courier adapters send normalized events signed with the shared webhook secret.
exports.webhook = async (req, res) => {
  const secret = process.env.COURIER_WEBHOOK_SECRET;
  const provided = String(req.headers['x-courier-secret'] || '');
  if (!secret || Buffer.byteLength(provided) !== Buffer.byteLength(secret) || !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret))) return res.status(401).json({ error: 'Unauthorized courier event' });
  try {
    const { trackingNumber, courier, status, eventId, note, deliveryAttempt } = req.body;
    if (!trackingNumber || !courier || !eventId || !statuses.includes(status)) return res.status(400).json({ error: 'Courier, trackingNumber, eventId and valid status are required' });
    const push = { shipmentEvents: { eventId: String(eventId), status, note: String(note || '').slice(0, 500) } };
    if (deliveryAttempt) push.deliveryAttempts = { note: String(note || 'Courier delivery attempt').slice(0, 500) };
    const order = await Order.findOneAndUpdate({ 'shipment.courier': courier, 'shipment.trackingNumber': trackingNumber, 'shipmentEvents.eventId': { $ne: String(eventId) }, status: { $nin: ['Delivered', 'Cancelled'] } }, { $set: { status }, $push: push }, { new: true }).populate('user', 'name email');
    if (order) notifications.sendStatusUpdate(order);
    res.json({ received: true, updated: Boolean(order) });
  } catch (e) { res.status(400).json({ error: 'Unable to process courier event' }); }
};

const orderModel = require("../models/orders");
const productModel = require("../models/products");
const Razorpay = require("razorpay");
const userModel = require("../models/users");
const notifications = require("../config/notifications");
const { calculateOrder } = require("../config/orderPricing");
const mongoose = require("mongoose");

const readableOrderId = (order) => {
  if (order && order.orderCode) return order.orderCode;
  const date = new Date(order.createdAt || Date.now()).toISOString().slice(0, 10).replace(/-/g, "");
  return `HY-${date}-${String(order._id).slice(-6).toUpperCase()}`;
};
const restoreStock = async (items) => {
  for (const item of items) {
    const query = { _id: item.id };
    const inc = { pQuantity: item.quantity, pSold: -item.quantity };
    if (item.variantId) { query['variants._id'] = item.variantId; inc['variants.$.stock'] = item.quantity; }
    await productModel.updateOne(query, { $inc: inc, $push: { stockHistory: { variantId: item.variantId, delta: item.quantity, reason: 'Checkout rollback' } } });
  }
};

class Order {
  async trackOrder(req, res) {
    const { orderId, method, contact } = req.body;
    const notFound = () => res.status(404).json({ error: "No order matched those details. Please check and try again." });
    if (!["email", "phone"].includes(method) || typeof contact !== "string" || !contact.trim() || contact.length > 254) return notFound();
    try {
      const normalizePhone = (phone) => String(phone || "").replace(/\D/g, "");
      const activeStatuses = { $nin: ["Delivered", "Cancelled"] };
      let orders;
      if (typeof orderId === "string" && orderId.trim()) {
        if (!/^(?:HY-\d{8}-[A-F\d]{6}|[a-f\d]{24})$/i.test(orderId.trim())) return notFound();
        const query = /^HY-/i.test(orderId.trim()) ? { orderCode: orderId.trim().toUpperCase() } : { _id: mongoose.Types.ObjectId(orderId.trim()) };
        orders = await orderModel.find({ ...query, status: activeStatuses }).select("orderCode status createdAt updatedAt phone user").populate("user", "email").lean();
        orders = orders.filter((order) => method === 'email' ? order.user?.email?.toLowerCase() === contact.trim().toLowerCase() : normalizePhone(order.phone).slice(-10) === normalizePhone(contact).slice(-10) && normalizePhone(contact).length >= 10);
      } else if (method === "email") {
        const customer = await userModel.findOne({ email: contact.trim().toLowerCase() }).select("_id").lean();
        orders = customer ? await orderModel.find({ user: customer._id, status: activeStatuses }).select("orderCode status createdAt updatedAt").sort({ createdAt: -1 }).lean() : [];
      } else {
        const phone = normalizePhone(contact);
        if (phone.length < 10) return notFound();
        const candidates = await orderModel.find({ status: activeStatuses }).select("orderCode status createdAt updatedAt phone").sort({ createdAt: -1 }).lean();
        orders = candidates.filter((order) => normalizePhone(order.phone).slice(-10) === phone.slice(-10));
      }
      if (!orders || !orders.length) return notFound();
      const result = orders.map((order) => ({ id: readableOrderId(order), status: order.status, createdAt: order.createdAt, updatedAt: order.updatedAt }));
      return res.json({ orders: result, order: result[0] });
    } catch (error) { return res.status(500).json({ error: "Unable to look up the order right now." }); }
  }
  async validateStock(req, res) {
    const items = req.body.allProduct;
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: "Your cart is empty" });
    try {
      for (const item of items) {
        const id = item.id || item._id;
        const quantity = Number(item.quantitiy || item.quantity || 0);
        const product = id && await productModel.findById(id).select("pName pQuantity variants");
        if (!product || !Number.isInteger(quantity) || quantity < 1 || product.pQuantity < quantity) return res.status(409).json({ error: `${product ? product.pName : "A product"} does not have enough stock` });
        if (product.variants.length) {
          const variant = product.variants.id(item.variantId);
          if (!variant || variant.stock < quantity) return res.status(409).json({ error: `Select an available size/color for ${product.pName}` });
        }
      }
      return res.json({ available: true });
    } catch (error) { return res.status(400).json({ error: "Unable to validate cart stock" }); }
  }

  async getAllOrders(req, res) {
    try {
      let Orders = await orderModel
        .find({})
        .populate("allProduct.id", "pName pImages pPrice")
        .populate("user", "name email")
        .sort({ _id: -1 });
      if (Orders) {
        return res.json({ Orders });
      }
    } catch (err) {
      console.log(err);
    }
  }

  async getOrderByUser(req, res) {
    let { uId } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(uId)) return res.status(403).json({ error: "Access denied" });
    if (!uId) {
      return res.json({ message: "All filled must be required" });
    } else {
      try {
        let Order = await orderModel
          .find({ user: uId })
          .select('-allProduct.unitCost -pricing.items.unitCost')
          .populate("allProduct.id", "pName pImages pPrice")
          .populate("user", "name email")
          .sort({ _id: -1 });
        if (Order) {
          return res.json({ Order });
        }
      } catch (err) {
        console.log(err);
      }
    }
  }

  async postCreateOrder(req, res) {
    let { allProduct, user, amount, transactionId, address, phone, customerName, city, state, postalCode, shippingCharge, couponCode } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(user)) {
      return res.status(403).json({ error: "You can only place orders for your account" });
    }
    const cod = req.body.paymentMethod === 'COD';
    if (cod) transactionId = `COD-${String(req.body.checkoutKey || '')}`;
    if (
      !allProduct ||
      !user ||
      !Number.isFinite(Number(amount)) || Number(amount) <= 0 ||
      !transactionId ||
      !address ||
      !phone || !customerName || !city || !state || !/^\d{6}$/.test(String(postalCode || ""))
    ) {
      return res.json({ message: "All filled must be required" });
    } else {
      const decremented = [];
      let claimed = false, savedOrder = false, providerOrderId;
      const { Claim, Payment, Checkout } = require('../models/commerce');
      const key = cod ? `${user}:${transactionId}` : transactionId;
      try {
        const existing = await orderModel.findOne({ checkoutKey: key, user });
        if (existing) return res.json({ success: 'Order already created', orderId: readableOrderId(existing) });
        const settings = await require('../models/storeSettings').findOne({ key: 'store' }).lean() || {};
        const pricing = await calculateOrder(allProduct, couponCode, state);
        if (cod) {
          if (couponCode && !(await require('../config/features').load()).features.coupons) return res.status(403).json({ error: 'Coupons are not enabled for this shop' });
          if (!settings.codEnabled || !/^[a-f0-9-]{16,80}$/i.test(req.body.checkoutKey || '')) return res.status(400).json({ error: 'Cash on delivery is unavailable' });
        } else {
          const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
          const payment = await razorpay.payments.fetch(transactionId);
          providerOrderId = payment && payment.order_id;
          const attempt = payment && await Payment.findOne({ providerOrderId: payment.order_id, user });
          if (!attempt || !payment || payment.status !== 'captured' || Number(payment.amount) !== Math.round(pricing.totalAmount * 100) || payment.currency !== 'INR') return res.status(402).json({ error: 'Payment could not be confirmed for this account and order' });
        }
        await Claim.create({ _id: key, user }); claimed = true;
        for (const line of pricing.items) {
          const id = line.id;
          const quantity = line.quantitiy;
          const query = { _id: id, pQuantity: { $gte: quantity } };
          const increments = { pQuantity: -quantity, pSold: quantity };
          if (line.variantId) {
            query.variants = { $elemMatch: { _id: line.variantId, stock: { $gte: quantity } } };
            increments['variants.$.stock'] = -quantity;
          }
          const updated = await productModel.findOneAndUpdate(
            query,
            { $inc: increments, $push: { stockHistory: { variantId: line.variantId, delta: -quantity, reason: 'Order payment ' + transactionId } } },
            { new: true }
          );
          if (!updated) {
            await restoreStock(decremented);
            decremented.length = 0;
            await Claim.deleteOne({ _id: key }); claimed = false;
            return res.status(409).json({ error: "Some items no longer have enough stock" });
          }
          decremented.push({ id, quantity, variantId: line.variantId });
        }
        let newOrder = new orderModel({
          allProduct: pricing.items,
          user,
          amount: pricing.totalAmount,
          transactionId,
          checkoutKey: key,
          sessionId: /^[a-f0-9-]{16,80}$/i.test(req.body.sessionId || '') ? req.body.sessionId : undefined,
          paymentMethod: cod ? 'COD' : 'Online',
          paymentStatus: cod ? 'Pending' : 'Paid',
          pricing,
          seller: { businessName: settings.businessName, businessAddress: settings.businessAddress, gstin: settings.gstin, originState: settings.originState },
          invoiceNumber: await require('../config/invoice').number(settings.invoicePrefix),
          paymentHistory: [{ status: cod ? 'COD awaiting verification' : 'Paid', amount: pricing.totalAmount, note: transactionId }],
          address,
          customerName: customerName || "",
          city: city || "",
          state: state || "",
          postalCode: postalCode || "",
          shippingCharge: pricing.shippingCharge,
          phone,
        });
        newOrder.orderCode = readableOrderId(newOrder);
        let save = await newOrder.save();
        savedOrder = Boolean(save);
        if (save) {
          Checkout.updateOne({ user }, { $set: { recovered: true } }).catch(() => {});
          if (!cod) Payment.updateOne({ user, providerOrderId }, { $set: { status: 'Paid', paymentId: transactionId } }).catch(() => {});
          // Notification lookup/delivery must not turn a successfully saved order
          // into a failed checkout (or restore stock after the order exists).
          userModel.findById(user).select("name email").then((customer) => {
            notifications.sendOrderConfirmation(save, customer || { name: customerName, email: "" });
          }).catch((error) => console.error("Could not load order notification recipient:", error.message));
          return res.json({ success: "Order created successfully", orderId: readableOrderId(save) });
        }
      } catch (err) {
        if (!savedOrder) {
          await restoreStock(decremented);
          if (claimed) await Claim.deleteOne({ _id: key });
        }
        if (err.code === 11000) return res.status(409).json({ error: 'This checkout is already processing. Check your orders before trying again.' });
        return res.status(500).json({ error: err.message || "Unable to save order" });
      }
    }
  }

  async postUpdateOrder(req, res) {
    let { oId, status } = req.body;
    const allowedStatuses = ["Confirmed", "Not processed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"];
    if (!oId || !allowedStatuses.includes(status)) {
      return res.json({ message: "All filled must be required" });
    } else {
      try {
        const current = await orderModel.findById(oId);
        if (current && ['Delivered', 'Cancelled'].includes(current.status) && current.status !== status) return res.status(400).json({ error: 'Completed or cancelled orders cannot be reopened' });
        if (current && current.paymentMethod === 'COD' && !current.codVerified && ['Processing', 'Packed', 'Shipped', 'Delivered'].includes(status)) return res.status(400).json({ error: 'Verify this COD order under Payments first' });
        const updated = current && await orderModel.findOneAndUpdate({ _id: oId, updatedAt: current.updatedAt }, { $set: { status }, $push: { shipmentEvents: { status, note: 'Admin order update' } } }, { new: true, runValidators: true }).populate("user", "name email");
        if (!updated) return res.status(404).json({ error: "Order not found" });
        notifications.sendStatusUpdate(updated);
        return res.json({ success: "Order updated successfully" });
      } catch (error) { return res.status(400).json({ error: "Unable to update order" }); }
    }
  }

  async postDeleteOrder(req, res) {
    let { oId } = req.body;
    if (!oId) {
      return res.json({ error: "All filled must be required" });
    } else {
      try {
        let deleteOrder = await orderModel.findByIdAndDelete(oId);
        if (deleteOrder) {
          return res.json({ success: "Order deleted successfully" });
        }
      } catch (error) {
        console.log(error);
      }
    }
  }
}

const ordersController = new Order();
module.exports = ordersController;

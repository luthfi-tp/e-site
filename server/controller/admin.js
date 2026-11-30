const userModel = require("../models/users");
const productModel = require("../models/products");
const orderModel = require("../models/orders");
const couponModel = require("../models/coupons");

class AdminController {
  async customers(req, res) {
    const allowedAdmins = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
    const customers = (await userModel.find({}).select("name email phoneNumber createdAt").sort({ createdAt: -1 }).lean()).filter((user) => !allowedAdmins.includes(user.email.toLowerCase()));
    const ids = customers.map((u) => u._id);
    const orders = await orderModel.find({ user: { $in: ids } }).select("user amount status paymentStatus transactionId createdAt allProduct").populate("allProduct.id", "pName").sort({ createdAt: -1 }).lean();
    const byUser = orders.reduce((map, order) => { const id = String(order.user); (map[id] || (map[id] = [])).push(order); return map; }, {});
    return res.json({ customers: customers.map((u) => ({ ...u, orders: byUser[String(u._id)] || [] })) });
  }

  async reviews(req, res) {
    const products = await productModel.find({ "pRatingsReviews.0": { $exists: true } }).select("pName pRatingsReviews").populate("pRatingsReviews.user", "name email").lean();
    const reviews = [];
    products.forEach((product) => (product.pRatingsReviews || []).forEach((review) => reviews.push({ ...review, productId: product._id, productName: product.pName, moderationStatus: review.moderationStatus || "Approved" })));
    return res.json({ reviews: reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
  }

  async moderateReview(req, res) {
    const { productId, reviewId, moderationStatus } = req.body;
    if (!["Approved", "Hidden"].includes(moderationStatus)) return res.status(400).json({ error: "Choose Approved or Hidden" });
    const product = await productModel.findOneAndUpdate({ _id: productId, "pRatingsReviews._id": reviewId }, { $set: { "pRatingsReviews.$.moderationStatus": moderationStatus } });
    if (!product) return res.status(404).json({ error: "Review not found" });
    return res.json({ success: true });
  }

  async coupons(req, res) {
    return res.json({ coupons: await couponModel.find({}).sort({ createdAt: -1 }).lean() });
  }

  async saveCoupon(req, res) {
    const { id, code, discountType, discountValue, minimumAmount, expiresAt, enabled } = req.body;
    const value = Number(discountValue);
    if (!code || !Number.isFinite(value) || value <= 0 || !["percentage", "fixed"].includes(discountType) || (discountType === "percentage" && value > 100)) return res.status(400).json({ error: "Enter a valid coupon code and discount" });
    try {
      const fields = { code: code.trim().toUpperCase(), discountType, discountValue: value, minimumAmount: Math.max(0, Number(minimumAmount) || 0), expiresAt: expiresAt || null, enabled: enabled !== false };
      const coupon = id ? await couponModel.findByIdAndUpdate(id, fields, { new: true, runValidators: true }) : await couponModel.create(fields);
      return res.json({ coupon });
    } catch (error) { return res.status(400).json({ error: error.code === 11000 ? "That coupon code already exists" : error.message }); }
  }

  async deleteCoupon(req, res) {
    await couponModel.findByIdAndDelete(req.params.id);
    return res.json({ success: true });
  }

  async report(req, res) {
    const from = req.query.from ? new Date(req.query.from) : new Date(0);
    const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999`) : new Date();
    const orders = await orderModel.find({ createdAt: { $gte: from, $lte: to } }).populate("allProduct.id", "pName").populate("user", "name email").sort({ createdAt: -1 }).lean();
    const paidOrders = orders.filter((o) => o.status !== "Cancelled" && o.paymentStatus !== "Failed" && o.paymentStatus !== "Refunded");
    const productTotals = {};
    paidOrders.forEach((o) => (o.allProduct || []).forEach((line) => {
      const name = (line.id && line.id.pName) || "Deleted product";
      productTotals[name] = (productTotals[name] || 0) + Number(line.quantitiy || 0);
    }));
    return res.json({ orders, orderCount: orders.length, salesTotal: paidOrders.reduce((sum, o) => sum + Number(o.amount || 0), 0), topProducts: Object.entries(productTotals).map(([name, quantity]) => ({ name, quantity })).sort((a, b) => b.quantity - a.quantity).slice(0, 10) });
  }
}

module.exports = new AdminController();

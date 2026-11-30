const express = require("express");
const router = express.Router();
const couponModel = require("../models/coupons");

router.post("/validate", async (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const subtotal = Number(req.body.subtotal);
  if (!code || !Number.isFinite(subtotal) || subtotal <= 0) return res.status(400).json({ error: "Enter a valid coupon and order total" });
  try {
    const coupon = await couponModel.findOne({ code, enabled: true });
    const now = new Date();
    if (!coupon || (coupon.startsAt && coupon.startsAt > now) || (coupon.expiresAt && coupon.expiresAt < now)) return res.status(404).json({ error: "Coupon is invalid or expired" });
    if (subtotal < coupon.minimumAmount) return res.status(400).json({ error: `Minimum order amount is ₹${coupon.minimumAmount}` });
    const discount = Math.min(subtotal, coupon.discountType === "percentage" ? subtotal * coupon.discountValue / 100 : coupon.discountValue);
    return res.json({ valid: true, code: coupon.code, discount: Math.round(discount * 100) / 100, total: Math.max(0, Math.round((subtotal - discount) * 100) / 100) });
  } catch (error) { return res.status(500).json({ error: "Unable to validate coupon" }); }
});

module.exports = router;

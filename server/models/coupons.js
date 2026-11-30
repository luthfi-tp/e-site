const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  discountType: { type: String, enum: ["percentage", "fixed"], default: "percentage" },
  discountValue: { type: Number, required: true, min: 0 },
  minimumAmount: { type: Number, default: 0, min: 0 },
  startsAt: { type: Date },
  expiresAt: { type: Date },
  enabled: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model("coupons", couponSchema);

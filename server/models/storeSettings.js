const mongoose = require("mongoose");

const storeSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "store", unique: true },
  businessName: { type: String, default: 'Hayroo' },
  businessAddress: String,
  gstin: String,
  originState: String,
  invoicePrefix: { type: String, default: 'HY' },
  taxEnabled: { type: Boolean, default: false },
  taxRate: { type: Number, default: 0, min: 0, max: 100 },
  stateTaxRates: [{ state: String, rate: { type: Number, min: 0, max: 100 } }],
  codEnabled: { type: Boolean, default: false },
  returnDays: { type: Number, default: 10, min: 0, max: 365 },
  navigation: [{ label: String, path: String }],
  flatDeliveryCharge: { type: Number, default: 0, min: 0 },
  freeShippingThreshold: { type: Number, default: 0, min: 0 },
  categoryHeading: { type: String, default: "Shop By Category", trim: true, maxlength: 100 },
  categoryText: { type: String, default: "Browse our collections and find your next favorite piece.", trim: true, maxlength: 1000 },
  featuredHeading: { type: String, default: "Featured Products", trim: true, maxlength: 100 },
  aboutHeading: { type: String, default: "A simpler way to shop", trim: true, maxlength: 100 },
  aboutText: { type: String, default: "Browse the Hayroo collection, compare product details, and shop securely through our online store.", trim: true, maxlength: 1000 },
  helpHeading: { type: String, default: "We’re here to help", trim: true, maxlength: 100 },
  helpText: { type: String, default: "Sign in to review your orders, or open a product page for its details and customer feedback.", trim: true, maxlength: 1000 },
}, { timestamps: true });

module.exports = mongoose.model("storeSettings", storeSettingsSchema);

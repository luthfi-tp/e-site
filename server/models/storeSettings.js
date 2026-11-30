const mongoose = require("mongoose");

const storeSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "store", unique: true },
  flatDeliveryCharge: { type: Number, default: 0, min: 0 },
  freeShippingThreshold: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

module.exports = mongoose.model("storeSettings", storeSettingsSchema);

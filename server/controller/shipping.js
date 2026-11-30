const settingsModel = require("../models/storeSettings");

class ShippingController {
  async get(req, res) {
    try {
      const settings = await settingsModel.findOneAndUpdate({ key: "store" }, { $setOnInsert: { key: "store" } }, { new: true, upsert: true, setDefaultsOnInsert: true }).lean();
      return res.json({ flatDeliveryCharge: settings.flatDeliveryCharge || 0, freeShippingThreshold: settings.freeShippingThreshold || 0 });
    } catch (error) { return res.status(500).json({ error: "Unable to load delivery settings" }); }
  }

  async update(req, res) {
    const charge = Number(req.body.flatDeliveryCharge);
    const threshold = Number(req.body.freeShippingThreshold);
    if (!Number.isFinite(charge) || charge < 0 || !Number.isFinite(threshold) || threshold < 0) return res.status(400).json({ error: "Shipping values must be zero or greater" });
    try {
      const settings = await settingsModel.findOneAndUpdate({ key: "store" }, { $set: { flatDeliveryCharge: charge, freeShippingThreshold: threshold } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
      return res.json({ success: true, flatDeliveryCharge: settings.flatDeliveryCharge, freeShippingThreshold: settings.freeShippingThreshold });
    } catch (error) { return res.status(500).json({ error: "Unable to save delivery settings" }); }
  }
}

module.exports = new ShippingController();

const settingsModel = require("../models/storeSettings");

const defaults = {
  categoryHeading: "Shop By Category",
  categoryText: "Browse our collections and find your next favorite piece.",
  featuredHeading: "Featured Products",
  aboutHeading: "A simpler way to shop",
  aboutText: "Browse the Hayroo collection, compare product details, and shop securely through our online store.",
  helpHeading: "We’re here to help",
  helpText: "Sign in to review your orders, or open a product page for its details and customer feedback.",
};

class StorefrontController {
  async get(req, res) {
    try {
      const settings = await settingsModel.findOneAndUpdate(
        { key: "store" },
        { $setOnInsert: { key: "store" } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({
        categoryHeading: settings.categoryHeading || defaults.categoryHeading,
        categoryText: settings.categoryText || defaults.categoryText,
        featuredHeading: settings.featuredHeading || defaults.featuredHeading,
        aboutHeading: settings.aboutHeading || defaults.aboutHeading,
        aboutText: settings.aboutText || defaults.aboutText,
        helpHeading: settings.helpHeading || defaults.helpHeading,
        helpText: settings.helpText || defaults.helpText,
      });
    } catch (error) {
      return res.status(500).json({ error: "Unable to load storefront content" });
    }
  }

  async update(req, res) {
    const fields = ["categoryHeading", "categoryText", "featuredHeading", "aboutHeading", "aboutText", "helpHeading", "helpText"];
    const updates = {};
    for (const field of fields) {
      const value = req.body[field];
      if (typeof value !== "string" || !value.trim()) {
        return res.status(400).json({ error: "Complete all storefront content fields" });
      }
      const limit = field.endsWith("Heading") ? 100 : 1000;
      if (value.trim().length > limit) {
        return res.status(400).json({ error: `${field} must be ${limit} characters or fewer` });
      }
      updates[field] = value.trim();
    }
    try {
      const settings = await settingsModel.findOneAndUpdate(
        { key: "store" },
        { $set: updates, $setOnInsert: { key: "store" } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({ success: true, storefront: {
        categoryHeading: settings.categoryHeading,
        categoryText: settings.categoryText,
        featuredHeading: settings.featuredHeading,
        aboutHeading: settings.aboutHeading,
        aboutText: settings.aboutText,
        helpHeading: settings.helpHeading,
        helpText: settings.helpText,
      } });
    } catch (error) {
      return res.status(500).json({ error: "Unable to save storefront content" });
    }
  }
}

module.exports = new StorefrontController();

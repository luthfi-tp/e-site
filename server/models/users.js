const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      maxlength: 32,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      index: { unique: true },
      match: /^([a-zA-Z0-9_\.\-])+\@(([a-zA-Z0-9\-])+\.)+([a-zA-Z0-9]{2,4})+$/,
    },
    password: {
      type: String,
      required: true,
    },
    userRole: {
      type: Number,
      required: true,
    },
    phoneNumber: {
      type: Number,
    },
    staffRole: { type: String, enum: ['manager', 'orders', 'catalog', 'marketing', 'viewer', ''], default: '' },
    customerGroup: { type: String, default: 'General', maxlength: 80 },
    marketingConsent: { type: Boolean, default: false },
    whatsappConsent: { type: Boolean, default: false },
    userImage: {
      type: String,
      default: "user.png",
    },
    verified: {
      type: String,
      default: false,
    },
    secretKey: {
      type: String,
      default: null,
    },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
    history: {
      type: Array,
      default: [],
    },
    addresses: {
      type: [{
        label: { type: String, default: "Home" },
        name: String,
        phone: String,
        address: String,
        city: String,
        state: String,
        postalCode: String,
      }],
      default: [],
    },
  },
  { timestamps: true }
);

const userModel = mongoose.model("users", userSchema);
module.exports = userModel;

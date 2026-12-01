const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const orderSchema = new mongoose.Schema(
  {
    allProduct: [
      {
        id: { type: ObjectId, ref: "products" },
        quantitiy: Number,
        variantId: String,
        variantLabel: String,
        name: String,
        unitPrice: Number,
        unitCost: Number,
        hsn: String,
      },
    ],
    user: {
      type: ObjectId,
      ref: "users",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    transactionId: {
      type: String,
      required: true,
    },
    orderCode: { type: String, unique: true, sparse: true, index: true },
    invoiceNumber: { type: String, unique: true, sparse: true },
    pricing: mongoose.Schema.Types.Mixed,
    seller: mongoose.Schema.Types.Mixed,
    paymentMethod: { type: String, default: 'Online', enum: ['Online', 'COD'] },
    codVerified: { type: Boolean, default: false },
    codNote: String,
    refundLock: { type: Boolean, default: false },
    refundSyncUntil: Date,
    refundSyncToken: String,
    refunds: [{ reference: String, providerId: String, amount: Number, status: String, reason: String, at: { type: Date, default: Date.now } }],
    paymentHistory: [{ at: { type: Date, default: Date.now }, status: String, note: String, amount: Number }],
    checkoutKey: { type: String, unique: true, sparse: true },
    sessionId: String,
    shipment: { courier: String, trackingNumber: String, trackingUrl: String },
    deliveryAttempts: [{ at: { type: Date, default: Date.now }, note: String }],
    shipmentEvents: [{ eventId: String, at: { type: Date, default: Date.now }, status: String, note: String }],
    address: {
      type: String,
      required: true,
    },
    customerName: { type: String, default: "" },
    city: { type: String, default: "" },
    state: { type: String, default: "" },
    postalCode: { type: String, default: "" },
    shippingCharge: { type: Number, default: 0 },
    phone: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      default: "Confirmed",
      enum: [
        "Confirmed",
        "Not processed",
        "Processing",
        "Packed",
        "Shipped",
        "Delivered",
        "Cancelled",
      ],
    },
    paymentStatus: { type: String, enum: ["Pending", "Paid", "Failed", "Refunded", "Partially refunded"], default: "Paid" },
  },
  { timestamps: true }
);

const orderModel = mongoose.model("orders", orderSchema);
module.exports = orderModel;

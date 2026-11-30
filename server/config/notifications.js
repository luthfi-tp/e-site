const https = require("https");

const requestJson = (options, payload) => new Promise((resolve, reject) => {
  const request = https.request(options, (response) => {
    let body = "";
    response.on("data", (chunk) => { body += chunk; });
    response.on("end", () => {
      if (response.statusCode >= 200 && response.statusCode < 300) return resolve(body);
      reject(new Error(`Notification provider returned ${response.statusCode}`));
    });
  });
  request.on("error", reject);
  request.setTimeout(10000, () => request.destroy(new Error("Notification provider timed out")));
  request.write(payload);
  request.end();
});

const sendEmail = async (to, subject, text) => {
  if (!process.env.RESEND_API_KEY || !process.env.NOTIFICATION_FROM_EMAIL || !to) return;
  const body = JSON.stringify({ from: process.env.NOTIFICATION_FROM_EMAIL, to: [to], subject, text });
  await requestJson({ hostname: "api.resend.com", path: "/emails", method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) } }, body);
};

const sendSMS = async (to, message) => {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, TWILIO_MESSAGING_SERVICE_SID } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || (!TWILIO_FROM_NUMBER && !TWILIO_MESSAGING_SERVICE_SID) || !to) return;
  const params = new URLSearchParams({ To: String(to), Body: message });
  if (TWILIO_MESSAGING_SERVICE_SID) params.set("MessagingServiceSid", TWILIO_MESSAGING_SERVICE_SID);
  else params.set("From", TWILIO_FROM_NUMBER);
  const body = params.toString();
  const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
  await requestJson({ hostname: "api.twilio.com", path: `/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, method: "POST", auth: `${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`, headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) } }, body);
};

const safeNotify = (promises) => Promise.all(promises.map((promise) => promise.catch((error) => console.error("Notification delivery failed:", error.message))));

exports.sendOrderConfirmation = (order, user) => {
  const reference = order.orderCode || String(order._id);
  const address = [order.address, order.city, order.state, order.postalCode].filter(Boolean).join(", ");
  const confirmation = order.paymentMethod === 'COD' ? 'Your cash-on-delivery order is received and awaits verification. Payment is due on delivery.' : 'Your payment is confirmed and your order is being processed.';
  const message = `Hayroo: order ${reference} confirmed. ${confirmation} Total ₹${Number(order.amount).toFixed(2)}.`;
  const subject = `Hayroo order confirmed (${reference})`;
  const email = sendEmail(user.email, subject, `Hi ${order.customerName || user.name},\n\n${confirmation}\nOrder: ${reference}\nTotal: ₹${Number(order.amount).toFixed(2)}\nDelivery address: ${address}\n\nView your orders and invoices: ${process.env.FRONTEND_URL || 'http://localhost:3000'}/user/orders\n\nThank you for shopping with Hayroo.`);
  const sms = sendSMS(order.phone, message);
  return safeNotify([email, sms]);
};

exports.sendStatusUpdate = (order) => {
  const user = order.user || {};
  const reference = order.orderCode || String(order._id);
  const subject = `Hayroo order ${reference}: ${order.status}`;
  const message = `Hayroo: order ${reference} status updated to ${order.status}.`;
  const email = sendEmail(user.email, subject, `Hi ${order.customerName || user.name || "there"},\n\nYour Hayroo order status is now: ${order.status}.\nOrder: ${reference}\n\nThank you.`);
  const sms = sendSMS(order.phone, message);
  return safeNotify([email, sms]);
};

exports.sendPasswordReset = (email, name, token) => {
  const base = String(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
  const link = `${base}/reset-password?token=${encodeURIComponent(token)}`;
  return safeNotify([sendEmail(email, "Reset your Hayroo password", `Hi ${name || "there"},\n\nUse this link to reset your password. It expires in 30 minutes.\n${link}\n\nIf you did not request this, you can ignore this email.`)]);
};
exports.sendMarketing = async (email, subject, message) => {
  if (!process.env.RESEND_API_KEY || !process.env.NOTIFICATION_FROM_EMAIL) throw new Error('Set up email in Connections before sending');
  const base = String(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '');
  return sendEmail(email, subject, `${message}\n\nManage email preferences: ${base}/user/orders`);
};

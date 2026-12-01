# Inventory and fulfillment

## Private seller controls

The seller's panel is `/super-admin`. It has 27 feature switches and a Save button. Switches apply to this installation and database. This is not a shared multi-tenant platform or a central panel controlling unrelated deployments.

Only existing account IDs listed in the **server-only** `SUPER_ADMIN_USER_IDS` setting can open or update the panel. Shop owners in `ADMIN_EMAILS` and all staff roles are denied. Signup, staff management and shop settings cannot grant super-admin access. If the setting is missing, nobody has access. The server rechecks the account ID on each request.

To activate the seller's existing login, run from the `server` directory:

```sh
node scripts/secure-auth.js
node scripts/configure-super-admin.js your-existing-login@email.com
```

The account setup command sets only `SUPER_ADMIN_USER_IDS` in the ignored `server/.env.private`; it does not create an account, alter its password or share secrets. Restart the backend, sign in again, then open `/super-admin`. In hosted environments where configuration is managed externally, set this account's MongoDB ID through the hosting provider instead. Keep `ADMIN_EMAILS` for the buyer's shop-owner login.

The login secret now comes from `JWT_SECRET`, with no hardcoded fallback. `secure-auth.js` creates a random secret in `server/.env.private` if one is missing or too short, without printing it. Existing tokens signed with the former shared secret stop working after restart. Use a different private secret for every buyer's installation; never commit private environment files or hand their credentials to a shop admin. Existing hosting environment variables take priority over the local private file.

The seller must retain control of hosting, environment secrets, the database and deployment source to enforce exclusive control. A buyer with those infrastructure privileges can change or remove the application restrictions. Do not promise exclusive control over a source-code handover.

All features default to enabled to preserve existing shops. Disabled modules are blocked at their API endpoints and hidden from corresponding screens. The interface refreshes switches every 30 seconds and on focus; API enforcement applies immediately after saving. Parent switches turn dependent features off without erasing their individual choices. Saved orders/products and existing tax, navigation and staff configuration are preserved. A disabled tax/menu/staff switch disables management of those settings; it does not erase existing configuration. Basic catalog browsing, sign-in and viewing existing customer orders remain available. Disabling inventory disables advanced stock/variant tools; checkout still checks and deducts stock.

Online payment webhooks and completion of previously captured online payments remain available when new checkout is disabled. This avoids dropping money already paid. Super-admin access itself cannot be disabled with a shop feature switch. Switch changes are recorded in their own private history; stale saves return a conflict instead of overwriting a newer change.

Security checks: `node --test config/features.test.js` from `server`. They exercise role denial, dependent switches, direct API gating, legacy paths, policy failures and stale/invalid updates without modifying the shop database.

Open Admin → Stock or Shipping. Existing Store management links also remain available.

Inventory supports size/color/SKU variants, stock per variant, per-product low stock thresholds, adjustment reasons and history. Enter several quantities then use Save bulk stock. Partial failures are reported; refresh before retrying failed rows. Orders deduct the selected variant and aggregate stock atomically per product; a failed checkout restores deducted stock. Use inventory controls for variant stock; the ordinary product editor preserves variant totals.

Shipping supports courier assignment, tracking reference, HTTPS tracking link, shipment status, delivery attempt notes, and a printable packing/shipping label. This is a store-generated address label, not a purchased courier postage label.

## Automatic courier updates

Set a strong `COURIER_WEBHOOK_SECRET` in the server environment. Configure your courier integration or adapter to POST to `/api/order/courier-webhook` with header `x-courier-secret` equal to this secret:

```json
{
  "courier": "Your courier",
  "trackingNumber": "AWB123",
  "eventId": "unique-provider-event-id",
  "status": "Shipped",
  "note": "Parcel collected",
  "deliveryAttempt": false
}
```

Courier and tracking number must match the shipment saved in admin. Statuses accepted: Confirmed, Processing, Packed, Shipped, Delivered, Cancelled. Duplicate event IDs are ignored. Delivered/cancelled orders ignore later courier events. Customer status notifications use the existing email/SMS configuration. Provider-specific payloads require an adapter to this format; no courier account or credentials are bundled.

## Daily admin guide

- **Returns:** Customers sign in and use My orders to request a return or exchange after delivery. Approve or reject, add a customer-visible note, then mark the item received. Refunds are handled under Payments. Record the replacement courier and tracking number for exchanges. Requests cover the order; use the reason to identify the affected items. Inspect returned goods and adjust sellable stock on the Stock page. Replacement stock is also adjusted there with an exchange reason.
- **Payments:** Shows payment attempts, order payments and refund history. Verify COD customers before fulfillment; record cash collection only after receiving it. Online full or partial refunds use Razorpay. COD refunds record money returned outside the website and require a bank/cash reference. Pending refunds reserve that amount. If the provider times out, the order is blocked from another refund until reconciled. Wait two minutes before refreshing an interrupted refund. If a request remains unconfirmed, check Razorpay with its reference before any manual intervention.
- **Business & tax:** Enter business name, address, GSTIN, home state, invoice prefix, tax rate and optional destination-state rates. Tax is added to product prices after discounts; shipping is excluded from the taxable base. All products use the configured rate. Confirm the rates and treatment with your accountant before enabling. Settings affect new orders only.
- **Invoices:** Orders receive sequential invoice numbers and retain price, tax and seller snapshots. Admin and customers can download an HTML invoice, open it and choose Print / Save as PDF. Legacy orders retain receipts without invented historical tax details. Credit notes and statutory GST filing are not implemented.
- **Customers:** Assign a plain group name such as Wholesale or Repeat buyers. Customers manage email/WhatsApp consent in My orders.
- **Email campaigns:** Save and review a draft before sending. Only opted-in customers in the chosen group receive it. Failed recipients are listed by count; a campaign in Needs review is not automatically resent.
- **Saved carts:** Signed-in customers' carts become eligible after one hour of inactivity. Send at most one consent-based reminder per 24 hours. Customers sign in and restore their cart from My orders. A failed/uncertain send remains subject to the cooldown to avoid duplicate messages.
- **Order tools / Product tools:** Select multiple records to update status or visibility. Completed/cancelled orders are not reopened by bulk actions. Unverified COD orders are skipped. Product CSV import requires a preview; each row's outcome is reported. Export provides the column format. Upload images in Products first, then use their filenames in CSV. Variant stock is managed on Stock, not via CSV.
- **Staff access:** Owner grants access to an existing account using its email. Orders, Products, Marketing, Reports and Manager roles are available. Staff must sign in again. Permissions are checked by the server as well as the UI. Business settings, staff, connections and activity history are owner-only.
- **Activity history:** Records successful admin mutations with staff identity, timestamp and affected record. Existing history cannot be reconstructed. Courier events are kept on shipments; checkout stock movements are kept on products.
- **Reports:** Sales net of processed refunds, average order value, repeat buyers in the selected period, tracked sessions, paid-session conversion, and estimated merchandise margin. Session tracking starts with this update. Missing historical product costs suppress margin instead of inventing it. Margin excludes overhead, advertising and payment fees and is not accounting profit.
- **Shop menu:** Edit links in display order. Clear all links to restore the existing category menu. Product and category search titles/descriptions are edited in Product tools. Metadata is applied by the React client; server-rendered social previews are not included.

## Service setup (deployment administrator)

Use Node 18+ and the existing MongoDB connection. Restart the backend after changing environment settings. Keep secrets only in server configuration, never client code or committed files.

| Service | Server settings | Activation |
| --- | --- | --- |
| Owner | `ADMIN_EMAILS` | Comma-separated owner emails; account must have admin role |
| Payments/refunds | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Client public key must match the same account and test/live mode |
| Payment events | `RAZORPAY_WEBHOOK_SECRET` | Configure `/api/razorpay/webhook` with `payment.captured` and `payment.failed`; original-body HMAC is verified |
| Email | `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL`, `FRONTEND_URL` | Verified sender domain and public frontend URL |
| Shiprocket | `SHIPROCKET_TOKEN` | Save the shipment AWB, then Refresh courier status |
| Automatic Shiprocket updates | `COURIER_AUTO_SYNC=true` | Courier name must be `Shiprocket`; active shipments refresh every 15 minutes while server is running |
| Other couriers | `COURIER_WEBHOOK_SECRET` | Use the normalized adapter endpoint documented above |
| WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE`, `WHATSAPP_API_VERSION`, optional `WHATSAPP_LANGUAGE` | Meta-approved template with two body variables: order number and status; customer must opt in |

Connections shows configuration presence, not successful authentication. Refresh tokens according to provider requirements. WhatsApp sends are explicit admin actions. Shipping labels are printable address/packing labels; shipment purchasing and courier-generated barcoded labels are not included.

Captured payment attempts without a matching order need review in Razorpay and the order list. A browser interruption after payment or stock changing during checkout can leave a captured payment requiring manual resolution. Do not ask a customer to pay twice before reviewing it.

Provider references: [Razorpay webhook validation](https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md), [Shiprocket API](https://apidocs.shiprocket.in/), [Meta WhatsApp documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/).

## Before launch

Configure real credentials, GST details, shipping/return policies and consent text; verify provider test-mode payments/refunds, delivery events, email, staff permissions and checkout on mobile. Database indexes for unique order codes, checkout keys, return requests and invoice numbers must be created successfully. Arrange database/uploads backups, HTTPS and production monitoring. This update has not exercised live payouts, messages or courier accounts.

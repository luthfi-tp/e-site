# Inventory and fulfillment

Open Admin → Store management → Inventory & variants or Shipping & fulfillment.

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

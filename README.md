# Hayroo Store

Hayroo is a full-stack e-commerce storefront with customer accounts, product discovery, cart and checkout, order tracking, reviews, and an admin workspace for catalog, inventory, shipping and order management.

## Stack

- Frontend: React and React Router
- Backend: Node.js, Express and Mongoose
- Database: MongoDB
- Payments: Razorpay and optional Braintree integration

## Local development

Install dependencies in `client` and `server`, configure the environment files from the matching `.env.example` files, then run:

```bash
cd server && npm run start:dev
cd client && npm start
```

The storefront runs on `http://localhost:3000` and the API runs on `http://localhost:8000`.

See [GETTING_STARTED.md](GETTING_STARTED.md) for environment configuration, deployment guidance, admin access, notifications and troubleshooting.

## Customer information pages

The storefront includes About, Contact, Shipping, Returns, Cancellation, Payment and Delivery, Privacy, Terms, and FAQ pages. Review and customize the policy wording for the merchant’s business and jurisdiction before production launch.

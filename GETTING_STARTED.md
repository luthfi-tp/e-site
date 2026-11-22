# Hayroo E-Commerce — Complete Starter & Development Guide

Welcome to **Hayroo**, a full-stack MERN (MongoDB, Express.js, React, Node.js) e-commerce web application with admin controls and Braintree payment processing.

---

## 📌 Architecture & Tech Stack

> [!NOTE]
> **Tech Stack Note**: The original root `README.md` contained conflicting promotional text for a PostgreSQL/Redis course. The **actual codebase** runs strictly on:
> * **Backend**: Node.js, Express.js (`4.17`), Mongoose (`5.9`), JWT, BcryptJS, Multer, Braintree SDK.
> * **Database**: MongoDB (runs on port `27017`).
> * **Frontend**: React (`16.13`), React Router v5, TailwindCSS / Bootstrap 4, Axios, Braintree Drop-in React UI.

---

## 📋 Prerequisites

Before running the project, ensure you have:
* **Node.js** (v16+ or modern v20–v26)
* **npm** (v7+)
* **MongoDB Community Server** installed and running locally

### Checking Prerequisites
```bash
node -v
npm -v
mongosh --eval "db.adminCommand('ping')"
```

If MongoDB is not running (on macOS with Homebrew):
```bash
brew services start mongodb/brew/mongodb-community
```

---

## ⚙️ Environment Configuration

Both the `server` and `client` require `.env` files in their respective folders.

### 1. Backend: `server/.env`
Located at `server/.env`:
```ini
DATABASE=mongodb://127.0.0.1:27017/ecommerce
PORT=8000
BRAINTREE_MERCHANT_ID=n74dc2kw9g3ws389
BRAINTREE_PUBLIC_KEY=bgytmgzhz5f6t2tg
BRAINTREE_PRIVATE_KEY=e6f226166da99d874f00008f0bba14fe
```
* **DATABASE**: Local MongoDB connection string (`mongodb://127.0.0.1:27017/ecommerce`).
* **PORT**: Backend listening port (default `8000`).
* **BRAINTREE_\***: Sandbox credentials for card payments. Pre-filled with repository test sandbox keys. To use your own sandbox, generate keys at [Braintree Sandbox](https://sandbox.braintreegateway.com/).

### 2. Frontend: `client/.env`
Located at `client/.env`:
```ini
REACT_APP_API_URL=http://localhost:8000
```
Points the React app to the backend Express server.

---

## 🚀 Step-by-Step Installation & Running

### Step 1: Install Dependencies

#### Backend:
```bash
cd server
npm install
```

#### Frontend:
Due to React 16 peer-dependency compatibility with `notistack`:
```bash
cd client
npm install --legacy-peer-deps
```

---

### Step 2: Start the Servers

You need two separate terminal windows (one for backend, one for frontend).

#### Terminal 1 — Backend (`server`):
```bash
cd server
npm run start:dev
```
* Runs `nodemon app.js`.
* Automatically creates upload folders: `public/uploads/categories`, `public/uploads/customize`, `public/uploads/products`.
* Connects to MongoDB on port 27017.
* Listens on **[http://localhost:8000](http://localhost:8000)**.

#### Terminal 2 — Frontend (`client`):
```bash
cd client
npm start
```
* Automatically includes `NODE_OPTIONS=--openssl-legacy-provider` for compatibility with Node 17+.
* Compiles the React app and opens **[http://localhost:3000](http://localhost:3000)**.

---

## 🌐 Application URLs

| Service | Port | URL | Description |
| :--- | :--- | :--- | :--- |
| **Frontend Store** | `3000` | [http://localhost:3000](http://localhost:3000) | Main shopping interface & customer account |
| **Admin Dashboard** | `3000` | [http://localhost:3000/admin/dashboard](http://localhost:3000/admin/dashboard) | Admin management (requires login) |
| **Backend API** | `8000` | [http://localhost:8000](http://localhost:8000) | Express REST API server |

---

## 🛡️ Admin Panel & Roles Guide

### How User Roles Work
In `server/models/users.js` and `server/controller/auth.js`:
* `userRole: 0` → Regular Customer
* `userRole: 1` → Admin

> [!IMPORTANT]
> By default in this repository (`server/controller/auth.js`, line 84), **every new user who registers is assigned `userRole: 1` (Admin)**.

### Accessing the Admin Panel:
1. Open [http://localhost:3000](http://localhost:3000).
2. Click the **User / Profile icon** in the top right.
3. Click **Create an account** (Sign up) and register with:
   * **Name**: 3 to 25 characters
   * **Email**: Valid email
   * **Password**: Minimum 8 characters
4. Log in with your new credentials.
5. Click the **User / Profile icon** again → Select **Admin Panel** (or navigate to `/admin/dashboard`).

### Admin Capabilities:
* **Dashboard** (`/admin/dashboard`): Sales overview, today's revenue, order counts.
* **Categories** (`/admin/dashboard/categories`): Add, edit, or remove product categories with images.
* **Products** (`/admin/dashboard/products`): Add, update, stock, pricing, and upload product images.
* **Orders** (`/admin/dashboard/orders`): View customer orders, payment status, and update shipment progress.

---

## 📁 Project Directory Map

```text
Hayroo/
├── client/                     # Frontend React Application
│   ├── public/                 # Static HTML template & assets
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/          # Admin UI (dashboard, products, categories, orders)
│   │   │   └── shop/           # Customer UI (home, product details, cart, checkout)
│   │   ├── App.js              # Root React component & Layout context
│   │   └── index.js            # React DOM render entry
│   ├── .env                    # React environment (REACT_APP_API_URL)
│   └── package.json            # Client dependencies & scripts
│
├── server/                     # Backend Node/Express Application
│   ├── config/                 # DB connection, upload folders, helper utils
│   ├── controller/             # Business logic (auth, products, orders, categories, braintree)
│   ├── middleware/             # JWT auth validation & role authorization checks
│   ├── models/                 # Mongoose schemas (users, products, categories, orders)
│   ├── routes/                 # Express API route endpoints
│   ├── public/uploads/         # Uploaded images storage
│   ├── app.js                  # Main Express app initialization
│   ├── .env                    # Backend environment config
│   └── package.json            # Server dependencies & scripts
│
└── GETTING_STARTED.md          # This complete starter documentation
```

---

## 🛠️ Common Gotchas & Troubleshooting

### 1. `Cannot GET /` on `http://localhost:8000`
* **Cause**: Port 8000 is the **backend API server**, not the frontend website.
* **Solution**: Go to **[http://localhost:3000](http://localhost:3000)** for the web store. The root `/` on port 8000 now returns a JSON confirmation status.

### 2. `ERR_OSSL_EVP_UNSUPPORTED`
* **Cause**: Node.js v17+ using a newer OpenSSL version than Webpack 4 / CRA 3.4.1.
* **Solution**: Use `NODE_OPTIONS=--openssl-legacy-provider npm start` (already configured in `client/package.json`).

### 3. npm Dependency Resolution Conflicts (`ERESOLVE`)
* **Cause**: Upstream peer dependency conflict in `notistack` requiring React 17+.
* **Solution**: Always install client dependencies with:
  ```bash
  cd client && npm install --legacy-peer-deps
  ```

### 4. Database Connection Errors (`MongoServerSelectionError`)
* **Cause**: Local MongoDB service is not running.
* **Solution**: Start the service:
  ```bash
  brew services start mongodb/brew/mongodb-community
  ```

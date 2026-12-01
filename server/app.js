/* 

================== Most Important ==================
* Issue 1 :
In uploads folder you need create 3 folder like bellow.
Folder structure will be like: 
public -> uploads -> 1. products 2. customize 3. categories
*** Now This folder will automatically create when we run the server file

* Issue 2:
For admin signup just go to the auth 
controller then newUser obj, you will 
find a role field. role:1 for admin signup & 
role: 0 or by default it for customer signup.
go user model and see the role field.

*/

const express = require("express");
const app = express();
require("dotenv").config();
const mongoose = require("mongoose");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const cors = require("cors");

// Import Router
const authRouter = require("./routes/auth");
const categoryRouter = require("./routes/categories");
const productRouter = require("./routes/products");
const brainTreeRouter = require("./routes/braintree");
const razorpayRouter = require("./routes/razorpay");
const orderRouter = require("./routes/orders");
const usersRouter = require("./routes/users");
const customizeRouter = require("./routes/customize");
const adminRouter = require("./routes/admin");
const couponsRouter = require("./routes/coupons");
const shippingRouter = require("./routes/shipping");
const storefrontRouter = require("./routes/storefront");
// Import Auth middleware for check user login or not~
const { loginCheck } = require("./middleware/auth");
const CreateAllFolder = require("./config/uploadFolderCreateScript");

/* Create All Uploads Folder if not exists | For Uploading Images */
CreateAllFolder();

// Database Connection
mongoose
  .connect(process.env.DATABASE, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
  })
  .then(() =>
    console.log(
      "==============Mongodb Database Connected Successfully=============="
    )
  )
  .catch((err) => console.log("Database Not Connected !!!"));

// Middleware
app.use(morgan("dev"));
app.use(cookieParser());
app.use(cors({
  origin: [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
  ],
  credentials: true,
}));
app.use(express.static("public"));
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: '2mb', verify: (req, res, buffer) => { req.rawBody = buffer; } }));

// Routes
app.get('/api/features', async (req, res) => {
  try { res.set('Cache-Control', 'no-store').json({ features: (await require('./config/features').load()).features }); }
  catch (e) { res.status(503).json({ error: 'Feature settings unavailable' }); }
});
app.use('/api/super-admin', require('./routes/superAdmin'));
app.use(require('./config/features').gate);
app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "Hayroo Backend API is running",
    frontend: "http://localhost:3000",
  });
});
app.use("/api", authRouter);
app.use("/api/user", usersRouter);
app.use("/api/category", categoryRouter);
app.use("/api/product", productRouter);
app.use("/api", brainTreeRouter);
app.use("/api", razorpayRouter);
app.use("/api/order", orderRouter);
app.use("/api/customize", customizeRouter);
app.use("/api/admin", adminRouter);
app.use("/api/coupons", couponsRouter);
app.use("/api/shipping", shippingRouter);
app.use("/api/storefront", storefrontRouter);
app.use('/api/commerce', require('./routes/commerce'));
app.use('/api/catalog-tools', require('./routes/catalogTools'));
app.use('/api/integrations', require('./routes/integrations'));
require('./config/courierSync').start();

// Run Server
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log("Server is running on ", PORT);
});

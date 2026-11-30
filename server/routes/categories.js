const express = require("express");
const router = express.Router();
const categoryController = require("../controller/categories");
const multer = require("multer");
const { loginCheck, isAdmin } = require("../middleware/auth");

// Image Upload setting
var storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./public/uploads/categories");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "_" + file.originalname);
  },
});

const upload = multer({ storage: storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype) ? cb(null, true) : cb(new Error("Only PNG, JPG, WEBP or GIF images are allowed")) });

router.get("/all-category", categoryController.getAllCategory);
router.post(
  "/add-category",
  loginCheck, isAdmin,
  upload.single("cImage"),
  categoryController.postAddCategory
);
router.post("/edit-category", loginCheck, isAdmin, upload.single("cImage"), categoryController.postEditCategory);
router.post(
  "/delete-category",
  loginCheck, isAdmin,
  categoryController.getDeleteCategory
);

module.exports = router;

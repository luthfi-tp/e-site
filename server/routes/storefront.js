const express = require("express");
const router = express.Router();
const controller = require("../controller/storefront");

router.get("/", controller.get);

module.exports = router;

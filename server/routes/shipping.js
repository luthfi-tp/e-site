const express = require("express");
const router = express.Router();
const controller = require("../controller/shipping");

router.get("/", controller.get);
module.exports = router;

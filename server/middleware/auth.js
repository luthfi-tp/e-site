const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config/keys");
const userModel = require("../models/users");

exports.loginCheck = (req, res, next) => {
  try {
    let token = req.headers.token || req.headers.authorization;
    if (!token) return res.status(401).json({ error: "You must be logged in" });
    token = token.replace("Bearer ", "");
    req.userDetails = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({
      error: "You must be logged in",
    });
  }
};

exports.isAuth = (req, res, next) => {
  let { loggedInUserId } = req.body;
  if (
    !loggedInUserId ||
    !req.userDetails._id ||
    loggedInUserId != req.userDetails._id
  ) {
    return res.status(403).json({ error: "You are not authenticate" });
  }
  next();
};

exports.isAdmin = async (req, res, next) => {
  try {
    const userId = req.userDetails && req.userDetails._id;
    const reqUser = userId ? await userModel.findById(userId) : null;
    const allowedEmails = (process.env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
    if (!reqUser || reqUser.userRole !== 1 || !allowedEmails.includes(reqUser.email.toLowerCase())) return res.status(403).json({ error: "Access denied" });
    next();
  } catch (err) {
    return res.status(403).json({ error: "Access denied" });
  }
};

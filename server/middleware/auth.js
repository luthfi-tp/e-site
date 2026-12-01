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
    const owner = require('../config/features').isSuperAdmin(reqUser) || (reqUser && reqUser.userRole === 1 && allowedEmails.includes(reqUser.email.toLowerCase()));
    const { permissions, area } = require('../config/commerceRules');
    if (!owner && (!reqUser || !reqUser.staffRole || !(permissions[reqUser.staffRole] || []).includes(area(req.originalUrl.split('?')[0])))) return res.status(403).json({ error: 'Your staff role does not have access to this page or action' });
    req.adminUser = reqUser;
    req.isOwner = Boolean(owner);
    if (!['GET', 'HEAD'].includes(req.method)) {
      const send = res.json.bind(res);
      res.json = (body) => {
        if (res.statusCode < 400 && !(body && body.error)) {
          require('../models/commerce').Audit.create({ actor: reqUser._id, actorName: reqUser.name, action: `${req.method} ${req.originalUrl.split('?')[0]}`, target: String(req.params.id || req.body.oId || req.body.pId || req.body.id || ''), summary: 'Admin action completed' }).catch((e) => console.error('Audit write failed', e.message));
        }
        return send(body);
      };
    }
    next();
  } catch (err) {
    return res.status(403).json({ error: "Access denied" });
  }
};

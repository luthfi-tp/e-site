const { toTitleCase, validateEmail } = require("../config/function");
const bcrypt = require("bcryptjs");
const userModel = require("../models/users");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const notifications = require("../config/notifications");
const { JWT_SECRET } = require("../config/keys");

class Auth {
  async requestPasswordReset(req, res) {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (email) {
      const user = await userModel.findOne({ email });
      if (user) {
        const token = crypto.randomBytes(32).toString("hex");
        user.passwordResetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
        user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await user.save();
        notifications.sendPasswordReset(user.email, user.name, token);
      }
    }
    return res.json({ message: "If an account matches that email, a reset link will be sent." });
  }

  async resetPassword(req, res) {
    const { token, password } = req.body;
    if (!token || typeof password !== "string" || password.length < 8 || password.length > 255) return res.status(400).json({ error: "Enter a valid reset link and a password of at least 8 characters." });
    const tokenHash = crypto.createHash("sha256").update(String(token)).digest("hex");
    const user = await userModel.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } });
    if (!user) return res.status(400).json({ error: "This reset link is invalid or has expired. Request a new one." });
    user.password = bcrypt.hashSync(password, 10);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();
    return res.json({ success: "Password reset successfully. You can now sign in." });
  }

  async isAdmin(req, res) {
    let loggedInUserId = req.userDetails && req.userDetails._id;
    try {
      let loggedInUserRole = await userModel.findById(loggedInUserId);
      res.json({ role: loggedInUserRole.userRole });
    } catch {
      res.status(404);
    }
  }

  async allUser(req, res) {
    try {
      let allUser = await userModel.find({}).select("name email phoneNumber userImage verified userRole createdAt updatedAt");
      res.json({ users: allUser });
    } catch {
      res.status(404);
    }
  }

  /* User Registration/Signup controller  */
  async postSignup(req, res) {
    let { name, email, password, cPassword } = req.body;
    let error = {};
    if (!name || !email || !password || !cPassword) {
      error = {
        ...error,
        name: "Filed must not be empty",
        email: "Filed must not be empty",
        password: "Filed must not be empty",
        cPassword: "Filed must not be empty",
      };
      return res.json({ error });
    }

    // Check if password and confirm password are the same
    if (password !== cPassword) {
      error = {
        ...error,
        cPassword: "Passwords do not match"
      };
      return res.json({ error });
    }

    if (name.length < 3 || name.length > 25) {
      error = { ...error, name: "Name must be 3-25 charecter" };
      return res.json({ error });
    } else {
      if (validateEmail(email)) {
        name = toTitleCase(name);
        if ((password.length > 255) | (password.length < 8)) {
          error = {
            ...error,
            password: "Password must be 8 charecter",
            name: "",
            email: "",
          };
          return res.json({ error });
        } else {
          // If Email & Number exists in Database then:
          try {
            password = bcrypt.hashSync(password, 10);
            const data = await userModel.findOne({ email: email });
            if (data) {
              error = {
                ...error,
                password: "",
                name: "",
                email: "Email already exists",
              };
              return res.json({ error });
            } else {
              let newUser = new userModel({
                name,
                email,
                password,
                // Only addresses explicitly configured by the owner may register as admins.
                userRole: (process.env.ADMIN_EMAILS || "")
                  .split(",")
                  .map((address) => address.trim().toLowerCase())
                  .includes(email.toLowerCase()) ? 1 : 0,
              });
              newUser
                .save()
                .then((data) => {
                  return res.json({
                    success: "Account create successfully. Please login",
                  });
                })
                .catch((err) => {
                  console.log(err);
                });
            }
          } catch (err) {
            console.log(err);
          }
        }
      } else {
        error = {
          ...error,
          password: "",
          name: "",
          email: "Email is not valid",
        };
        return res.json({ error });
      }
    }
  }

  /* User Login/Signin controller  */
  async postSignin(req, res) {
    let { email, password } = req.body;
    if (!email || !password) {
      return res.json({
        error: "Fields must not be empty",
      });
    }
    try {
      const data = await userModel.findOne({ email: email });
      if (!data) {
        return res.json({
          error: "Invalid email or password",
        });
      } else {
        const login = await bcrypt.compare(password, data.password);
        if (login) {
          const allowedAdmins = (process.env.ADMIN_EMAILS || "").split(",").map((address) => address.trim().toLowerCase()).filter(Boolean);
          const role = require('../config/features').isSuperAdmin(data) || (data.userRole === 1 && (allowedAdmins.includes(data.email.toLowerCase()) || require('../config/commerceRules').permissions[data.staffRole])) ? 1 : 0;
          const token = jwt.sign(
            { _id: data._id, role },
            JWT_SECRET
          );
          const encode = jwt.verify(token, JWT_SECRET);
          return res.json({
            token: token,
            user: encode,
          });
        } else {
          return res.json({
            error: "Invalid email or password",
          });
        }
      }
    } catch (err) {
      console.log(err);
    }
  }
}

const authController = new Auth();
module.exports = authController;

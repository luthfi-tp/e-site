const userModel = require("../models/users");
const bcrypt = require("bcryptjs");

class User {
  async getAllUser(req, res) {
    try {
      let Users = await userModel
        .find({})
        .select("name email phoneNumber userImage verified userRole createdAt updatedAt")
        .sort({ _id: -1 });
      if (Users) {
        return res.json({ Users });
      }
    } catch (err) {
      console.log(err);
    }
  }

  async getSingleUser(req, res) {
    let { uId } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(uId)) return res.status(403).json({ error: "Access denied" });
    if (!uId) {
      return res.json({ error: "All filled must be required" });
    } else {
      try {
        let User = await userModel
          .findById(uId)
          .select("name email phoneNumber userImage updatedAt createdAt addresses");
        if (User) {
          return res.json({ User });
        }
      } catch (err) {
        console.log(err);
      }
    }
  }

  async postAddUser(req, res) {
    let { allProduct, user, amount, transactionId, address, phone } = req.body;
    if (
      !allProduct ||
      !user ||
      !amount ||
      !transactionId ||
      !address ||
      !phone
    ) {
      return res.json({ message: "All filled must be required" });
    } else {
      try {
        let newUser = new userModel({
          allProduct,
          user,
          amount,
          transactionId,
          address,
          phone,
        });
        let save = await newUser.save();
        if (save) {
          return res.json({ success: "User created successfully" });
        }
      } catch (err) {
        return res.json({ error: error });
      }
    }
  }

  async postEditUser(req, res) {
    let { uId, name, phoneNumber, addresses } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(uId)) return res.status(403).json({ error: "Access denied" });
    if (!uId || !name || !phoneNumber) {
      return res.json({ message: "All filled must be required" });
    } else {
      const safeAddresses = Array.isArray(addresses) ? addresses.slice(0, 10).map((item) => ({
        label: String(item.label || "Home").trim().slice(0, 40),
        name: String(item.name || "").trim().slice(0, 80),
        phone: String(item.phone || "").trim().slice(0, 24),
        address: String(item.address || "").trim().slice(0, 300),
        city: String(item.city || "").trim().slice(0, 80),
        state: String(item.state || "").trim().slice(0, 80),
        postalCode: String(item.postalCode || "").trim().slice(0, 10),
      })).filter((item) => item.address && item.city && item.state && item.postalCode) : undefined;
      const update = {
        name: name,
        phoneNumber: phoneNumber,
        updatedAt: Date.now(),
      };
      if (safeAddresses) update.addresses = safeAddresses;
      let currentUser = userModel.findByIdAndUpdate(uId, update, { new: true });
      currentUser.exec((err, result) => {
        if (err) console.log(err);
        return res.json({ success: "User updated successfully" });
      });
    }
  }

  async getDeleteUser(req, res) {
    let { oId, status } = req.body;
    if (!oId || !status) {
      return res.json({ message: "All filled must be required" });
    } else {
      let currentUser = userModel.findByIdAndUpdate(oId, {
        status: status,
        updatedAt: Date.now(),
      });
      currentUser.exec((err, result) => {
        if (err) console.log(err);
        return res.json({ success: "User updated successfully" });
      });
    }
  }

  async changePassword(req, res) {
    let { uId, oldPassword, newPassword } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(uId)) return res.status(403).json({ error: "Access denied" });
    if (!uId || !oldPassword || !newPassword) {
      return res.json({ message: "All filled must be required" });
    } else {
      const data = await userModel.findOne({ _id: uId });
      if (!data) {
        return res.json({
          error: "Invalid user",
        });
      } else {
        const oldPassCheck = await bcrypt.compare(oldPassword, data.password);
        if (oldPassCheck) {
          newPassword = bcrypt.hashSync(newPassword, 10);
          let passChange = userModel.findByIdAndUpdate(uId, {
            password: newPassword,
          });
          passChange.exec((err, result) => {
            if (err) console.log(err);
            return res.json({ success: "Password updated successfully" });
          });
        } else {
          return res.json({
            error: "Your old password is wrong!!",
          });
        }
      }
    }
  }
}

const ordersController = new User();
module.exports = ordersController;

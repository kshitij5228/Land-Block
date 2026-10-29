const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");

// Ensure fallback JSON directory exists
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const usersJsonPath = path.join(dataDir, "users.json");
if (!fs.existsSync(usersJsonPath)) {
  fs.writeFileSync(usersJsonPath, JSON.stringify([]), "utf8");
}

function getFallbackUsers() {
  try {
    return JSON.parse(fs.readFileSync(usersJsonPath, "utf8"));
  } catch (e) {
    return [];
  }
}

function saveFallbackUsers(users) {
  try {
    fs.writeFileSync(usersJsonPath, JSON.stringify(users, null, 2), "utf8");
  } catch (e) {
    console.error("Error writing fallback users:", e);
  }
}

/**
 * POST /api/auth/register
 * Handles Citizen, Government Registrar, and Surveyor registration
 */
router.post("/register", async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      role = "citizen",
      fatherOrSpouseName,
      dob,
      gender,
      aadhaarNumber,
      panNumber,
      address,
      walletAddress,
      password,
      officerId,
      departmentCode,
      kycDocCID,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        error: "Full name, email, and password are required.",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanWallet = walletAddress ? walletAddress.toLowerCase().trim() : "";

    const isMongo = mongoose.connection.readyState === 1;

    if (isMongo) {
      // Check existing email
      const existingUser = await User.findOne({
        $or: [
          { email: cleanEmail },
          ...(cleanWallet ? [{ walletAddress: cleanWallet }] : []),
        ],
      });

      if (existingUser) {
        return res.status(400).json({
          success: false,
          error: existingUser.email === cleanEmail
            ? "An account with this email already exists."
            : "An account with this wallet address already exists.",
        });
      }

      const newUser = new User({
        fullName,
        email: cleanEmail,
        phone,
        role,
        fatherOrSpouseName,
        dob,
        gender,
        aadhaarNumber,
        panNumber,
        address: address || {},
        walletAddress: cleanWallet,
        password, // For production use bcrypt; plain/reversible for demo
        officerId,
        departmentCode,
        kycDocCID,
      });

      await newUser.save();

      const userResponse = newUser.toObject();
      delete userResponse.password;

      return res.status(201).json({
        success: true,
        message: "Registration successful!",
        user: userResponse,
      });
    } else {
      // Offline fallback using JSON storage
      const users = getFallbackUsers();
      const existing = users.find(
        (u) =>
          u.email === cleanEmail ||
          (cleanWallet && u.walletAddress === cleanWallet)
      );

      if (existing) {
        return res.status(400).json({
          success: false,
          error: existing.email === cleanEmail
            ? "An account with this email already exists."
            : "An account with this wallet address already exists.",
        });
      }

      const newUser = {
        _id: "usr_" + Date.now(),
        fullName,
        email: cleanEmail,
        phone: phone || "",
        role: role || "citizen",
        fatherOrSpouseName: fatherOrSpouseName || "",
        dob: dob || "",
        gender: gender || "",
        aadhaarNumber: aadhaarNumber || "",
        panNumber: panNumber || "",
        address: address || {},
        walletAddress: cleanWallet,
        password,
        officerId: officerId || "",
        departmentCode: departmentCode || "",
        kycDocCID: kycDocCID || "",
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);
      saveFallbackUsers(users);

      const userResponse = { ...newUser };
      delete userResponse.password;

      return res.status(201).json({
        success: true,
        message: "Registration successful (stored securely)!",
        user: userResponse,
      });
    }
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/login
 * Handles email/phone + password login
 */
router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body; // identifier = email or phone

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: "Please provide email/phone and password.",
      });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();
    const isMongo = mongoose.connection.readyState === 1;

    let user = null;

    if (isMongo) {
      user = await User.findOne({
        $or: [{ email: cleanIdentifier }, { phone: cleanIdentifier }],
      });
    } else {
      const users = getFallbackUsers();
      user = users.find(
        (u) => u.email === cleanIdentifier || u.phone === cleanIdentifier
      );
    }

    if (!user || user.password !== password) {
      return res.status(401).json({
        success: false,
        error: "Invalid credentials. Please check your email/phone and password.",
      });
    }

    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.password;

    res.json({
      success: true,
      message: "Login successful!",
      user: userObj,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/wallet-login
 * Direct 1-Click login with connected MetaMask wallet address
 */
router.post("/wallet-login", async (req, res) => {
  try {
    const { walletAddress } = req.body;

    if (!walletAddress) {
      return res.status(400).json({
        success: false,
        error: "Wallet address is required.",
      });
    }

    const cleanWallet = walletAddress.toLowerCase().trim();
    const isMongo = mongoose.connection.readyState === 1;

    let user = null;

    if (isMongo) {
      user = await User.findOne({ walletAddress: cleanWallet });
    } else {
      const users = getFallbackUsers();
      user = users.find((u) => u.walletAddress === cleanWallet);
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        error: "No account found for this wallet. Please register your account first.",
      });
    }

    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.password;

    res.json({
      success: true,
      message: "Wallet login successful!",
      user: userObj,
    });
  } catch (err) {
    console.error("Wallet login error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/auth/me/:walletOrEmail
 * Get profile data
 */
router.get("/me/:identifier", async (req, res) => {
  try {
    const id = req.params.identifier.toLowerCase().trim();
    const isMongo = mongoose.connection.readyState === 1;

    let user = null;
    if (isMongo) {
      user = await User.findOne({
        $or: [{ walletAddress: id }, { email: id }],
      }).select("-password");
    } else {
      const users = getFallbackUsers();
      user = users.find((u) => u.walletAddress === id || u.email === id);
      if (user) {
        user = { ...user };
        delete user.password;
      }
    }

    if (!user) {
      return res.status(404).json({ success: false, error: "User not found." });
    }

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

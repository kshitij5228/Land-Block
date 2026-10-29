const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  phone: {
    type: String,
    trim: true,
  },
  role: {
    type: String,
    enum: ["citizen", "registrar", "surveyor"],
    default: "citizen",
  },
  fatherOrSpouseName: {
    type: String,
    trim: true,
  },
  dob: {
    type: String,
  },
  gender: {
    type: String,
  },
  aadhaarNumber: {
    type: String,
    trim: true,
  },
  panNumber: {
    type: String,
    trim: true,
  },
  address: {
    state: { type: String, default: "" },
    district: { type: String, default: "" },
    tehsil: { type: String, default: "" },
    cityVillage: { type: String, default: "" },
    pinCode: { type: String, default: "" },
  },
  walletAddress: {
    type: String,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  officerId: {
    type: String,
    default: "",
  },
  departmentCode: {
    type: String,
    default: "",
  },
  kycDocCID: {
    type: String,
    default: "",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("User", UserSchema);

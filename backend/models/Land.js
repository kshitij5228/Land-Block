const mongoose = require("mongoose");

const LandSchema = new mongoose.Schema(
  {
    parcelId: { type: Number, required: true, unique: true, index: true },
    currentOwner: { type: String, required: true, index: true },
    ipfsDocCID: { type: String, required: true },
    propertyLocation: { type: String, required: true },
    areaSqFt: { type: Number, required: true },
    priceWei: { type: String, default: "0" },
    priceEth: { type: String, default: "0" },
    status: {
      type: String,
      enum: ["PENDING_VERIFICATION", "VERIFIED", "REJECTED", "LISTED_FOR_SALE", "DISPUTED"],
      default: "PENDING_VERIFICATION",
      index: true,
    },
    registeredAt: { type: Date, default: Date.now },
    verifiedAt: { type: Date },
    rejectionReason: { type: String },
    nftTokenURI: { type: String },
    metadata: {
      surveyNumber: { type: String },
      propertyType: { type: String, default: "Residential" },
      latitude: { type: Number },
      longitude: { type: Number },
      images: [{ type: String }],
    },
    history: [
      {
        owner: { type: String },
        timestamp: { type: Date },
        transactionPrice: { type: String },
        transferType: { type: String },
        txHash: { type: String },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Land", LandSchema);

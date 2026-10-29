const mongoose = require("mongoose");

const DisputeSchema = new mongoose.Schema(
  {
    disputeId: { type: Number, required: true, unique: true, index: true },
    parcelId: { type: Number, required: true, index: true },
    claimant: { type: String, required: true, index: true },
    respondent: { type: String, required: true },
    reason: { type: String, required: true },
    evidenceCID: { type: String },
    registrarNotes: { type: String },
    status: {
      type: String,
      enum: ["PENDING", "UNDER_INVESTIGATION", "RESOLVED_DISMISSED", "RESOLVED_UPHELD"],
      default: "PENDING",
      index: true,
    },
    resolvedBy: { type: String },
    createdAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Dispute", DisputeSchema);

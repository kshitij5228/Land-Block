const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Dispute = require("../models/Dispute");

/**
 * GET /api/disputes
 */
router.get("/", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json({ success: true, count: 0, data: [], mongoOffline: true });
    }
    const { status, parcelId, claimant } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (parcelId) filter.parcelId = Number(parcelId);
    if (claimant) filter.claimant = new RegExp(claimant, "i");

    const disputes = await Dispute.find(filter).sort({ disputeId: -1 });
    res.json({ success: true, count: disputes.length, data: disputes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/disputes/:disputeId
 */
router.get("/:disputeId", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(404).json({ success: false, error: "MongoDB offline", mongoOffline: true });
    }
    const dispute = await Dispute.findOne({ disputeId: Number(req.params.disputeId) });
    if (!dispute) {
      return res.status(404).json({ success: false, error: "Dispute not found" });
    }
    res.json({ success: true, data: dispute });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Land = require("../models/Land");

/**
 * GET /api/lands
 * Search, filter, and fetch lands
 */
router.get("/", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json({ success: true, count: 0, data: [], mongoOffline: true });
    }
    const { status, owner, minPrice, maxPrice, query, minArea, maxArea } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (owner) {
      filter.currentOwner = new RegExp(owner, "i");
    }

    if (query) {
      filter.$or = [
        { propertyLocation: new RegExp(query, "i") },
        { currentOwner: new RegExp(query, "i") },
        { "metadata.surveyNumber": new RegExp(query, "i") },
      ];
    }

    if (minArea || maxArea) {
      filter.areaSqFt = {};
      if (minArea) filter.areaSqFt.$gte = Number(minArea);
      if (maxArea) filter.areaSqFt.$lte = Number(maxArea);
    }

    const lands = await Land.find(filter).sort({ parcelId: -1 });
    res.json({ success: true, count: lands.length, data: lands });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/lands/stats
 * Quick dashboard statistics
 */
router.get("/stats", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json({
        success: true,
        stats: { totalParcels: 0, verifiedParcels: 0, pendingParcels: 0, listedParcels: 0, disputedParcels: 0 },
        mongoOffline: true,
      });
    }
    const totalParcels = await Land.countDocuments();
    const verifiedParcels = await Land.countDocuments({ status: "VERIFIED" });
    const pendingParcels = await Land.countDocuments({ status: "PENDING_VERIFICATION" });
    const listedParcels = await Land.countDocuments({ status: "LISTED_FOR_SALE" });
    const disputedParcels = await Land.countDocuments({ status: "DISPUTED" });

    res.json({
      success: true,
      stats: {
        totalParcels,
        verifiedParcels,
        pendingParcels,
        listedParcels,
        disputedParcels,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/lands/:parcelId
 * Get specific parcel
 */
router.get("/:parcelId", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(404).json({ success: false, error: "MongoDB offline", mongoOffline: true });
    }
    const land = await Land.findOne({ parcelId: Number(req.params.parcelId) });
    if (!land) {
      return res.status(404).json({ success: false, error: "Parcel not found" });
    }
    res.json({ success: true, data: land });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { uploadFileToIPFS, uploadJSONToIPFS } = require("../services/ipfsService");

// Temporary upload directory
const tempDir = path.join(__dirname, "..", "temp");
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, tempDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max limit
});

/**
 * POST /api/ipfs/upload-file
 * Uploads a document (PDF, image, title deed) to IPFS / Pinata
 */
router.post("/upload-file", upload.single("document"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: "No file uploaded" });
    }

    const filePath = req.file.path;
    const originalName = req.file.originalname;

    const result = await uploadFileToIPFS(filePath, originalName);

    // Clean up temporary file
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (e) {
      // ignore unlink error
    }

    res.json({
      success: true,
      cid: result.cid,
      gatewayUrl: result.gatewayUrl,
      fileName: originalName,
      fileSize: req.file.size,
      provider: result.provider,
    });
  } catch (err) {
    console.error("IPFS file upload error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/ipfs/upload-metadata
 * Uploads ERC-721 Land Title metadata to IPFS
 */
router.post("/upload-metadata", async (req, res) => {
  try {
    const metadata = req.body;
    if (!metadata || !metadata.parcelId) {
      return res.status(400).json({ success: false, error: "Invalid metadata payload" });
    }

    const result = await uploadJSONToIPFS(metadata, `land-title-${metadata.parcelId}`);
    res.json({
      success: true,
      cid: result.cid,
      tokenURI: result.tokenURI,
      gatewayUrl: result.gatewayUrl,
    });
  } catch (err) {
    console.error("IPFS metadata upload error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

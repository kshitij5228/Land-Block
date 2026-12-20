const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const axios = require("axios");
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

/**
 * GET /api/ipfs/view/:cid and /api/ipfs/:cid
 * Serves IPFS document by CID. Checks local uploads directory first (instant),
 * then fetches from Pinata Dedicated Gateway via authenticated API stream,
 * and seamlessly redirects to public IPFS gateway as final fallback.
 */
async function handleServeIPFS(req, res) {
  try {
    const rawCid = req.params.cid || "";
    const cleanCid = rawCid.replace(/^ipfs:\/\//, "").trim();

    if (!cleanCid) {
      return res.status(400).send("IPFS CID is required.");
    }

    const uploadsDir = path.join(__dirname, "..", "uploads");
    if (fs.existsSync(uploadsDir)) {
      const files = fs.readdirSync(uploadsDir);
      // Look for a local file matching this CID
      const matched = files.find((f) => {
        if (f === ".gitkeep") return false;
        if (f.startsWith(cleanCid) || f.includes(cleanCid)) return true;
        // Check if 32-char CID prefix matches
        const prefix = cleanCid.substring(0, 32);
        return f.startsWith(prefix);
      });

      if (matched) {
        const filePath = path.join(uploadsDir, matched);
        return res.sendFile(filePath);
      }
    }

    // 2. Stream from Pinata Dedicated Gateway using authenticated JWT
    const pinataJwt = process.env.PINATA_JWT;
    const pinataGateway = process.env.PINATA_GATEWAY || "beige-sophisticated-shark-684.mypinata.cloud";

    if (pinataJwt && pinataGateway) {
      try {
        const pinataUrl = `https://${pinataGateway}/ipfs/${cleanCid}`;
        const pinataRes = await axios.get(pinataUrl, {
          responseType: "stream",
          timeout: 10000,
          headers: {
            Authorization: `Bearer ${pinataJwt}`,
          },
        });

        res.set("Content-Type", pinataRes.headers["content-type"] || "application/pdf");
        res.set("Content-Disposition", "inline");

        // Cache locally for instant subsequent loads
        try {
          if (fs.existsSync(uploadsDir)) {
            const ext = (pinataRes.headers["content-type"] || "").includes("pdf") ? ".pdf" : ".jpg";
            const cachePath = path.join(uploadsDir, `${cleanCid}-cached${ext}`);
            const cacheStream = fs.createWriteStream(cachePath);
            pinataRes.data.pipe(cacheStream);
          }
        } catch (_) { }

        return pinataRes.data.pipe(res);
      } catch (pinErr) {
        console.warn("Pinata dedicated gateway fetch notice:", pinErr.message);
      }
    }

    // 3. Fallback: Redirect to public IPFS gateway
    const publicGateway = process.env.PINATA_GATEWAY_URL || "https://ipfs.io/ipfs";
    return res.redirect(`${publicGateway}/${cleanCid}`);
  } catch (err) {
    console.error("IPFS serve error:", err);
    res.status(500).send("Error loading document: " + err.message);
  }
}

router.get("/view/:cid", handleServeIPFS);
router.get("/:cid", handleServeIPFS);

module.exports = router;

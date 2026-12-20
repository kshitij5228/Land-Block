const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

/**
 * Upload a file to Pinata IPFS with local fallback emulator
 */
async function uploadFileToIPFS(filePath, originalFilename) {
  const pinataJwt = process.env.PINATA_JWT;
  const pinataApiKey = process.env.PINATA_API_KEY;
  const pinataSecretKey = process.env.PINATA_SECRET_API_KEY;

  if (pinataJwt || (pinataApiKey && pinataSecretKey)) {
    try {
      const data = new FormData();
      data.append("file", fs.createReadStream(filePath));

      const metadata = JSON.stringify({
        name: originalFilename || path.basename(filePath),
      });
      data.append("pinataMetadata", metadata);

      const options = JSON.stringify({
        cidVersion: 0,
      });
      data.append("pinataOptions", options);

      const headers = {
        ...data.getHeaders(),
      };

      if (pinataJwt) {
        headers["Authorization"] = `Bearer ${pinataJwt}`;
      } else {
        headers["pinata_api_key"] = pinataApiKey;
        headers["pinata_secret_api_key"] = pinataSecretKey;
      }

      const res = await axios.post("https://api.pinata.cloud/pinning/pinFileToIPFS", data, {
        maxBodyLength: "Infinity",
        headers,
      });

      const cid = res.data.IpfsHash;
      // Also cache in local uploads directory for ultra-fast instant resolution
      try {
        const persistentPath = path.join(uploadsDir, `${cid}-${originalFilename || "file"}`);
        fs.copyFileSync(filePath, persistentPath);
      } catch (_) {}

      return {
        success: true,
        cid,
        gatewayUrl: `/api/ipfs/${cid}`,
        provider: "pinata",
      };
    } catch (error) {
      console.warn("⚠️ Pinata API upload failed, falling back to local IPFS emulator:", error.message);
    }
  }

  // Fallback: Deterministic simulated IPFS CID
  const fileBuffer = fs.readFileSync(filePath);
  const hash = crypto.createHash("sha256").update(fileBuffer).digest("hex");
  const simulatedCID = "Qm" + hash.substring(0, 44);

  // Store in uploads with CID
  const persistentPath = path.join(uploadsDir, `${simulatedCID}-${originalFilename || "file"}`);
  fs.copyFileSync(filePath, persistentPath);

  return {
    success: true,
    cid: simulatedCID,
    gatewayUrl: `/api/ipfs/${simulatedCID}`,
    provider: "local-emulator",
    simulated: true,
  };
}

/**
 * Upload JSON metadata (e.g. NFT Land Title metadata) to Pinata IPFS
 */
async function uploadJSONToIPFS(jsonObject, name = "land-title-metadata") {
  const pinataJwt = process.env.PINATA_JWT;
  const pinataApiKey = process.env.PINATA_API_KEY;
  const pinataSecretKey = process.env.PINATA_SECRET_API_KEY;

  if (pinataJwt || (pinataApiKey && pinataSecretKey)) {
    try {
      const body = {
        pinataContent: jsonObject,
        pinataMetadata: { name },
      };

      const headers = { "Content-Type": "application/json" };
      if (pinataJwt) {
        headers["Authorization"] = `Bearer ${pinataJwt}`;
      } else {
        headers["pinata_api_key"] = pinataApiKey;
        headers["pinata_secret_api_key"] = pinataSecretKey;
      }

      const res = await axios.post("https://api.pinata.cloud/pinning/pinJSONToIPFS", body, { headers });
      const cid = res.data.IpfsHash;
      return {
        success: true,
        cid,
        tokenURI: `ipfs://${cid}`,
        gatewayUrl: `https://gateway.pinata.cloud/ipfs/${cid}`,
        provider: "pinata",
      };
    } catch (error) {
      console.warn("⚠️ Pinata JSON upload failed, falling back to local emulator:", error.message);
    }
  }

  const jsonStr = JSON.stringify(jsonObject);
  const hash = crypto.createHash("sha256").update(jsonStr).digest("hex");
  const simulatedCID = "Qm" + hash.substring(0, 44);

  const jsonFilePath = path.join(uploadsDir, `${simulatedCID}.json`);
  fs.writeFileSync(jsonFilePath, jsonStr);

  return {
    success: true,
    cid: simulatedCID,
    tokenURI: `ipfs://${simulatedCID}`,
    gatewayUrl: `/uploads/${simulatedCID}.json`,
    provider: "local-emulator",
    simulated: true,
  };
}

module.exports = {
  uploadFileToIPFS,
  uploadJSONToIPFS,
};

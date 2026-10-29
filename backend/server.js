const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const ipfsRoutes = require("./routes/ipfs");
const landsRoutes = require("./routes/lands");
const disputesRoutes = require("./routes/disputes");
const authRoutes = require("./routes/auth");
const { startBlockchainSync } = require("./services/blockchainSync");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Static uploads directory (for mock IPFS / gateway simulation)
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/uploads", express.static(uploadsDir));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/ipfs", ipfsRoutes);
app.use("/api/lands", landsRoutes);
app.use("/api/disputes", disputesRoutes);

// Health Check
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    service: "Blockchain Land Registry Backend",
    timestamp: new Date().toISOString(),
    mongoConnected: mongoose.connection.readyState === 1,
    ipfsConfigured: Boolean(process.env.PINATA_JWT || process.env.PINATA_API_KEY),
  });
});

// Database Connection with non-blocking graceful fallback
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/landregistry";

console.log("Connecting to MongoDB...");
mongoose
  .connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  .then(() => {
    console.log("✅ MongoDB connected successfully");
    // Start blockchain event listener
    startBlockchainSync();
  })
  .catch((err) => {
    console.warn("⚠️ MongoDB connection failed (running in IPFS-only mode):", err.message);
    console.log("💡 Tip: Provide your MongoDB Atlas URI in .env to enable DB caching and search.");
  });

app.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`   🌐 Land Registry Backend running on port ${PORT}`);
  console.log(`   👉 Health: http://localhost:${PORT}/api/health`);
  console.log(`==================================================\n`);
});

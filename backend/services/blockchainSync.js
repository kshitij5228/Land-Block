const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");
const Land = require("../models/Land");
const Dispute = require("../models/Dispute");

let isSyncing = false;

async function startBlockchainSync() {
  if (isSyncing) return;
  isSyncing = true;

  try {
    const deploymentPath = path.join(__dirname, "..", "..", "deployed-addresses.json");
    if (!fs.existsSync(deploymentPath)) {
      console.log("ℹ️ No deployed-addresses.json found yet. Blockchain event sync waiting for deployment.");
      isSyncing = false;
      return;
    }

    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    const registryAddress = deployment.contracts.LandRegistry;
    const disputeAddress = deployment.contracts.DisputeResolution;

    const isSepolia = deployment.network === "sepolia" || deployment.chainId === 11155111;
    const rpcUrl = isSepolia
      ? (process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org")
      : (process.env.LOCAL_RPC_URL || "http://127.0.0.1:8545");
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    // Test connection with short timeout
    try {
      await Promise.race([
        provider.getBlockNumber(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("RPC Timeout")), 3000)),
      ]);
    } catch (e) {
      console.log(`ℹ️ RPC not active at ${rpcUrl}. Blockchain live sync will run on next reconnection.`);
      isSyncing = false;
      return;
    }

    console.log(`📡 Connected to blockchain RPC: ${rpcUrl}`);

    // ─── Load LandRegistry ABI ────────────────────────────────────────────────
    const registryArtifactPath = path.join(
      __dirname, "..", "..", "artifacts", "contracts", "LandRegistry.sol", "LandRegistry.json"
    );
    if (!fs.existsSync(registryArtifactPath)) {
      console.log("ℹ️ Hardhat artifacts not compiled yet.");
      isSyncing = false;
      return;
    }

    const registryArtifact = JSON.parse(fs.readFileSync(registryArtifactPath, "utf8"));
    const registryContract = new ethers.Contract(registryAddress, registryArtifact.abi, provider);
    console.log(`📡 Listening for LandRegistry events at ${registryAddress}...`);

    // ─── LandRegistry Events ─────────────────────────────────────────────────

    // Event: LandRegistered
    registryContract.on(
      "LandRegistered",
      async (parcelId, owner, ipfsDocCID, propertyLocation, areaSqFt, event) => {
        console.log(`🔔 Event: LandRegistered Parcel #${parcelId}`);
        await Land.findOneAndUpdate(
          { parcelId: Number(parcelId) },
          {
            parcelId: Number(parcelId),
            currentOwner: owner,
            ipfsDocCID,
            propertyLocation,
            areaSqFt: Number(areaSqFt),
            status: "PENDING_VERIFICATION",
            $push: {
              history: {
                owner,
                timestamp: new Date(),
                transactionPrice: "0",
                transferType: "REGISTRATION",
                txHash: event ? event.log.transactionHash : "",
              },
            },
          },
          { upsert: true, new: true }
        );
      }
    );

    // Event: LandVerified
    registryContract.on("LandVerified", async (parcelId, registrar, tokenURI) => {
      console.log(`🔔 Event: LandVerified Parcel #${parcelId}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { status: "VERIFIED", verifiedAt: new Date(), nftTokenURI: tokenURI }
      );
    });

    // Event: LandRejected
    registryContract.on("LandRejected", async (parcelId, registrar, reason) => {
      console.log(`🔔 Event: LandRejected Parcel #${parcelId}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { status: "REJECTED", rejectionReason: reason }
      );
    });

    // Event: LandListedForSale
    registryContract.on("LandListedForSale", async (parcelId, owner, priceWei) => {
      console.log(`🔔 Event: LandListedForSale Parcel #${parcelId} for ${ethers.formatEther(priceWei)} ETH`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { status: "LISTED_FOR_SALE", priceWei: priceWei.toString(), priceEth: ethers.formatEther(priceWei) }
      );
    });

    // Event: LandDelisted
    registryContract.on("LandDelisted", async (parcelId, owner) => {
      console.log(`🔔 Event: LandDelisted Parcel #${parcelId}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { status: "VERIFIED", priceWei: "0", priceEth: "0" }
      );
    });

    // Event: LandPurchased
    registryContract.on("LandPurchased", async (parcelId, previousOwner, newOwner, priceWei, event) => {
      console.log(`🔔 Event: LandPurchased Parcel #${parcelId} -> new owner: ${newOwner}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        {
          currentOwner: newOwner,
          status: "VERIFIED",
          priceWei: "0",
          priceEth: "0",
          $push: {
            history: {
              owner: newOwner,
              timestamp: new Date(),
              transactionPrice: ethers.formatEther(priceWei),
              transferType: "PURCHASE",
              txHash: event ? event.log.transactionHash : "",
            },
          },
        }
      );
    });

    // Event: LandTransferred (direct transfer)
    registryContract.on("LandTransferred", async (parcelId, from, to, transferType) => {
      console.log(`🔔 Event: LandTransferred Parcel #${parcelId} -> ${to}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        {
          currentOwner: to,
          status: "VERIFIED",
          $push: {
            history: {
              owner: to,
              timestamp: new Date(),
              transactionPrice: "0",
              transferType: transferType,
              txHash: "",
            },
          },
        }
      );
    });

    // Event: ParcelLockedForDispute
    registryContract.on("ParcelLockedForDispute", async (parcelId) => {
      console.log(`🔔 Event: ParcelLockedForDispute Parcel #${parcelId}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { status: "DISPUTED", priceWei: "0", priceEth: "0" }
      );
    });

    // Event: ParcelUnlockedAfterDispute
    registryContract.on("ParcelUnlockedAfterDispute", async (parcelId, finalOwner) => {
      console.log(`🔔 Event: ParcelUnlockedAfterDispute Parcel #${parcelId}`);
      await Land.findOneAndUpdate(
        { parcelId: Number(parcelId) },
        { currentOwner: finalOwner, status: "VERIFIED" }
      );
    });

    // ─── DisputeResolution Events ─────────────────────────────────────────────
    const disputeArtifactPath = path.join(
      __dirname, "..", "..", "artifacts", "contracts", "DisputeResolution.sol", "DisputeResolution.json"
    );

    if (fs.existsSync(disputeArtifactPath) && disputeAddress) {
      const disputeArtifact = JSON.parse(fs.readFileSync(disputeArtifactPath, "utf8"));
      const disputeContract = new ethers.Contract(disputeAddress, disputeArtifact.abi, provider);
      console.log(`📡 Listening for DisputeResolution events at ${disputeAddress}...`);

      // Event: DisputeRaised
      disputeContract.on("DisputeRaised", async (disputeId, parcelId, claimant, respondent, reason, evidenceCID) => {
        console.log(`🔔 Event: DisputeRaised #${disputeId} on Parcel #${parcelId}`);
        await Dispute.findOneAndUpdate(
          { disputeId: Number(disputeId) },
          {
            disputeId: Number(disputeId),
            parcelId: Number(parcelId),
            claimant,
            respondent,
            reason,
            evidenceCID,
            status: "PENDING",
            createdAt: new Date(),
          },
          { upsert: true, new: true }
        );
      });

      // Event: DisputeUnderInvestigation
      disputeContract.on("DisputeUnderInvestigation", async (disputeId, registrar) => {
        console.log(`🔔 Event: DisputeUnderInvestigation #${disputeId}`);
        await Dispute.findOneAndUpdate(
          { disputeId: Number(disputeId) },
          { status: "UNDER_INVESTIGATION" }
        );
      });

      // Event: DisputeDismissed
      disputeContract.on("DisputeDismissed", async (disputeId, parcelId, registrar, notes) => {
        console.log(`🔔 Event: DisputeDismissed #${disputeId}`);
        await Dispute.findOneAndUpdate(
          { disputeId: Number(disputeId) },
          {
            status: "RESOLVED_DISMISSED",
            registrarNotes: notes,
            resolvedBy: registrar,
            resolvedAt: new Date(),
          }
        );
      });

      // Event: DisputeUpheld
      disputeContract.on("DisputeUpheld", async (disputeId, parcelId, registrar, newOwner, notes) => {
        console.log(`🔔 Event: DisputeUpheld #${disputeId} -> new owner: ${newOwner}`);
        await Dispute.findOneAndUpdate(
          { disputeId: Number(disputeId) },
          {
            status: "RESOLVED_UPHELD",
            registrarNotes: notes,
            resolvedBy: registrar,
            resolvedAt: new Date(),
          }
        );
      });
    }

  } catch (error) {
    console.warn("⚠️ Blockchain sync error:", error.message);
    isSyncing = false;
  }
}

module.exports = { startBlockchainSync };

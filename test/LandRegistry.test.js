const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Blockchain Land Registry Complete Suite", function () {
  let accessControl;
  let ownershipNFT;
  let landRegistry;
  let disputeResolution;

  let admin, registrar, inspector, seller, buyer, claimant, stranger;

  const SAMPLE_CID = "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
  const SAMPLE_METADATA_URI = "ipfs://QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx";
  const SAMPLE_LOCATION = "Plot 42, Sector 15, Tech Park, Gurgaon (28.4595 N, 77.0266 E)";
  const SAMPLE_AREA = 2400; // 2400 sqft
  const SAMPLE_PRICE = ethers.parseEther("2.5"); // 2.5 ETH

  beforeEach(async function () {
    [admin, registrar, inspector, seller, buyer, claimant, stranger] = await ethers.getSigners();

    // 1. Deploy AccessControl
    const LandAccessControl = await ethers.getContractFactory("LandAccessControl");
    accessControl = await LandAccessControl.deploy(admin.address);
    await accessControl.waitForDeployment();

    // 2. Deploy OwnershipNFT
    const OwnershipNFT = await ethers.getContractFactory("OwnershipNFT");
    ownershipNFT = await OwnershipNFT.deploy(admin.address);
    await ownershipNFT.waitForDeployment();

    // 3. Deploy LandRegistry
    const LandRegistry = await ethers.getContractFactory("LandRegistry");
    landRegistry = await LandRegistry.deploy(
      await accessControl.getAddress(),
      await ownershipNFT.getAddress()
    );
    await landRegistry.waitForDeployment();

    // 4. Deploy DisputeResolution
    const DisputeResolution = await ethers.getContractFactory("DisputeResolution");
    disputeResolution = await DisputeResolution.deploy(await accessControl.getAddress());
    await disputeResolution.waitForDeployment();

    // Link contracts
    await ownershipNFT.setLandRegistryContract(await landRegistry.getAddress());
    await disputeResolution.setLandRegistry(await landRegistry.getAddress());
    await landRegistry.setDisputeResolutionContract(await disputeResolution.getAddress());

    // Grant roles
    await accessControl.addRegistrar(registrar.address);
    await accessControl.addInspector(inspector.address);
  });

  describe("1. Access Control & Role Management", function () {
    it("Should properly assign admin, registrar, and inspector roles", async function () {
      expect(await accessControl.isAdmin(admin.address)).to.be.true;
      expect(await accessControl.isRegistrar(registrar.address)).to.be.true;
      expect(await accessControl.isInspector(inspector.address)).to.be.true;
      expect(await accessControl.isRegistrar(seller.address)).to.be.false;
    });

    it("Should prevent non-admin from adding registrars", async function () {
      await expect(
        accessControl.connect(stranger).addRegistrar(stranger.address)
      ).to.be.revertedWith("LandAccessControl: caller is not an admin");
    });

    it("Should allow admin to revoke registrar role", async function () {
      await accessControl.connect(admin).removeRegistrar(registrar.address);
      expect(await accessControl.isRegistrar(registrar.address)).to.be.false;
    });
  });

  describe("2. Land Registration (Seller Flow)", function () {
    it("Should allow seller to register land parcel with IPFS document CID", async function () {
      const tx = await landRegistry.connect(seller).registerLand(
        SAMPLE_CID,
        SAMPLE_LOCATION,
        SAMPLE_AREA
      );
      await tx.wait();

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.parcelId).to.equal(1);
      expect(parcel.currentOwner).to.equal(seller.address);
      expect(parcel.ipfsDocCID).to.equal(SAMPLE_CID);
      expect(parcel.propertyLocation).to.equal(SAMPLE_LOCATION);
      expect(parcel.areaSqFt).to.equal(SAMPLE_AREA);
      expect(parcel.priceWei).to.equal(0);
      expect(parcel.status).to.equal(0); // PENDING_VERIFICATION
    });

    it("Should reject registration with empty CID or 0 area", async function () {
      await expect(
        landRegistry.connect(seller).registerLand("", SAMPLE_LOCATION, SAMPLE_AREA)
      ).to.be.revertedWith("LandRegistry: IPFS document CID required");

      await expect(
        landRegistry.connect(seller).registerLand(SAMPLE_CID, SAMPLE_LOCATION, 0)
      ).to.be.revertedWith("LandRegistry: area must be greater than zero");
    });
  });

  describe("3. Land Verification & Rejection (Registrar Flow)", function () {
    beforeEach(async function () {
      await landRegistry.connect(seller).registerLand(
        SAMPLE_CID,
        SAMPLE_LOCATION,
        SAMPLE_AREA
      );
    });

    it("Should allow accredited registrar to verify land and mint Title NFT", async function () {
      const tx = await landRegistry.connect(registrar).verifyLand(1, SAMPLE_METADATA_URI);
      await tx.wait();

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(1); // VERIFIED
      expect(parcel.verifiedAt).to.be.gt(0);

      // Verify NFT minting
      expect(await ownershipNFT.ownerOf(1)).to.equal(seller.address);
      expect(await ownershipNFT.tokenURI(1)).to.equal(SAMPLE_METADATA_URI);
    });

    it("Should prevent non-registrar from verifying land", async function () {
      await expect(
        landRegistry.connect(stranger).verifyLand(1, SAMPLE_METADATA_URI)
      ).to.be.revertedWith("LandRegistry: caller is not registrar");
    });

    it("Should allow registrar to reject invalid or fraudulent land", async function () {
      const reason = "Survey boundaries conflict with Municipal Masterplan";
      await landRegistry.connect(registrar).rejectLand(1, reason);

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(2); // REJECTED
      expect(parcel.rejectionReason).to.equal(reason);

      // Rejected parcel cannot be listed for sale
      await expect(
        landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE)
      ).to.be.revertedWith("LandRegistry: parcel must be verified before listing");
    });
  });

  describe("4. Marketplace Listing & Delisting", function () {
    beforeEach(async function () {
      await landRegistry.connect(seller).registerLand(SAMPLE_CID, SAMPLE_LOCATION, SAMPLE_AREA);
      await landRegistry.connect(registrar).verifyLand(1, SAMPLE_METADATA_URI);
    });

    it("Should allow verified owner to list land for sale", async function () {
      await landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE);

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(3); // LISTED_FOR_SALE
      expect(parcel.priceWei).to.equal(SAMPLE_PRICE);
    });

    it("Should prevent non-owner from listing land", async function () {
      await expect(
        landRegistry.connect(stranger).listLandForSale(1, SAMPLE_PRICE)
      ).to.be.revertedWith("LandRegistry: caller is not parcel owner");
    });

    it("Should allow owner to delist land from marketplace", async function () {
      await landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE);
      await landRegistry.connect(seller).delistLand(1);

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(1); // VERIFIED
      expect(parcel.priceWei).to.equal(0);
    });
  });

  describe("5. End-to-End Land Purchase & Automated Settlements", function () {
    beforeEach(async function () {
      await landRegistry.connect(seller).registerLand(SAMPLE_CID, SAMPLE_LOCATION, SAMPLE_AREA);
      await landRegistry.connect(registrar).verifyLand(1, SAMPLE_METADATA_URI);
      await landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE);
    });

    it("Should execute atomic land purchase with ETH transfer, refund, and NFT title handover", async function () {
      const sellerInitialBal = await ethers.provider.getBalance(seller.address);
      const buyerInitialBal = await ethers.provider.getBalance(buyer.address);

      // Send 3.0 ETH for a 2.5 ETH parcel (expecting 0.5 ETH refund)
      const sentAmount = ethers.parseEther("3.0");
      const tx = await landRegistry.connect(buyer).buyLand(1, { value: sentAmount });
      const receipt = await tx.wait();
      const gasSpent = receipt.gasUsed * receipt.gasPrice;

      // 1. Verify seller received exact 2.5 ETH
      const sellerFinalBal = await ethers.provider.getBalance(seller.address);
      expect(sellerFinalBal - sellerInitialBal).to.equal(SAMPLE_PRICE);

      // 2. Verify buyer paid exactly price + gas (excess refunded)
      const buyerFinalBal = await ethers.provider.getBalance(buyer.address);
      expect(buyerInitialBal - buyerFinalBal).to.equal(SAMPLE_PRICE + gasSpent);

      // 3. Verify on-chain parcel ownership update
      const parcel = await landRegistry.getParcel(1);
      expect(parcel.currentOwner).to.equal(buyer.address);
      expect(parcel.status).to.equal(1); // VERIFIED
      expect(parcel.priceWei).to.equal(0);

      // 4. Verify ERC-721 Digital Title NFT transferred to Buyer
      expect(await ownershipNFT.ownerOf(1)).to.equal(buyer.address);

      // 5. Verify ownership history
      const history = await landRegistry.getOwnershipHistory(1);
      expect(history.length).to.equal(2); // REGISTRATION + PURCHASE
      expect(history[1].owner).to.equal(buyer.address);
      expect(history[1].transactionPrice).to.equal(SAMPLE_PRICE);
      expect(history[1].transferType).to.equal("PURCHASE");
    });

    it("Should prevent seller from buying their own land", async function () {
      await expect(
        landRegistry.connect(seller).buyLand(1, { value: SAMPLE_PRICE })
      ).to.be.revertedWith("LandRegistry: seller cannot buy own land");
    });

    it("Should revert if buyer sends insufficient ETH", async function () {
      const insufficient = ethers.parseEther("2.0");
      await expect(
        landRegistry.connect(buyer).buyLand(1, { value: insufficient })
      ).to.be.revertedWith("LandRegistry: insufficient ETH sent");
    });
  });

  describe("6. Direct Transfer (Gifts & Inheritances)", function () {
    beforeEach(async function () {
      await landRegistry.connect(seller).registerLand(SAMPLE_CID, SAMPLE_LOCATION, SAMPLE_AREA);
      await landRegistry.connect(registrar).verifyLand(1, SAMPLE_METADATA_URI);
    });

    it("Should allow verified owner to directly transfer land title", async function () {
      await landRegistry.connect(seller).transferLand(1, buyer.address);

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.currentOwner).to.equal(buyer.address);
      expect(await ownershipNFT.ownerOf(1)).to.equal(buyer.address);
    });
  });

  describe("7. Dispute Resolution & Legal Arbitration", function () {
    beforeEach(async function () {
      await landRegistry.connect(seller).registerLand(SAMPLE_CID, SAMPLE_LOCATION, SAMPLE_AREA);
      await landRegistry.connect(registrar).verifyLand(1, SAMPLE_METADATA_URI);
    });

    it("Should freeze parcel when dispute is raised by a claimant", async function () {
      const disputeReason = "Forged inheritance deed; original title belongs to grandfather";
      const evidenceCID = "QmEvidenceCID1234567890abcdef";

      await disputeResolution.connect(claimant).raiseDispute(1, disputeReason, evidenceCID);

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(4); // DISPUTED

      // Owner cannot list disputed parcel
      await expect(
        landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE)
      ).to.be.revertedWith("LandRegistry: parcel must be verified before listing");

      // Owner cannot transfer disputed parcel
      await expect(
        landRegistry.connect(seller).transferLand(1, stranger.address)
      ).to.be.revertedWith("LandRegistry: parcel must be verified and not in dispute");
    });

    it("Should dismiss dispute and unfreeze parcel when claim is rejected", async function () {
      await disputeResolution.connect(claimant).raiseDispute(1, "Fake claim", "QmEvidence");

      // Registrar marks under investigation then dismisses
      await disputeResolution.connect(registrar).markUnderInvestigation(1);
      await disputeResolution.connect(registrar).dismissDispute(1, "Claimant documents unsubstantiated");

      const dispute = await disputeResolution.getDispute(1);
      expect(dispute.status).to.equal(2); // RESOLVED_DISMISSED

      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(1); // VERIFIED
      expect(parcel.currentOwner).to.equal(seller.address);
    });

    it("Should uphold dispute and re-assign land title to rightful claimant", async function () {
      await disputeResolution.connect(claimant).raiseDispute(1, "Authentic heir title", "QmCourtDecree");

      // Registrar upholds decree and re-assigns ownership to claimant
      await disputeResolution.connect(registrar).upholdDispute(
        1,
        claimant.address,
        "High Court decree validated; legal ownership awarded to claimant"
      );

      const dispute = await disputeResolution.getDispute(1);
      expect(dispute.status).to.equal(3); // RESOLVED_UPHELD

      // Parcel owner updated on-chain
      const parcel = await landRegistry.getParcel(1);
      expect(parcel.status).to.equal(1); // VERIFIED
      expect(parcel.currentOwner).to.equal(claimant.address);

      // NFT title transferred to claimant
      expect(await ownershipNFT.ownerOf(1)).to.equal(claimant.address);
    });
  });

  describe("8. Batch Views & Queries", function () {
    it("Should correctly filter pending, listed, and owner parcels", async function () {
      // Register 2 parcels
      await landRegistry.connect(seller).registerLand("CID_1", "Plot 1", 1000);
      await landRegistry.connect(seller).registerLand("CID_2", "Plot 2", 2000);

      // Verify Parcel 1 & list it
      await landRegistry.connect(registrar).verifyLand(1, "URI_1");
      await landRegistry.connect(seller).listLandForSale(1, SAMPLE_PRICE);

      // Parcel 2 remains pending
      const pending = await landRegistry.getPendingParcels();
      expect(pending.length).to.equal(1);
      expect(pending[0].parcelId).to.equal(2);

      const listed = await landRegistry.getListedParcels();
      expect(listed.length).to.equal(1);
      expect(listed[0].parcelId).to.equal(1);

      const sellerParcels = await landRegistry.getParcelsByOwner(seller.address);
      expect(sellerParcels.length).to.equal(2);

      const allParcels = await landRegistry.getAllParcels();
      expect(allParcels.length).to.equal(2);
    });
  });
});

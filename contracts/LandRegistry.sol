// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {LandAccessControl} from "./LandAccessControl.sol";
import {OwnershipNFT} from "./OwnershipNFT.sol";

/**
 * @title LandRegistry
 * @dev Core smart contract managing decentralized land registration, registrar verification,
 * peer-to-peer purchasing with automated ETH settlements, and synchronized NFT land titles.
 */
contract LandRegistry is ReentrancyGuard {
    enum ParcelStatus {
        PENDING_VERIFICATION,
        VERIFIED,
        REJECTED,
        LISTED_FOR_SALE,
        DISPUTED
    }

    struct LandParcel {
        uint256 parcelId;
        address currentOwner;
        string ipfsDocCID;
        string propertyLocation;
        uint256 areaSqFt;
        uint256 priceWei;
        ParcelStatus status;
        uint256 registeredAt;
        uint256 verifiedAt;
        string rejectionReason;
    }

    struct OwnershipRecord {
        address owner;
        uint256 timestamp;
        uint256 transactionPrice;
        string transferType; // "REGISTRATION", "PURCHASE", "DIRECT_TRANSFER", "DISPUTE_RESOLUTION"
    }

    LandAccessControl public accessControl;
    OwnershipNFT public ownershipNFT;
    address public disputeResolutionContract;
    address public admin;

    uint256 private _parcelIdCounter;
    mapping(uint256 => LandParcel) public parcels;
    mapping(uint256 => OwnershipRecord[]) private _ownershipHistories;

    // Events
    event LandRegistered(
        uint256 indexed parcelId,
        address indexed owner,
        string ipfsDocCID,
        string propertyLocation,
        uint256 areaSqFt
    );
    event LandVerified(uint256 indexed parcelId, address indexed registrar, string tokenURI);
    event LandRejected(uint256 indexed parcelId, address indexed registrar, string reason);
    event LandListedForSale(uint256 indexed parcelId, address indexed owner, uint256 priceWei);
    event LandDelisted(uint256 indexed parcelId, address indexed owner);
    event LandPurchased(
        uint256 indexed parcelId,
        address indexed previousOwner,
        address indexed newOwner,
        uint256 priceWei
    );
    event LandTransferred(
        uint256 indexed parcelId,
        address indexed from,
        address indexed to,
        string transferType
    );
    event ParcelLockedForDispute(uint256 indexed parcelId);
    event ParcelUnlockedAfterDispute(uint256 indexed parcelId, address indexed finalOwner);

    modifier onlyAdmin() {
        require(msg.sender == admin || accessControl.isAdmin(msg.sender), "LandRegistry: caller is not admin");
        _;
    }

    modifier onlyRegistrar() {
        require(accessControl.isRegistrar(msg.sender), "LandRegistry: caller is not registrar");
        _;
    }

    modifier onlyDisputeContract() {
        require(
            msg.sender == disputeResolutionContract,
            "LandRegistry: caller is not dispute resolution contract"
        );
        _;
    }

    modifier onlyParcelOwner(uint256 parcelId) {
        require(parcels[parcelId].currentOwner == msg.sender, "LandRegistry: caller is not parcel owner");
        _;
    }

    constructor(address _accessControl, address _ownershipNFT) {
        require(_accessControl != address(0), "LandRegistry: invalid access control");
        require(_ownershipNFT != address(0), "LandRegistry: invalid NFT contract");
        accessControl = LandAccessControl(_accessControl);
        ownershipNFT = OwnershipNFT(_ownershipNFT);
        admin = msg.sender;
    }

    /**
     * @dev Link dispute resolution contract.
     */
    function setDisputeResolutionContract(address _disputeResolution) external onlyAdmin {
        require(_disputeResolution != address(0), "LandRegistry: invalid address");
        disputeResolutionContract = _disputeResolution;
    }

    /**
     * @dev Step 2 & 4: Seller registers a new land parcel with IPFS document CID, location, and area.
     */
    function registerLand(
        string calldata ipfsDocCID,
        string calldata propertyLocation,
        uint256 areaSqFt
    ) external returns (uint256) {
        require(bytes(ipfsDocCID).length > 0, "LandRegistry: IPFS document CID required");
        require(bytes(propertyLocation).length > 0, "LandRegistry: property location required");
        require(areaSqFt > 0, "LandRegistry: area must be greater than zero");

        _parcelIdCounter++;
        uint256 newParcelId = _parcelIdCounter;

        parcels[newParcelId] = LandParcel({
            parcelId: newParcelId,
            currentOwner: msg.sender,
            ipfsDocCID: ipfsDocCID,
            propertyLocation: propertyLocation,
            areaSqFt: areaSqFt,
            priceWei: 0,
            status: ParcelStatus.PENDING_VERIFICATION,
            registeredAt: block.timestamp,
            verifiedAt: 0,
            rejectionReason: ""
        });

        _ownershipHistories[newParcelId].push(OwnershipRecord({
            owner: msg.sender,
            timestamp: block.timestamp,
            transactionPrice: 0,
            transferType: "REGISTRATION"
        }));

        emit LandRegistered(newParcelId, msg.sender, ipfsDocCID, propertyLocation, areaSqFt);
        return newParcelId;
    }

    /**
     * @dev Step 5: Accredited government registrar verifies land docs and mints ERC-721 digital land title.
     */
    function verifyLand(uint256 parcelId, string calldata tokenURI) external onlyRegistrar {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.parcelId != 0, "LandRegistry: parcel does not exist");
        require(
            parcel.status == ParcelStatus.PENDING_VERIFICATION || parcel.status == ParcelStatus.REJECTED,
            "LandRegistry: parcel is not pending verification"
        );

        parcel.status = ParcelStatus.VERIFIED;
        parcel.verifiedAt = block.timestamp;
        parcel.rejectionReason = "";

        // Mint ERC-721 NFT title if not already minted
        if (!ownershipNFT.titleExists(parcelId)) {
            ownershipNFT.mintTitle(parcel.currentOwner, parcelId, tokenURI);
        }

        emit LandVerified(parcelId, msg.sender, tokenURI);
    }

    /**
     * @dev Government registrar rejects fraudulent or incomplete land application.
     */
    function rejectLand(uint256 parcelId, string calldata reason) external onlyRegistrar {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.parcelId != 0, "LandRegistry: parcel does not exist");
        require(
            parcel.status == ParcelStatus.PENDING_VERIFICATION,
            "LandRegistry: only pending parcels can be rejected"
        );
        require(bytes(reason).length > 0, "LandRegistry: rejection reason required");

        parcel.status = ParcelStatus.REJECTED;
        parcel.rejectionReason = reason;

        emit LandRejected(parcelId, msg.sender, reason);
    }

    /**
     * @dev Step 6: Verified owner lists land on public marketplace.
     */
    function listLandForSale(uint256 parcelId, uint256 priceWei) external onlyParcelOwner(parcelId) {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.status == ParcelStatus.VERIFIED, "LandRegistry: parcel must be verified before listing");
        require(priceWei > 0, "LandRegistry: price must be greater than zero");

        parcel.status = ParcelStatus.LISTED_FOR_SALE;
        parcel.priceWei = priceWei;

        emit LandListedForSale(parcelId, msg.sender, priceWei);
    }

    /**
     * @dev Owner cancels marketplace listing.
     */
    function delistLand(uint256 parcelId) external onlyParcelOwner(parcelId) {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.status == ParcelStatus.LISTED_FOR_SALE, "LandRegistry: parcel is not listed for sale");

        parcel.status = ParcelStatus.VERIFIED;
        parcel.priceWei = 0;

        emit LandDelisted(parcelId, msg.sender);
    }

    /**
     * @dev Step 7 & 8: Buyer purchases land with ETH.
     * Smart contract atomically:
     * 1. Transfers exact ETH to seller
     * 2. Refunds excess ETH to buyer
     * 3. Transmits ERC-721 Title NFT to buyer
     * 4. Updates on-chain ownership records
     */
    function buyLand(uint256 parcelId) external payable nonReentrant {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.status == ParcelStatus.LISTED_FOR_SALE, "LandRegistry: land is not listed for sale");
        require(msg.sender != parcel.currentOwner, "LandRegistry: seller cannot buy own land");
        require(msg.value >= parcel.priceWei, "LandRegistry: insufficient ETH sent");

        address previousOwner = parcel.currentOwner;
        uint256 salePrice = parcel.priceWei;

        // Update parcel state before external calls
        parcel.currentOwner = msg.sender;
        parcel.status = ParcelStatus.VERIFIED;
        parcel.priceWei = 0;

        _ownershipHistories[parcelId].push(OwnershipRecord({
            owner: msg.sender,
            timestamp: block.timestamp,
            transactionPrice: salePrice,
            transferType: "PURCHASE"
        }));

        // Transfer Title NFT to buyer
        ownershipNFT.registryTransfer(previousOwner, msg.sender, parcelId);

        // Pay seller
        (bool paymentSuccess, ) = payable(previousOwner).call{value: salePrice}("");
        require(paymentSuccess, "LandRegistry: ETH transfer to seller failed");

        // Refund any excess ETH
        if (msg.value > salePrice) {
            uint256 excess = msg.value - salePrice;
            (bool refundSuccess, ) = payable(msg.sender).call{value: excess}("");
            require(refundSuccess, "LandRegistry: excess ETH refund failed");
        }

        emit LandPurchased(parcelId, previousOwner, msg.sender, salePrice);
    }

    /**
     * @dev Direct ownership transfer (gift, inheritance, private sale).
     */
    function transferLand(uint256 parcelId, address to) external onlyParcelOwner(parcelId) {
        require(to != address(0), "LandRegistry: invalid recipient address");
        require(to != msg.sender, "LandRegistry: cannot transfer to self");

        LandParcel storage parcel = parcels[parcelId];
        require(parcel.status == ParcelStatus.VERIFIED, "LandRegistry: parcel must be verified and not in dispute");

        address previousOwner = msg.sender;
        parcel.currentOwner = to;

        _ownershipHistories[parcelId].push(OwnershipRecord({
            owner: to,
            timestamp: block.timestamp,
            transactionPrice: 0,
            transferType: "DIRECT_TRANSFER"
        }));

        ownershipNFT.registryTransfer(previousOwner, to, parcelId);

        emit LandTransferred(parcelId, previousOwner, to, "DIRECT_TRANSFER");
    }

    /**
     * @dev Lock parcel when dispute is raised.
     */
    function lockParcelForDispute(uint256 parcelId) external onlyDisputeContract {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.parcelId != 0, "LandRegistry: parcel does not exist");
        parcel.status = ParcelStatus.DISPUTED;
        parcel.priceWei = 0;

        emit ParcelLockedForDispute(parcelId);
    }

    /**
     * @dev Unlock parcel after dispute adjudication by Registrar.
     */
    function unlockParcelAfterDispute(
        uint256 parcelId,
        bool transferOwnership,
        address newOwner
    ) external onlyDisputeContract {
        LandParcel storage parcel = parcels[parcelId];
        require(parcel.parcelId != 0, "LandRegistry: parcel does not exist");
        require(parcel.status == ParcelStatus.DISPUTED, "LandRegistry: parcel is not disputed");

        if (transferOwnership && newOwner != address(0) && newOwner != parcel.currentOwner) {
            address prevOwner = parcel.currentOwner;
            parcel.currentOwner = newOwner;

            _ownershipHistories[parcelId].push(OwnershipRecord({
                owner: newOwner,
                timestamp: block.timestamp,
                transactionPrice: 0,
                transferType: "DISPUTE_RESOLUTION"
            }));

            if (ownershipNFT.titleExists(parcelId)) {
                ownershipNFT.registryTransfer(prevOwner, newOwner, parcelId);
            }
        }

        parcel.status = ParcelStatus.VERIFIED;
        emit ParcelUnlockedAfterDispute(parcelId, parcel.currentOwner);
    }

    // View / Query Functions

    function getParcel(uint256 parcelId) external view returns (LandParcel memory) {
        require(parcelId > 0 && parcelId <= _parcelIdCounter, "LandRegistry: parcel does not exist");
        return parcels[parcelId];
    }

    function getParcelOwner(uint256 parcelId) external view returns (address) {
        return parcels[parcelId].currentOwner;
    }

    function totalParcels() external view returns (uint256) {
        return _parcelIdCounter;
    }

    function getOwnershipHistory(uint256 parcelId) external view returns (OwnershipRecord[] memory) {
        return _ownershipHistories[parcelId];
    }

    function getAllParcels() external view returns (LandParcel[] memory) {
        LandParcel[] memory all = new LandParcel[](_parcelIdCounter);
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            all[i - 1] = parcels[i];
        }
        return all;
    }

    function getListedParcels() external view returns (LandParcel[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].status == ParcelStatus.LISTED_FOR_SALE) {
                count++;
            }
        }

        LandParcel[] memory listed = new LandParcel[](count);
        uint256 index = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].status == ParcelStatus.LISTED_FOR_SALE) {
                listed[index] = parcels[i];
                index++;
            }
        }
        return listed;
    }

    function getPendingParcels() external view returns (LandParcel[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].status == ParcelStatus.PENDING_VERIFICATION) {
                count++;
            }
        }

        LandParcel[] memory pending = new LandParcel[](count);
        uint256 index = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].status == ParcelStatus.PENDING_VERIFICATION) {
                pending[index] = parcels[i];
                index++;
            }
        }
        return pending;
    }

    function getParcelsByOwner(address owner) external view returns (LandParcel[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].currentOwner == owner) {
                count++;
            }
        }

        LandParcel[] memory ownerParcels = new LandParcel[](count);
        uint256 index = 0;
        for (uint256 i = 1; i <= _parcelIdCounter; i++) {
            if (parcels[i].currentOwner == owner) {
                ownerParcels[index] = parcels[i];
                index++;
            }
        }
        return ownerParcels;
    }
}

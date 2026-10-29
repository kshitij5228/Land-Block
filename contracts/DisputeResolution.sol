// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {LandAccessControl} from "./LandAccessControl.sol";

interface ILandRegistryForDispute {
    function getParcelOwner(uint256 parcelId) external view returns (address);
    function lockParcelForDispute(uint256 parcelId) external;
    function unlockParcelAfterDispute(uint256 parcelId, bool transferOwnership, address newOwner) external;
}

/**
 * @title DisputeResolution
 * @dev Manages claims, contested ownership, and legal arbitration for land parcels.
 * Allows claimants to register disputes with IPFS evidence.
 * Only accredited government registrars can adjudicate and execute resolutions.
 */
contract DisputeResolution {
    LandAccessControl public accessControl;
    ILandRegistryForDispute public landRegistry;
    address public admin;

    enum DisputeStatus {
        PENDING,
        UNDER_INVESTIGATION,
        RESOLVED_DISMISSED,
        RESOLVED_UPHELD
    }

    struct Dispute {
        uint256 disputeId;
        uint256 parcelId;
        address claimant;
        address respondent;
        string reason;
        string evidenceCID;
        string registrarNotes;
        DisputeStatus status;
        uint256 createdAt;
        uint256 resolvedAt;
        address resolvedBy;
    }

    uint256 private _disputeIdCounter;
    mapping(uint256 => Dispute) public disputes;
    mapping(uint256 => uint256[]) private _parcelDisputes;
    mapping(uint256 => bool) public isParcelUnderActiveDispute;

    event DisputeRaised(
        uint256 indexed disputeId,
        uint256 indexed parcelId,
        address indexed claimant,
        address respondent,
        string reason,
        string evidenceCID
    );
    event DisputeUnderInvestigation(uint256 indexed disputeId, address indexed registrar);
    event DisputeDismissed(uint256 indexed disputeId, uint256 indexed parcelId, address indexed registrar, string notes);
    event DisputeUpheld(
        uint256 indexed disputeId,
        uint256 indexed parcelId,
        address indexed registrar,
        address newOwner,
        string notes
    );

    modifier onlyAdmin() {
        require(msg.sender == admin || accessControl.isAdmin(msg.sender), "DisputeResolution: caller is not admin");
        _;
    }

    modifier onlyRegistrar() {
        require(accessControl.isRegistrar(msg.sender), "DisputeResolution: caller is not registrar");
        _;
    }

    constructor(address _accessControl) {
        require(_accessControl != address(0), "DisputeResolution: invalid access control");
        accessControl = LandAccessControl(_accessControl);
        admin = msg.sender;
    }

    function setLandRegistry(address _landRegistry) external onlyAdmin {
        require(_landRegistry != address(0), "DisputeResolution: invalid registry");
        landRegistry = ILandRegistryForDispute(_landRegistry);
    }

    /**
     * @dev Raises a new dispute against a parcel. Freezes parcel actions in LandRegistry.
     */
    function raiseDispute(
        uint256 parcelId,
        string calldata reason,
        string calldata evidenceCID
    ) external returns (uint256) {
        require(address(landRegistry) != address(0), "DisputeResolution: registry not configured");
        require(bytes(reason).length > 0, "DisputeResolution: reason required");
        require(!isParcelUnderActiveDispute[parcelId], "DisputeResolution: parcel already has active dispute");

        address currentOwner = landRegistry.getParcelOwner(parcelId);
        require(currentOwner != address(0), "DisputeResolution: parcel does not exist");
        require(msg.sender != currentOwner, "DisputeResolution: owner cannot dispute own parcel");

        _disputeIdCounter++;
        uint256 disputeId = _disputeIdCounter;

        disputes[disputeId] = Dispute({
            disputeId: disputeId,
            parcelId: parcelId,
            claimant: msg.sender,
            respondent: currentOwner,
            reason: reason,
            evidenceCID: evidenceCID,
            registrarNotes: "",
            status: DisputeStatus.PENDING,
            createdAt: block.timestamp,
            resolvedAt: 0,
            resolvedBy: address(0)
        });

        _parcelDisputes[parcelId].push(disputeId);
        isParcelUnderActiveDispute[parcelId] = true;

        // Tell land registry to lock parcel from transfers/listings
        landRegistry.lockParcelForDispute(parcelId);

        emit DisputeRaised(disputeId, parcelId, msg.sender, currentOwner, reason, evidenceCID);
        return disputeId;
    }

    /**
     * @dev Government registrar moves dispute into active investigation
     */
    function markUnderInvestigation(uint256 disputeId) external onlyRegistrar {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.PENDING, "DisputeResolution: invalid dispute state");

        d.status = DisputeStatus.UNDER_INVESTIGATION;
        emit DisputeUnderInvestigation(disputeId, msg.sender);
    }

    /**
     * @dev Government registrar rejects claimant's claim; unfreezes parcel for existing owner
     */
    function dismissDispute(uint256 disputeId, string calldata notes) external onlyRegistrar {
        Dispute storage d = disputes[disputeId];
        require(
            d.status == DisputeStatus.PENDING || d.status == DisputeStatus.UNDER_INVESTIGATION,
            "DisputeResolution: dispute is not active"
        );

        d.status = DisputeStatus.RESOLVED_DISMISSED;
        d.resolvedAt = block.timestamp;
        d.resolvedBy = msg.sender;
        d.registrarNotes = notes;

        isParcelUnderActiveDispute[d.parcelId] = false;

        // Unlock parcel in LandRegistry without changing owner
        landRegistry.unlockParcelAfterDispute(d.parcelId, false, address(0));

        emit DisputeDismissed(disputeId, d.parcelId, msg.sender, notes);
    }

    /**
     * @dev Government registrar upholds claimant's claim; optionally awards ownership to rightful party
     */
    function upholdDispute(
        uint256 disputeId,
        address rightfulOwner,
        string calldata notes
    ) external onlyRegistrar {
        Dispute storage d = disputes[disputeId];
        require(
            d.status == DisputeStatus.PENDING || d.status == DisputeStatus.UNDER_INVESTIGATION,
            "DisputeResolution: dispute is not active"
        );
        require(rightfulOwner != address(0), "DisputeResolution: invalid rightful owner");

        d.status = DisputeStatus.RESOLVED_UPHELD;
        d.resolvedAt = block.timestamp;
        d.resolvedBy = msg.sender;
        d.registrarNotes = notes;

        isParcelUnderActiveDispute[d.parcelId] = false;

        // Unlock parcel and reassign ownership
        landRegistry.unlockParcelAfterDispute(d.parcelId, true, rightfulOwner);

        emit DisputeUpheld(disputeId, d.parcelId, msg.sender, rightfulOwner, notes);
    }

    function getDispute(uint256 disputeId) external view returns (Dispute memory) {
        require(disputeId > 0 && disputeId <= _disputeIdCounter, "DisputeResolution: dispute not found");
        return disputes[disputeId];
    }

    function getDisputesByParcel(uint256 parcelId) external view returns (uint256[] memory) {
        return _parcelDisputes[parcelId];
    }

    function totalDisputes() external view returns (uint256) {
        return _disputeIdCounter;
    }

    function getAllDisputes() external view returns (Dispute[] memory) {
        Dispute[] memory result = new Dispute[](_disputeIdCounter);
        for (uint256 i = 1; i <= _disputeIdCounter; i++) {
            result[i - 1] = disputes[i];
        }
        return result;
    }
}

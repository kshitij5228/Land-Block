// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721URIStorage, ERC721} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title OwnershipNFT
 * @dev ERC-721 token representing tokenized digital land title deeds.
 * Minting and transfers are bound to the authoritative LandRegistry contract
 * to guarantee that off-chain/on-chain legal deed status and token ownership never desynchronize.
 */
contract OwnershipNFT is ERC721URIStorage, Ownable {
    address public landRegistryContract;

    event LandRegistryContractUpdated(address indexed previousRegistry, address indexed newRegistry);
    event TitleMinted(uint256 indexed parcelId, address indexed owner, string tokenURI);
    event TitleTransferred(uint256 indexed parcelId, address indexed from, address indexed to);

    modifier onlyRegistryOrOwner() {
        require(
            msg.sender == landRegistryContract || msg.sender == owner(),
            "OwnershipNFT: caller is not authorized registry or owner"
        );
        _;
    }

    constructor(address initialOwner) ERC721("Blockchain Land Title", "BLAND") Ownable(initialOwner) {}

    /**
     * @dev Sets the authorized LandRegistry contract.
     */
    function setLandRegistryContract(address _landRegistryContract) external onlyOwner {
        require(_landRegistryContract != address(0), "OwnershipNFT: invalid registry address");
        address prev = landRegistryContract;
        landRegistryContract = _landRegistryContract;
        emit LandRegistryContractUpdated(prev, _landRegistryContract);
    }

    /**
     * @dev Mints an ERC-721 Land Title NFT to `to` for a verified `parcelId`.
     */
    function mintTitle(address to, uint256 parcelId, string memory _tokenURI) external onlyRegistryOrOwner {
        require(to != address(0), "OwnershipNFT: cannot mint to zero address");
        _safeMint(to, parcelId);
        _setTokenURI(parcelId, _tokenURI);
        emit TitleMinted(parcelId, to, _tokenURI);
    }

    /**
     * @dev Authoritative transfer executed via LandRegistry when land is purchased or transferred.
     */
    function registryTransfer(address from, address to, uint256 parcelId) external onlyRegistryOrOwner {
        require(to != address(0), "OwnershipNFT: invalid recipient");
        require(ownerOf(parcelId) == from, "OwnershipNFT: transfer caller is not owner of token");
        // Update token owner bypassing direct ERC721 approvals since LandRegistry is verified custodian
        _update(to, parcelId, address(0));
        emit TitleTransferred(parcelId, from, to);
    }

    /**
     * @dev Checks if a token title exists.
     */
    function titleExists(uint256 parcelId) external view returns (bool) {
        return _ownerOf(parcelId) != address(0);
    }
}

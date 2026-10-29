// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title LandAccessControl
 * @dev Role-based access control for Land Registry System.
 * Supports Admin, Government Registrar (TNCA node), and Field Land Inspector/Surveyor.
 */
contract LandAccessControl is AccessControl {
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");
    bytes32 public constant INSPECTOR_ROLE = keccak256("INSPECTOR_ROLE");

    event RegistrarAdded(address indexed account, address indexed addedBy);
    event RegistrarRemoved(address indexed account, address indexed removedBy);
    event InspectorAdded(address indexed account, address indexed addedBy);
    event InspectorRemoved(address indexed account, address indexed removedBy);

    modifier onlyAdmin() {
        require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "LandAccessControl: caller is not an admin");
        _;
    }

    modifier onlyRegistrar() {
        require(hasRole(REGISTRAR_ROLE, msg.sender), "LandAccessControl: caller is not a registrar");
        _;
    }

    modifier onlyInspector() {
        require(hasRole(INSPECTOR_ROLE, msg.sender), "LandAccessControl: caller is not an inspector");
        _;
    }

    modifier onlyAuthorizedOfficial() {
        require(
            hasRole(DEFAULT_ADMIN_ROLE, msg.sender) ||
            hasRole(REGISTRAR_ROLE, msg.sender) ||
            hasRole(INSPECTOR_ROLE, msg.sender),
            "LandAccessControl: caller is not an authorized official"
        );
        _;
    }

    constructor(address rootAdmin) {
        require(rootAdmin != address(0), "LandAccessControl: invalid root admin");
        _grantRole(DEFAULT_ADMIN_ROLE, rootAdmin);
        // By default, make admin the role admin for REGISTRAR and INSPECTOR
        _setRoleAdmin(REGISTRAR_ROLE, DEFAULT_ADMIN_ROLE);
        _setRoleAdmin(INSPECTOR_ROLE, DEFAULT_ADMIN_ROLE);
    }

    function addRegistrar(address account) external onlyAdmin {
        require(account != address(0), "LandAccessControl: invalid address");
        grantRole(REGISTRAR_ROLE, account);
        emit RegistrarAdded(account, msg.sender);
    }

    function removeRegistrar(address account) external onlyAdmin {
        revokeRole(REGISTRAR_ROLE, account);
        emit RegistrarRemoved(account, msg.sender);
    }

    function addInspector(address account) external onlyAdmin {
        require(account != address(0), "LandAccessControl: invalid address");
        grantRole(INSPECTOR_ROLE, account);
        emit InspectorAdded(account, msg.sender);
    }

    function removeInspector(address account) external onlyAdmin {
        revokeRole(INSPECTOR_ROLE, account);
        emit InspectorRemoved(account, msg.sender);
    }

    function isAdmin(address account) external view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }

    function isRegistrar(address account) external view returns (bool) {
        return hasRole(REGISTRAR_ROLE, account);
    }

    function isInspector(address account) external view returns (bool) {
        return hasRole(INSPECTOR_ROLE, account);
    }
}

import React, { useState } from "react";
import { Copy, Check, RefreshCw, ExternalLink, FileText } from "lucide-react";
import { Notice } from "../components/ui/Primitives";
import { shortenAddress, maskSensitiveId, getIPFSGatewayUrl, DEPLOYED_CONFIG } from "../utils/web3";
import { ROLES } from "../utils/constants";

export default function ProfilePage({ currentUser, effectiveRole, wallet, onConnectWallet, onLogout }) {
  const [copied, setCopied] = useState(false);

  const walletAddr = wallet?.address || currentUser?.walletAddress || "";
  const addr = currentUser?.address || {};
  const formattedAddress = [addr.cityVillage, addr.tehsil, addr.district, addr.state, addr.pinCode].filter(Boolean).join(", ");
  const roleLabel =
    effectiveRole === ROLES.REGISTRAR
      ? "Government registrar"
      : effectiveRole === ROLES.SURVEYOR
      ? "Surveyor / Inspector"
      : "Citizen / Land owner";

  const copyWallet = () => {
    if (!walletAddr) return;
    navigator.clipboard?.writeText(walletAddr).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const mismatch =
    currentUser?.walletAddress &&
    wallet?.address &&
    currentUser.walletAddress.toLowerCase() !== wallet.address.toLowerCase();

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">Profile &amp; account settings</h1>
          <p className="pg-desc">Identity record, bound Ethereum wallet, and verified on-chain role flags.</p>
        </div>
        <button type="button" className="btn btn-danger-outline" onClick={onLogout}>Sign out</button>
      </div>

      {/* Section 1: Identity */}
      <div className="split-form-guide" style={{ paddingBottom: "2rem", borderBottom: "1px solid var(--rule)" }}>
        <div>
          <h2 style={{ fontSize: "0.95rem", fontWeight: 600, marginBottom: 4 }}>Identity record</h2>
          <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
            Sensitive ID numbers remain masked and are never shown in full.
          </p>
        </div>
        <div>
          <dl className="dl-rows">
            <div className="dl-row"><dt>Full name</dt><dd>{currentUser?.fullName || roleLabel}</dd></div>
            <div className="dl-row"><dt>Account role</dt><dd>{roleLabel}</dd></div>
            <div className="dl-row"><dt>Account status</dt><dd><span className="status-tag ok"><span className="dot ok" />{currentUser?.web3Only ? "Web3 wallet session" : "Active"}</span></dd></div>
            <div className="dl-row"><dt>Email</dt><dd>{currentUser?.email || "Not linked"}</dd></div>
            <div className="dl-row"><dt>Phone</dt><dd>{currentUser?.phone || "Not provided"}</dd></div>
            <div className="dl-row"><dt>Address</dt><dd>{formattedAddress || "Not provided"}</dd></div>
            {currentUser?.officerId && <div className="dl-row"><dt>Officer ID</dt><dd className="hash">{currentUser.officerId}</dd></div>}
            <div className="dl-row"><dt>Aadhaar / national ID</dt><dd className="hash">{maskSensitiveId(currentUser?.aadhaarNumber)}</dd></div>
            <div className="dl-row"><dt>PAN / tax ID</dt><dd className="hash">{maskSensitiveId(currentUser?.panNumber)}</dd></div>
            {currentUser?.kycDocCID && (
              <div className="dl-row">
                <dt>KYC proof</dt>
                <dd><a href={getIPFSGatewayUrl(currentUser.kycDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><FileText size={14} /> Open document <ExternalLink size={12} /></a></dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Section 2: Wallet & On-Chain Permissions */}
      <div className="split-form-guide" style={{ padding: "2rem 0", borderBottom: "1px solid var(--rule)" }}>
        <div>
          <h2 style={{ fontSize: "0.95rem", fontWeight: 600, marginBottom: 4 }}>Wallet &amp; permissions</h2>
          <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
            Read live from LandAccessControl on the connected Ethereum network.
          </p>
        </div>
        <div>
          <dl className="dl-rows">
            <div className="dl-row">
              <dt>Wallet address</dt>
              <dd style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="hash">{walletAddr || "Not connected"}</span>
                {walletAddr && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={copyWallet}>
                    {copied ? <Check size={13} color="#0b5d4b" /> : <Copy size={13} />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </dd>
            </div>
            <div className="dl-row">
              <dt>MetaMask status</dt>
              <dd style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <span className={`status-tag ${wallet?.address ? "ok" : "warn"}`}>
                  <span className={`dot ${wallet?.address ? "ok" : "warn"}`} />
                  {wallet?.address ? `Connected (${shortenAddress(wallet.address)})` : "Not connected"}
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onConnectWallet}>
                  <RefreshCw size={13} /> {wallet?.address ? "Switch wallet" : "Connect wallet"}
                </button>
              </dd>
            </div>
            <div className="dl-row"><dt>Balance</dt><dd className="tabular">{wallet?.balanceEth !== undefined ? `${wallet.balanceEth} ETH` : "—"}</dd></div>
            <div className="dl-row">
              <dt>Network</dt>
              <dd className="tabular">
                {wallet?.chainId ? `Chain ${wallet.chainId} (${wallet.networkName})` : `Configured: ${DEPLOYED_CONFIG?.network || "localhost"} (${DEPLOYED_CONFIG?.chainId || "—"})`}
              </dd>
            </div>
            <div className="dl-row">
              <dt>On-chain role flags</dt>
              <dd style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {wallet?.isAdmin && <span className="status-tag">Admin</span>}
                {wallet?.isRegistrar && <span className="status-tag ok"><span className="dot ok" />REGISTRAR_ROLE</span>}
                {wallet?.isInspector && <span className="status-tag warn"><span className="dot warn" />INSPECTOR_ROLE</span>}
                {wallet?.address && !wallet.isAdmin && !wallet.isRegistrar && !wallet.isInspector && (
                  <span className="status-tag info"><span className="dot info" />Citizen</span>
                )}
                {!wallet?.address && <span style={{ color: "var(--ink-muted)" }}>Connect wallet to inspect roles</span>}
              </dd>
            </div>
          </dl>

          {mismatch && (
            <Notice tone="warn" style={{ marginTop: "1rem" }}>
              <span>
                Active MetaMask wallet ({shortenAddress(wallet.address)}) differs from the wallet stored on your profile ({shortenAddress(currentUser.walletAddress)}). Transactions will use your active MetaMask account.
              </span>
            </Notice>
          )}
        </div>
      </div>

      {/* Section 3: Account Access */}
      <div className="split-form-guide" style={{ paddingTop: "2rem" }}>
        <div>
          <h2 style={{ fontSize: "0.95rem", fontWeight: 600, marginBottom: 4 }}>Account editing</h2>
          <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>Current backend capability.</p>
        </div>
        <Notice tone="info">
          <span>Profile edits and password changes are unavailable because the backend API does not currently provide profile-update or password-change endpoints.</span>
        </Notice>
      </div>
    </div>
  );
}

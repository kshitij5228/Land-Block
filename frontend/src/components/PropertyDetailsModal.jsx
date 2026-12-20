import React, { useEffect, useState } from "react";
import { FileText, ExternalLink, Copy, Check, ShieldCheck, AlertTriangle } from "lucide-react";
import { Drawer, StatusTag, Timeline, Spinner, Notice, SurveyDiagram } from "./ui/Primitives";
import {
  fetchParcelHistory,
  fetchParcelTxLogs,
  verifyTitleOnChain,
  getIPFSGatewayUrl,
  formatDate,
  shortenAddress,
  shortenHash,
  extractSurveyNumber,
  cleanLocationText,
} from "../utils/web3";
import { formatApplicationId, formatCertificateId } from "../utils/constants";

export default function PropertyDetailsModal({ open, parcel, onClose, wallet, footerActions }) {
  const [history, setHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [verification, setVerification] = useState(null);
  const [ownerProfile, setOwnerProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !parcel) return;
    let cancelled = false;
    setLoading(true);
    setHistory([]);
    setLogs([]);
    setVerification(null);
    setOwnerProfile(null);

    const provider = wallet?.provider || wallet?.signer;
    Promise.all([
      fetchParcelHistory(parcel.parcelId, provider).catch(() => []),
      fetchParcelTxLogs(parcel.parcelId, provider).catch(() => []),
      verifyTitleOnChain(parcel.parcelId, provider).catch(() => null),
      parcel.currentOwner
        ? fetch(`/api/auth/me/${encodeURIComponent(parcel.currentOwner)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => (d?.success ? d.user : null))
            .catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([hist, evLogs, ver, prof]) => {
        if (cancelled) return;
        setHistory(hist);
        setLogs(evLogs);
        setVerification(ver);
        setOwnerProfile(prof);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, parcel, wallet]);

  if (!parcel) return null;

  const surveyNo = extractSurveyNumber(parcel.propertyLocation);
  const cleanLoc = cleanLocationText(parcel.propertyLocation);

  const timelineItems = history.map((h, i) => {
    const matched = logs.find(
      (l) =>
        (h.transferType === "REGISTRATION" && l.eventName === "LandRegistered") ||
        (h.transferType === "PURCHASE" && l.eventName === "LandPurchased") ||
        (h.transferType === "DIRECT_TRANSFER" && l.eventName === "LandTransferred") ||
        (h.transferType === "DISPUTE_RESOLUTION" && l.eventName === "ParcelUnlockedAfterDispute")
    );
    const labelMap = {
      REGISTRATION: "Initial registration",
      PURCHASE: `Purchased for ${h.transactionPriceEth} ETH`,
      DIRECT_TRANSFER: "Direct ownership transfer",
      DISPUTE_RESOLUTION: "Reassigned via dispute resolution",
    };
    return {
      id: `${i}-${h.timestamp}`,
      title: labelMap[h.transferType] || h.transferType,
      detail: `Owner ${shortenAddress(h.owner)}`,
      timestamp: h.timestamp,
      txHash: matched?.txHash || "",
      tone: h.transferType === "PURCHASE" ? "ok" : h.transferType === "DISPUTE_RESOLUTION" ? "warn" : "info",
    };
  });

  const copyOwner = () => {
    navigator.clipboard?.writeText(parcel.currentOwner).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title={cleanLoc}
      subtitle={`Parcel #${parcel.parcelId}   ${formatApplicationId(parcel.parcelId)}   ${formatCertificateId(parcel.parcelId)}`}
      footer={
        <>
          {parcel.ipfsDocCID && (
            <a href={getIPFSGatewayUrl(parcel.ipfsDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary">
              <FileText size={15} /> View deed <ExternalLink size={12} />
            </a>
          )}
          {footerActions}
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        <div style={{ margin: "-1.35rem -1.4rem 0" }}>
          <SurveyDiagram parcelId={parcel.parcelId} areaSqFt={parcel.areaSqFt} height={124} />
        </div>

        {/* Status & Asking Price */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <StatusTag status={parcel.status} />
            {parcel.status === 3 && (
              <span className="tabular" style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--ink)" }}>
                {parcel.priceEth} ETH
              </span>
            )}
          </div>
          <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
            Submitted {formatDate(parcel.registeredAt)}
          </span>
        </div>

        {parcel.rejectionReason && (
          <Notice tone="err">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span><strong>Rejection reason:</strong> {parcel.rejectionReason}</span>
          </Notice>
        )}

        {/* Parcel Specification */}
        <section className="section-plain">
          <h3 style={{ fontSize: "0.92rem", fontWeight: 600, marginBottom: "0.75rem" }}>Parcel record</h3>
          <dl className="dl-rows">
            <div className="dl-row"><dt>Survey number</dt><dd>{surveyNo}</dd></div>
            <div className="dl-row"><dt>Land area</dt><dd className="tabular">{Number(parcel.areaSqFt).toLocaleString()} sq. ft.</dd></div>
            <div className="dl-row"><dt>Verification date</dt><dd>{parcel.verifiedAt ? formatDate(parcel.verifiedAt) : "Not yet verified"}</dd></div>
            <div className="dl-row">
              <dt>Owner wallet</dt>
              <dd style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span className="hash">{shortenAddress(parcel.currentOwner)}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={copyOwner} aria-label="Copy owner wallet address">
                  {copied ? <Check size={13} color="#0b5d4b" /> : <Copy size={13} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </dd>
            </div>
            <div className="dl-row"><dt>Registered owner name</dt><dd>{ownerProfile?.fullName || "No off-chain profile linked"}</dd></div>
            <div className="dl-row"><dt>Deed IPFS CID</dt><dd className="hash">{parcel.ipfsDocCID ? shortenHash(parcel.ipfsDocCID) : "Unavailable"}</dd></div>
          </dl>
        </section>

        {/* Live Contract Verification */}
        <section className="section-plain">
          <h3 style={{ fontSize: "0.92rem", fontWeight: 600, marginBottom: "0.75rem" }}>On-chain verification</h3>
          {loading ? (
            <Spinner label="Reading contract state and event logs..." />
          ) : verification ? (
            <>
              <Notice tone={verification.titleExists && verification.ownersMatch ? "ok" : verification.titleExists ? "warn" : "info"}>
                <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {verification.titleExists && verification.ownersMatch
                    ? `ERC-721 title token #${parcel.parcelId} is minted and matches LandRegistry ownership.`
                    : verification.titleExists
                    ? `Owner mismatch: NFT owner ${shortenAddress(verification.nftOwner)} differs from registry owner ${shortenAddress(verification.registryOwner)}.`
                    : "Title NFT has not been minted yet; parcel awaits registrar approval."}
                </span>
              </Notice>
              <dl className="dl-rows" style={{ marginTop: "0.6rem" }}>
                <div className="dl-row"><dt>NFT token ID</dt><dd className="tabular">{verification.titleExists ? `#${parcel.parcelId}` : "Not minted"}</dd></div>
                <div className="dl-row"><dt>Registration TX</dt><dd className="hash">{verification.registeredTxHash ? shortenHash(verification.registeredTxHash) : "Unavailable"}</dd></div>
                <div className="dl-row"><dt>Verification TX</dt><dd className="hash">{verification.verifiedTxHash ? shortenHash(verification.verifiedTxHash) : "Unavailable"}</dd></div>
              </dl>
            </>
          ) : (
            <p style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}>
              Could not reach the blockchain RPC to inspect live title status.
            </p>
          )}
        </section>

        {/* Provenance Timeline */}
        <section className="section-plain">
          <h3 style={{ fontSize: "0.92rem", fontWeight: 600, marginBottom: "0.85rem" }}>Ownership history</h3>
          {loading ? <Spinner label="Loading provenance..." /> : <Timeline items={timelineItems} />}
        </section>
      </div>
    </Drawer>
  );
}

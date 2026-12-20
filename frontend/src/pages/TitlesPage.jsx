import React, { useState, useEffect } from "react";
import { Award, Printer, FileText, ExternalLink, SearchCheck, CheckCircle2, AlertTriangle } from "lucide-react";
import { StatusTag, EmptyBlock, Dialog, Spinner, Notice } from "../components/ui/Primitives";
import PropertyDetailsModal from "../components/PropertyDetailsModal";
import {
  shortenAddress,
  shortenHash,
  getIPFSGatewayUrl,
  formatDate,
  cleanLocationText,
  extractSurveyNumber,
  verifyTitleOnChain,
  fetchParcelTxLogs,
} from "../utils/web3";
import { formatCertificateId } from "../utils/constants";

export default function TitlesPage({ parcels, wallet, currentUser, onNavigate }) {
  const userAddress = (wallet?.address || currentUser?.walletAddress || "").toLowerCase();
  const [txMap, setTxMap] = useState({});
  const [folioParcel, setFolioParcel] = useState(null);
  const [detailsParcel, setDetailsParcel] = useState(null);
  const [verifyState, setVerifyState] = useState({ open: false, loading: false, data: null, error: "" });

  const myTitles = parcels.filter(
    (p) => userAddress && p.currentOwner.toLowerCase() === userAddress && (p.status === 1 || p.status === 3)
  );

  useEffect(() => {
    if (!myTitles.length) return;
    let cancelled = false;
    const provider = wallet?.provider || wallet?.signer;
    Promise.allSettled(
      myTitles.map(async (p) => {
        const logs = await fetchParcelTxLogs(p.parcelId, provider);
        const log = logs.find((l) => l.eventName === "LandVerified");
        return { parcelId: p.parcelId, txHash: log?.txHash || "", blockNumber: log?.blockNumber ?? null };
      })
    ).then((res) => {
      if (cancelled) return;
      const next = {};
      res.forEach((r) => {
        if (r.status === "fulfilled") next[r.value.parcelId] = r.value;
      });
      setTxMap(next);
    });
    return () => { cancelled = true; };
  }, [myTitles.map((t) => t.parcelId).join(","), wallet]);

  const runVerify = async (parcel) => {
    setVerifyState({ open: true, loading: true, data: null, error: "" });
    try {
      const data = await verifyTitleOnChain(parcel.parcelId, wallet?.provider || wallet?.signer);
      setVerifyState({ open: true, loading: false, data, error: "" });
    } catch (err) {
      setVerifyState({ open: true, loading: false, data: null, error: err.message || "Contract check failed." });
    }
  };

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">Digital title folios</h1>
          <p className="pg-desc">
            Official ERC-721 ownership records synchronized with LandRegistry. Open a folio to print or verify live on-chain.
          </p>
        </div>
      </div>

      {myTitles.length === 0 ? (
        <div className="panel">
          <EmptyBlock
            icon={<Award size={24} />}
            title="No verified titles in this wallet"
            description="Titles appear after a registrar approves your land filing or after purchasing a verified parcel."
            action={
              <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", justifyContent: "center" }}>
                <button type="button" className="btn btn-secondary" onClick={() => onNavigate("marketplace")}>Explore marketplace</button>
                <button type="button" className="btn btn-primary" onClick={() => onNavigate("register-land")}>Register land</button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="panel">
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Certificate ID</th>
                  <th>Location &amp; area</th>
                  <th>Token ID</th>
                  <th>Verified date</th>
                  <th>Verification TX</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {myTitles.map((p) => {
                  const tx = txMap[p.parcelId];
                  return (
                    <tr key={p.parcelId}>
                      <td>
                        <div className="cell-main tabular">{formatCertificateId(p.parcelId)}</div>
                        <div className="cell-sub tabular">Parcel #{p.parcelId}</div>
                      </td>
                      <td>
                        <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                        <div className="cell-sub tabular">{Number(p.areaSqFt).toLocaleString()} sq. ft.</div>
                      </td>
                      <td className="tabular">#{p.parcelId}</td>
                      <td style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>{p.verifiedAt ? formatDate(p.verifiedAt) : "—"}</td>
                      <td className="hash" style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                        {tx?.txHash ? shortenHash(tx.txHash) : "Unavailable"}
                      </td>
                      <td><StatusTag status={p.status} /></td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setFolioParcel(p)}>View folio</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => runVerify(p)}>
                            <SearchCheck size={13} /> Verify
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetailsParcel(p)}>History</button>
                          {p.ipfsDocCID && (
                            <a href={getIPFSGatewayUrl(p.ipfsDocCID)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" aria-label="Open original deed">
                              <FileText size={14} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Archival Deed Folio (Newsreader display typography, NO fake QR) */}
      <Dialog
        open={Boolean(folioParcel)}
        onClose={() => setFolioParcel(null)}
        large
        title={folioParcel ? `Title folio ${formatCertificateId(folioParcel.parcelId)}` : ""}
        footer={
          <>
            {folioParcel?.ipfsDocCID && (
              <a href={getIPFSGatewayUrl(folioParcel.ipfsDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary no-print">
                Original deed <ExternalLink size={12} />
              </a>
            )}
            <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
              <Printer size={14} /> Print folio
            </button>
            <button type="button" className="btn btn-primary no-print" onClick={() => setFolioParcel(null)}>Close</button>
          </>
        }
      >
        {folioParcel && (
          <div className="deed-folio">
            <div style={{ textAlign: "center", paddingBottom: "1.4rem", borderBottom: "1px solid var(--rule)", marginBottom: "1.5rem" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)", marginBottom: 6 }}>
                LandBlock Civic Blockchain Registry
              </div>
              <h2 className="deed-folio-title">Certificate of Land Title</h2>
              <div style={{ marginTop: "0.75rem" }}>
                <StatusTag status={folioParcel.status} />
              </div>
            </div>

            <dl className="dl-rows">
              <div className="dl-row"><dt>Certificate reference</dt><dd className="tabular" style={{ fontWeight: 600 }}>{formatCertificateId(folioParcel.parcelId)}</dd></div>
              <div className="dl-row"><dt>Parcel &amp; NFT token ID</dt><dd className="tabular">Parcel #{folioParcel.parcelId} / BLAND Token #{folioParcel.parcelId}</dd></div>
              <div className="dl-row"><dt>Registered owner</dt><dd>{currentUser?.fullName || shortenAddress(folioParcel.currentOwner)}</dd></div>
              <div className="dl-row"><dt>Owner wallet</dt><dd className="hash">{folioParcel.currentOwner}</dd></div>
              <div className="dl-row"><dt>Property location</dt><dd>{cleanLocationText(folioParcel.propertyLocation)}</dd></div>
              <div className="dl-row"><dt>Survey number</dt><dd>{extractSurveyNumber(folioParcel.propertyLocation)}</dd></div>
              <div className="dl-row"><dt>Registered area</dt><dd className="tabular">{Number(folioParcel.areaSqFt).toLocaleString()} sq. ft.</dd></div>
              <div className="dl-row"><dt>Verification date</dt><dd>{folioParcel.verifiedAt ? formatDate(folioParcel.verifiedAt) : "—"}</dd></div>
              <div className="dl-row">
                <dt>Verification transaction</dt>
                <dd className="hash" style={{ fontSize: "0.78rem" }}>
                  {txMap[folioParcel.parcelId]?.txHash || "Unavailable from current RPC log scan"}
                </dd>
              </div>
              <div className="dl-row"><dt>IPFS deed identifier</dt><dd className="hash" style={{ fontSize: "0.78rem" }}>{folioParcel.ipfsDocCID || "—"}</dd></div>
            </dl>
          </div>
        )}
      </Dialog>

      {/* Live Contract Verification Dialog */}
      <Dialog
        open={verifyState.open}
        onClose={() => setVerifyState({ open: false, loading: false, data: null, error: "" })}
        title="On-chain title verification"
        subtitle="Direct read from LandRegistry and OwnershipNFT"
        footer={<button type="button" className="btn btn-ink" onClick={() => setVerifyState({ open: false, loading: false, data: null, error: "" })}>Close</button>}
      >
        {verifyState.loading ? (
          <div style={{ padding: "1.25rem 0" }}><Spinner label="Querying deployed contracts..." /></div>
        ) : verifyState.error ? (
          <Notice tone="err"><AlertTriangle size={16} /><span>{verifyState.error}</span></Notice>
        ) : verifyState.data ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Notice tone={verifyState.data.titleExists && verifyState.data.ownersMatch ? "ok" : "warn"}>
              {verifyState.data.titleExists && verifyState.data.ownersMatch ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              <span>
                {verifyState.data.titleExists && verifyState.data.ownersMatch
                  ? `Synchronized: Registry owner and ERC-721 token #${verifyState.data.parcelId} owner match.`
                  : verifyState.data.titleExists
                  ? "Mismatch between LandRegistry owner and OwnershipNFT owner."
                  : "No ERC-721 token minted for this parcel yet."}
              </span>
            </Notice>
            <dl className="dl-rows">
              <div className="dl-row"><dt>Chain ID</dt><dd className="tabular">{verifyState.data.chainId ?? "—"}</dd></div>
              <div className="dl-row"><dt>OwnershipNFT contract</dt><dd className="hash">{verifyState.data.contractAddress || "—"}</dd></div>
              <div className="dl-row"><dt>Registry owner</dt><dd className="hash">{verifyState.data.registryOwner}</dd></div>
              {verifyState.data.nftOwner && <div className="dl-row"><dt>NFT owner</dt><dd className="hash">{verifyState.data.nftOwner}</dd></div>}
              {verifyState.data.tokenURI && <div className="dl-row"><dt>Token URI</dt><dd className="hash">{verifyState.data.tokenURI}</dd></div>}
              <div className="dl-row"><dt>Verification TX</dt><dd className="hash">{verifyState.data.verifiedTxHash || "Unavailable"}</dd></div>
            </dl>
          </div>
        ) : null}
      </Dialog>

      <PropertyDetailsModal open={Boolean(detailsParcel)} parcel={detailsParcel} onClose={() => setDetailsParcel(null)} wallet={wallet} />
    </div>
  );
}

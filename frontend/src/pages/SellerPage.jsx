import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  LayoutGrid,
  List,
  UploadCloud,
  Check,
  FileText,
  ExternalLink,
  Loader2,
  Trash2,
  Building2,
} from "lucide-react";
import {
  StatusTag,
  EmptyBlock,
  Dialog,
  ConfirmDialog,
  TxBanner,
  Pager,
  Notice,
  ErrorSummary,
  SurveyDiagram,
} from "../components/ui/Primitives";
import PropertyDetailsModal from "../components/PropertyDetailsModal";
import {
  getIPFSGatewayUrl,
  formatDate,
  extractSurveyNumber,
  cleanLocationText,
  shortenHash,
  isValidAddress,
  parseContractError,
} from "../utils/web3";
import { PROPERTY_TYPES, formatApplicationId, formatCertificateId } from "../utils/constants";
import { useToast } from "../components/ui/ToastProvider";

const PAGE_SIZE = 8;

export default function SellerPage({
  initialView = "register",
  parcels,
  wallet,
  currentUser,
  onRegisterLand,
  onListForSale,
  onDelistLand,
  onTransferLand,
  onConnectWallet,
  onNavigate,
}) {
  const { showToast } = useToast();
  const [view, setView] = useState(initialView);
  useEffect(() => { setView(initialView); }, [initialView]);

  // Register Land form
  const [location, setLocation] = useState("");
  const [surveyNo, setSurveyNo] = useState("");
  const [propertyType, setPropertyType] = useState(PROPERTY_TYPES[0]);
  const [areaSqFt, setAreaSqFt] = useState("");
  const [deedFile, setDeedFile] = useState(null);
  const [deedCID, setDeedCID] = useState("");
  const [deedProvider, setDeedProvider] = useState("");
  const [uploadingDeed, setUploadingDeed] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [txState, setTxState] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);

  // My Properties state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mode, setMode] = useState("table");
  const [page, setPage] = useState(1);
  const [detailsParcel, setDetailsParcel] = useState(null);

  const [listParcel, setListParcel] = useState(null);
  const [listPrice, setListPrice] = useState("");
  const [listTx, setListTx] = useState(null);
  const [listBusy, setListBusy] = useState(false);

  const [delistParcel, setDelistParcel] = useState(null);
  const [delistBusy, setDelistBusy] = useState(false);

  const [transferParcel, setTransferParcel] = useState(null);
  const [transferTo, setTransferTo] = useState("");
  const [transferTx, setTransferTx] = useState(null);
  const [transferBusy, setTransferBusy] = useState(false);

  const userAddr = (wallet?.address || currentUser?.walletAddress || "").toLowerCase();
  const ownedAll = useMemo(
    () => (userAddr ? parcels.filter((p) => p.currentOwner.toLowerCase() === userAddr) : []),
    [parcels, userAddr]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedAll.filter((p) => {
      if (statusFilter !== "all" && String(p.status) !== statusFilter) return false;
      if (!q) return true;
      return (
        p.propertyLocation.toLowerCase().includes(q) ||
        String(p.parcelId) === q ||
        formatApplicationId(p.parcelId).toLowerCase().includes(q) ||
        extractSurveyNumber(p.propertyLocation).toLowerCase().includes(q)
      );
    });
  }, [ownedAll, search, statusFilter]);

  useEffect(() => { setPage(1); }, [search, statusFilter]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDeedUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      showToast("Ownership deed must be 25 MB or smaller.", "error");
      return;
    }
    setUploadingDeed(true);
    setFieldErrors((p) => ({ ...p, deedCID: "" }));
    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    try {
      const fd = new FormData();
      fd.append("document", file);
      const res = await fetch("/api/ipfs/upload-file", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Upload failed");
      setDeedCID(data.cid);
      setDeedProvider(data.provider || "ipfs");
      setDeedFile({ name: file.name, size: file.size, previewUrl });
      showToast("Deed uploaded to IPFS.", "success");
    } catch (err) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      showToast(err.message || "Deed upload failed.", "error");
    } finally {
      setUploadingDeed(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setUploadingPhotos(true);
    try {
      const added = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        const fd = new FormData();
        fd.append("document", file);
        const res = await fetch("/api/ipfs/upload-file", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.success) {
          added.push({ name: file.name, cid: data.cid, previewUrl: URL.createObjectURL(file) });
        }
      }
      setPhotos((prev) => [...prev, ...added].slice(0, 4));
      if (added.length) showToast(`Uploaded ${added.length} photo(s) to IPFS.`, "success");
    } catch (err) {
      showToast(`Photo upload failed: ${err.message}`, "error");
    } finally {
      setUploadingPhotos(false);
      e.target.value = "";
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!location.trim()) errs.location = "Enter the property street address or location.";
    if (!surveyNo.trim()) errs.surveyNo = "Enter the official survey number.";
    if (!areaSqFt || Number(areaSqFt) <= 0) errs.areaSqFt = "Enter an area greater than 0 sq. ft.";
    if (!deedCID) errs.deedCID = "Upload the ownership deed document to IPFS.";
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    setReceipt(null);
    setTxState({ phase: "signing", message: "Approve registerLand transaction in MetaMask." });
    try {
      const fullLoc = `${location.trim()} (Survey No: ${surveyNo.trim()})`;
      const result = await onRegisterLand({
        ipfsDocCID: deedCID,
        propertyLocation: fullLoc,
        areaSqFt: Number(areaSqFt),
        propertyType,
        onPending: (hash) => setTxState({ phase: "pending", message: "Waiting for block confirmation.", txHash: hash }),
      });
      setTxState({ phase: "confirmed", message: "Parcel recorded on-chain.", txHash: result.txHash });
      setReceipt({
        parcelId: result.parcelId,
        applicationId: result.parcelId ? formatApplicationId(result.parcelId) : "Recorded",
        txHash: result.txHash,
        submittedAt: Date.now(),
      });
      showToast("Land application submitted.", "success");
      setLocation("");
      setSurveyNo("");
      setAreaSqFt("");
      setDeedFile(null);
      setDeedCID("");
      setPhotos([]);
    } catch (err) {
      const msg = parseContractError(err);
      setTxState({ phase: "error", message: msg });
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmList = async () => {
    if (!listPrice || Number(listPrice) <= 0) {
      setListTx({ phase: "error", message: "Enter an asking price above 0 ETH." });
      return;
    }
    setListBusy(true);
    setListTx({ phase: "signing", message: "Confirm listing transaction in MetaMask." });
    try {
      const res = await onListForSale(listParcel.parcelId, listPrice, (hash) =>
        setListTx({ phase: "pending", message: "Waiting for confirmation.", txHash: hash })
      );
      setListTx({ phase: "confirmed", message: "Listed on marketplace.", txHash: res.txHash });
      showToast(`Parcel #${listParcel.parcelId} listed for ${listPrice} ETH.`, "success");
      setTimeout(() => { setListParcel(null); setListPrice(""); setListTx(null); }, 800);
    } catch (err) {
      setListTx({ phase: "error", message: parseContractError(err) });
    } finally {
      setListBusy(false);
    }
  };

  const confirmDelist = async () => {
    setDelistBusy(true);
    try {
      await onDelistLand(delistParcel.parcelId);
      showToast(`Parcel #${delistParcel.parcelId} delisted.`, "success");
      setDelistParcel(null);
    } catch (err) {
      showToast(parseContractError(err), "error");
    } finally {
      setDelistBusy(false);
    }
  };

  const confirmTransfer = async () => {
    if (!isValidAddress(transferTo)) {
      setTransferTx({ phase: "error", message: "Enter a valid Ethereum address (0x...)." });
      return;
    }
    if (transferTo.toLowerCase() === (wallet?.address || "").toLowerCase()) {
      setTransferTx({ phase: "error", message: "Recipient cannot be your active wallet." });
      return;
    }
    setTransferBusy(true);
    setTransferTx({ phase: "signing", message: "Confirm direct transfer in MetaMask." });
    try {
      const res = await onTransferLand(transferParcel.parcelId, transferTo.trim(), (hash) =>
        setTransferTx({ phase: "pending", message: "Waiting for confirmation.", txHash: hash })
      );
      setTransferTx({ phase: "confirmed", message: "Ownership and title NFT transferred.", txHash: res.txHash });
      showToast(`Transferred parcel #${transferParcel.parcelId}.`, "success");
      setTimeout(() => { setTransferParcel(null); setTransferTo(""); setTransferTx(null); }, 800);
    } catch (err) {
      setTransferTx({ phase: "error", message: parseContractError(err) });
    } finally {
      setTransferBusy(false);
    }
  };

  const errList = Object.entries(fieldErrors)
    .filter(([, v]) => v)
    .map(([k, message]) => ({ id: `land-${k}`, message }));

  return (
    <div>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">{view === "register" ? "Register land" : "My properties"}</h1>
          <p className="pg-desc">
            {view === "register"
              ? "Record parcel details, upload your deed to IPFS, and submit for registrar verification."
              : "Review ownership history, list verified plots for sale, delist listings, or transfer ownership directly."}
          </p>
        </div>
        <div className="seg-toggle" role="tablist" aria-label="Property workspace views">
          <button
            type="button"
            role="tab"
            aria-selected={view === "register"}
            className={`seg-btn ${view === "register" ? "active" : ""}`}
            onClick={() => { setView("register"); onNavigate?.("register-land"); }}
          >
            Register land
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "properties"}
            className={`seg-btn ${view === "properties" ? "active" : ""}`}
            onClick={() => { setView("properties"); onNavigate?.("my-properties"); }}
          >
            My properties ({ownedAll.length})
          </button>
        </div>
      </div>

      {!wallet?.address && (
        <Notice
          tone="warn"
          style={{ marginBottom: "1.35rem" }}
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onConnectWallet}>
              Connect wallet
            </button>
          }
        >
          <span>Connect MetaMask to sign registration, listing, delisting, or transfer transactions.</span>
        </Notice>
      )}

      {/* ────────── REGISTER LAND ────────── */}
      {view === "register" && (
        <div className="split-form-guide">
          {/* Left Process Checklist */}
          <aside style={{ fontSize: "0.84rem", color: "var(--ink-muted)" }}>
            <h2 style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--ink)", marginBottom: "0.75rem" }}>
              Submission sequence
            </h2>
            <ol style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.85rem", borderLeft: "1px solid var(--rule)", paddingLeft: "1rem" }}>
              <li>
                <strong style={{ color: "var(--ink)", display: "block" }}>1. Parcel details</strong>
                Location, survey number, and land area.
              </li>
              <li>
                <strong style={{ color: "var(--ink)", display: "block" }}>2. IPFS deed upload</strong>
                Generates a content-addressed CID.
              </li>
              <li>
                <strong style={{ color: "var(--ink)", display: "block" }}>3. Sign on-chain</strong>
                MetaMask submits to LandRegistry.sol.
              </li>
              <li>
                <strong style={{ color: "var(--ink)", display: "block" }}>4. Registrar review</strong>
                Status stays Pending until approved.
              </li>
            </ol>
            <p style={{ marginTop: "1.25rem", fontSize: "0.78rem", lineHeight: 1.5 }}>
              Contract storage records deed CID, location (with survey number), and area. Property type and extra photo CIDs remain off-chain preview references.
            </p>
          </aside>

          {/* Right Single-Column Form */}
          <div style={{ maxWidth: 680 }}>
            {receipt && (
              <div className="panel" style={{ marginBottom: "1.5rem", borderLeft: "3px solid var(--ok-fg)" }}>
                <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h2 style={{ fontSize: "1.08rem", fontWeight: 600, color: "var(--ok-fg)" }}>
                      Application confirmed on-chain
                    </h2>
                    <StatusTag status={0} />
                  </div>
                  <dl className="dl-grid">
                    <div><dt>Application ID</dt><dd className="tabular">{receipt.applicationId}</dd></div>
                    <div><dt>Parcel ID</dt><dd className="tabular">{receipt.parcelId ? `#${receipt.parcelId}` : "Assigned"}</dd></div>
                    <div><dt>Submission date</dt><dd>{formatDate(receipt.submittedAt)}</dd></div>
                    <div style={{ gridColumn: "1 / -1" }}><dt>Transaction hash</dt><dd className="hash">{receipt.txHash}</dd></div>
                  </dl>
                  <div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => { setView("properties"); onNavigate?.("my-properties"); }}>
                      View application
                    </button>
                  </div>
                </div>
              </div>
            )}

            <form className="panel" onSubmit={handleRegisterSubmit} noValidate>
              <div className="panel-head">
                <h2 className="panel-title">Parcel registration details</h2>
              </div>
              <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
                <ErrorSummary errors={errList} />

                <div className="field">
                  <label htmlFor="land-location" className="field-label">Property location <span className="field-req">*</span></label>
                  <input
                    id="land-location"
                    type="text"
                    placeholder="Plot, street, sector, city, and state"
                    className={`control ${fieldErrors.location ? "invalid" : ""}`}
                    value={location}
                    onChange={(e) => { setLocation(e.target.value); if (fieldErrors.location) setFieldErrors((p) => ({ ...p, location: "" })); }}
                  />
                  {fieldErrors.location && <span className="field-err">{fieldErrors.location}</span>}
                </div>

                <div className="form-row-3">
                  <div className="field">
                    <label htmlFor="land-surveyNo" className="field-label">Survey number <span className="field-req">*</span></label>
                    <input
                      id="land-surveyNo"
                      type="text"
                      placeholder="104/A"
                      className={`control ${fieldErrors.surveyNo ? "invalid" : ""}`}
                      value={surveyNo}
                      onChange={(e) => { setSurveyNo(e.target.value); if (fieldErrors.surveyNo) setFieldErrors((p) => ({ ...p, surveyNo: "" })); }}
                    />
                    {fieldErrors.surveyNo && <span className="field-err">{fieldErrors.surveyNo}</span>}
                  </div>
                  <div className="field">
                    <label htmlFor="land-type" className="field-label">Property type</label>
                    <select id="land-type" className="select" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                      {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="land-areaSqFt" className="field-label">Area (sq. ft.) <span className="field-req">*</span></label>
                    <input
                      id="land-areaSqFt"
                      type="number"
                      min="1"
                      placeholder="2400"
                      className={`control tabular ${fieldErrors.areaSqFt ? "invalid" : ""}`}
                      value={areaSqFt}
                      onChange={(e) => { setAreaSqFt(e.target.value); if (fieldErrors.areaSqFt) setFieldErrors((p) => ({ ...p, areaSqFt: "" })); }}
                    />
                    {fieldErrors.areaSqFt && <span className="field-err">{fieldErrors.areaSqFt}</span>}
                  </div>
                </div>

                <div className="field">
                  <label className="field-label">Ownership deed document (PDF, JPG, PNG, max 25 MB) <span className="field-req">*</span></label>
                  <label htmlFor="land-deedCID" className={`dropzone ${deedCID ? "done" : ""}`}>
                    <input id="land-deedCID" type="file" accept=".pdf,image/*" onChange={handleDeedUpload} className="sr-only" />
                    {uploadingDeed ? (
                      <><Loader2 size={22} className="spin" color="#0b5d4b" /><strong style={{ fontSize: "0.9rem" }}>Uploading deed to IPFS...</strong></>
                    ) : deedCID ? (
                      <>
                        <Check size={22} color="#0b5d4b" />
                        <strong style={{ color: "var(--ok-fg)" }}>Deed uploaded ({deedProvider})</strong>
                        <span className="hash" style={{ fontSize: "0.75rem" }}>{deedCID}</span>
                        <span className="field-hint">Select another file to replace</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud size={22} color="#5b6572" />
                        <strong style={{ fontSize: "0.9rem" }}>Upload ownership deed</strong>
                        <span className="field-hint">Pinned to Pinata IPFS with local SHA-256 fallback</span>
                      </>
                    )}
                  </label>
                  {fieldErrors.deedCID && <span className="field-err">{fieldErrors.deedCID}</span>}

                  {deedFile && deedCID && (
                    <div style={{ marginTop: "0.55rem", display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.65rem 0.8rem", border: "1px solid var(--rule)", borderRadius: "var(--r-sm)", flexWrap: "wrap" }}>
                      {deedFile.previewUrl ? (
                        <img src={deedFile.previewUrl} alt="Ownership deed preview" style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 4 }} />
                      ) : (
                        <FileText size={22} color="#0b5d4b" />
                      )}
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <div style={{ fontWeight: 500, fontSize: "0.85rem" }}>{deedFile.name}</div>
                        <div className="field-hint">{(deedFile.size / 1024).toFixed(1)} KB</div>
                      </div>
                      <a href={getIPFSGatewayUrl(deedCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                        Preview <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label className="field-label">Optional property photos (preview only, max 4)</label>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", flexWrap: "wrap" }}>
                    <label htmlFor="land-photos" className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                      <input id="land-photos" type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="sr-only" />
                      {uploadingPhotos ? <Loader2 size={14} className="spin" /> : <UploadCloud size={14} />}
                      <span>{uploadingPhotos ? "Uploading..." : "Add photos"}</span>
                    </label>
                    <span className="field-hint">Not written into the LandRegistry contract struct.</span>
                  </div>
                  {photos.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(125px, 1fr))", gap: "0.6rem", marginTop: "0.55rem" }}>
                      {photos.map((ph, idx) => (
                        <div key={ph.cid + idx} style={{ position: "relative", border: "1px solid var(--rule)", borderRadius: "var(--r-xs)", overflow: "hidden" }}>
                          <img src={ph.previewUrl} alt={ph.name} style={{ width: "100%", height: 76, objectFit: "cover", display: "block" }} />
                          <div className="hash" style={{ fontSize: "0.68rem", padding: "3px 5px", color: "var(--ink-muted)" }}>{shortenHash(ph.cid)}</div>
                          <button
                            type="button"
                            aria-label={`Remove ${ph.name}`}
                            onClick={() => { URL.revokeObjectURL(ph.previewUrl); setPhotos((p) => p.filter((_, i) => i !== idx)); }}
                            style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, border: "none", borderRadius: 3, background: "rgba(17,24,39,0.78)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {txState && <TxBanner state={txState} />}

                <div style={{ paddingTop: "0.35rem" }}>
                  <button type="submit" className="btn btn-primary btn-lg" disabled={submitting || uploadingDeed || uploadingPhotos}>
                    {submitting && <Loader2 size={15} className="spin" />}
                    <span>{submitting ? "Confirming transaction..." : "Submit registration on-chain"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ────────── MY PROPERTIES ────────── */}
      {view === "properties" && (
        <>
          <div className="toolbar">
            <div className="control-wrap" style={{ flex: 1, minWidth: 220 }}>
              <Search size={15} className="c-left" />
              <input
                type="text"
                className="control has-left"
                placeholder="Search parcel ID, application ID, survey number, or location"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search my properties"
              />
            </div>
            <select
              className="select"
              style={{ width: "auto", minWidth: 180 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="0">Pending verification</option>
              <option value="1">Verified</option>
              <option value="2">Rejected</option>
              <option value="3">Listed for sale</option>
              <option value="4">Disputed</option>
            </select>
            <div className="seg-toggle" role="group" aria-label="Layout view">
              <button type="button" className={`seg-btn ${mode === "table" ? "active" : ""}`} onClick={() => setMode("table")} aria-label="Table view">
                <List size={15} />
              </button>
              <button type="button" className={`seg-btn ${mode === "grid" ? "active" : ""}`} onClick={() => setMode("grid")} aria-label="Grid view">
                <LayoutGrid size={15} />
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="panel">
              <EmptyBlock
                icon={<Building2 size={24} />}
                title={userAddr ? "No properties found" : "Connect a wallet to load owned parcels"}
                description={userAddr ? "Try adjusting your search or register a new parcel." : "Ownership is matched directly against your Ethereum wallet address."}
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => (userAddr ? setView("register") : onConnectWallet?.())}>
                    {userAddr ? "Register land" : "Connect wallet"}
                  </button>
                }
              />
            </div>
          ) : mode === "table" ? (
            <div className="panel">
              <div className="table-scroll">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Parcel</th>
                      <th>Location &amp; survey</th>
                      <th>Area</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((p) => (
                      <tr key={p.parcelId}>
                        <td>
                          <div className="cell-main tabular">#{p.parcelId}</div>
                          <div className="cell-sub tabular">{formatCertificateId(p.parcelId)}</div>
                        </td>
                        <td>
                          <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                          <div className="cell-sub">Survey {extractSurveyNumber(p.propertyLocation)}</div>
                        </td>
                        <td className="tabular">{Number(p.areaSqFt).toLocaleString()} sf</td>
                        <td className="tabular">{p.status === 3 ? `${p.priceEth} ETH` : "—"}</td>
                        <td><StatusTag status={p.status} /></td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailsParcel(p)}>Details</button>
                            {p.status === 1 && (
                              <>
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => { setListParcel(p); setListPrice(""); setListTx(null); }}>List</button>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setTransferParcel(p); setTransferTo(""); setTransferTx(null); }}>Transfer</button>
                              </>
                            )}
                            {p.status === 3 && (
                              <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setDelistParcel(p)}>Delist</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
            </div>
          ) : (
            <>
              <div className="parcel-grid">
                {pageRows.map((p) => (
                  <article key={p.parcelId} className="parcel-tile">
                    <SurveyDiagram parcelId={p.parcelId} areaSqFt={p.areaSqFt} height={106} />
                    <div style={{ padding: "1rem 1.1rem", display: "flex", flexDirection: "column", gap: "0.65rem", flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span className="tabular" style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--ink-muted)" }}>
                          Parcel #{p.parcelId}
                        </span>
                        <StatusTag status={p.status} />
                      </div>
                      <h3 style={{ fontSize: "0.96rem", fontWeight: 600 }}>{cleanLocationText(p.propertyLocation)}</h3>
                      <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                        Survey {extractSurveyNumber(p.propertyLocation)}
                        {p.status === 3 ? ` · ${p.priceEth} ETH` : ""}
                      </div>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "auto", paddingTop: "0.5rem" }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailsParcel(p)}>Details</button>
                        {p.status === 1 && (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setListParcel(p); setListPrice(""); setListTx(null); }}>List</button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setTransferParcel(p); setTransferTo(""); setTransferTx(null); }}>Transfer</button>
                          </>
                        )}
                        {p.status === 3 && (
                          <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setDelistParcel(p)}>Delist</button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="panel" style={{ marginTop: "0.85rem" }}>
                <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </div>
            </>
          )}
        </>
      )}

      <PropertyDetailsModal open={Boolean(detailsParcel)} parcel={detailsParcel} onClose={() => setDetailsParcel(null)} wallet={wallet} />

      <Dialog
        open={Boolean(listParcel)}
        onClose={listBusy ? undefined : () => setListParcel(null)}
        title={listParcel ? `List parcel #${listParcel.parcelId}` : ""}
        subtitle={listParcel ? cleanLocationText(listParcel.propertyLocation) : ""}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setListParcel(null)} disabled={listBusy}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={confirmList} disabled={listBusy}>
              {listBusy && <Loader2 size={14} className="spin" />}
              <span>{listBusy ? "Confirming..." : "List for sale"}</span>
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <div className="field">
            <label htmlFor="list-eth" className="field-label">Asking price (ETH)</label>
            <input id="list-eth" type="number" step="0.001" min="0" className="control tabular" placeholder="2.5" value={listPrice} onChange={(e) => setListPrice(e.target.value)} />
            <span className="field-hint">Excess ETH sent by a buyer is refunded atomically by the smart contract.</span>
          </div>
          {listTx && <TxBanner state={listTx} />}
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delistParcel)}
        onClose={() => setDelistParcel(null)}
        onConfirm={confirmDelist}
        loading={delistBusy}
        variant="danger"
        confirmLabel="Remove listing"
        title={delistParcel ? `Delist parcel #${delistParcel.parcelId}` : ""}
        message="This removes the parcel from the public marketplace and returns its status to Verified."
      />

      <Dialog
        open={Boolean(transferParcel)}
        onClose={transferBusy ? undefined : () => setTransferParcel(null)}
        title={transferParcel ? `Transfer parcel #${transferParcel.parcelId}` : ""}
        subtitle="Direct ownership and ERC-721 title handover with 0 ETH payment"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTransferParcel(null)} disabled={transferBusy}>Cancel</button>
            <button type="button" className="btn btn-ink" onClick={confirmTransfer} disabled={transferBusy}>
              {transferBusy && <Loader2 size={14} className="spin" />}
              <span>{transferBusy ? "Transferring..." : "Transfer ownership"}</span>
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <Notice tone="warn">
            <span>Direct transfers are permanent on-chain and require no payment inside the contract.</span>
          </Notice>
          <div className="field">
            <label htmlFor="transfer-to" className="field-label">Recipient Ethereum address</label>
            <input id="transfer-to" type="text" className="control hash" placeholder="0x..." value={transferTo} onChange={(e) => setTransferTo(e.target.value)} />
          </div>
          {transferTx && <TxBanner state={transferTx} />}
        </div>
      </Dialog>
    </div>
  );
}

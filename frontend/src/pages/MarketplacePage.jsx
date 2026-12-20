import React, { useMemo, useState, useEffect } from "react";
import { Search, SlidersHorizontal, X, Store, LayoutGrid, List, Loader2 } from "lucide-react";
import confetti from "canvas-confetti";
import {
  StatusTag,
  EmptyBlock,
  Dialog,
  Pager,
  TxBanner,
  Notice,
  SurveyDiagram,
} from "../components/ui/Primitives";
import PropertyDetailsModal from "../components/PropertyDetailsModal";
import {
  shortenAddress,
  cleanLocationText,
  extractSurveyNumber,
  parseContractError,
  formatDate,
} from "../utils/web3";
import { PROPERTY_TYPES, formatCertificateId } from "../utils/constants";
import { useToast } from "../components/ui/ToastProvider";

const PAGE_SIZE = 9;

export default function MarketplacePage({
  parcels,
  wallet,
  currentUser,
  onBuyLand,
  onConnectWallet,
  onNavigate,
}) {
  const { showToast } = useToast();
  const isGuest = !currentUser && !wallet;

  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "table"
  const [locationFilter, setLocationFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minArea, setMinArea] = useState("");
  const [maxArea, setMaxArea] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  const [detailsParcel, setDetailsParcel] = useState(null);
  const [buyParcel, setBuyParcel] = useState(null);
  const [buyTx, setBuyTx] = useState(null);
  const [buying, setBuying] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const listed = useMemo(() => parcels.filter((p) => p.status === 3), [parcels]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const arr = listed.filter((p) => {
      const price = Number(p.priceEth || 0);
      const area = Number(p.areaSqFt || 0);
      const survey = extractSurveyNumber(p.propertyLocation).toLowerCase();
      if (q) {
        const hit =
          p.propertyLocation.toLowerCase().includes(q) ||
          p.currentOwner.toLowerCase().includes(q) ||
          survey.includes(q) ||
          String(p.parcelId) === q ||
          formatCertificateId(p.parcelId).toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (loc && !p.propertyLocation.toLowerCase().includes(loc)) return false;
      if (typeFilter !== "all") {
        const text = `${p.propertyType || ""} ${p.propertyLocation}`.toLowerCase();
        if (!text.includes(typeFilter.toLowerCase())) return false;
      }
      if (minPrice !== "" && price < Number(minPrice)) return false;
      if (maxPrice !== "" && price > Number(maxPrice)) return false;
      if (minArea !== "" && area < Number(minArea)) return false;
      if (maxArea !== "" && area > Number(maxArea)) return false;
      return true;
    });

    arr.sort((a, b) => {
      if (sortBy === "price-asc") return Number(a.priceEth || 0) - Number(b.priceEth || 0);
      if (sortBy === "price-desc") return Number(b.priceEth || 0) - Number(a.priceEth || 0);
      if (sortBy === "area-desc") return Number(b.areaSqFt || 0) - Number(a.areaSqFt || 0);
      return (b.registeredAt || b.parcelId) - (a.registeredAt || a.parcelId);
    });
    return arr;
  }, [listed, search, locationFilter, typeFilter, minPrice, maxPrice, minArea, maxArea, sortBy]);

  useEffect(() => { setPage(1); }, [search, locationFilter, typeFilter, minPrice, maxPrice, minArea, maxArea, sortBy]);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const hasFilters = Boolean(search || locationFilter || minPrice || maxPrice || minArea || maxArea) || typeFilter !== "all";
  const reset = () => { setSearch(""); setLocationFilter(""); setTypeFilter("all"); setMinPrice(""); setMaxPrice(""); setMinArea(""); setMaxArea(""); setSortBy("newest"); };
  const myAddr = (wallet?.address || "").toLowerCase();

  const openBuy = (p) => { setDetailsParcel(null); setReceipt(null); setBuyTx(null); setBuyParcel(p); };

  const confirmBuy = async () => {
    if (!buyParcel) return;
    setBuying(true);
    setBuyTx({ phase: "signing", message: "Approve buyLand transaction in MetaMask." });
    try {
      const res = await onBuyLand(buyParcel.parcelId, buyParcel.priceWei, (hash) =>
        setBuyTx({ phase: "pending", message: "Payment broadcast. Waiting for confirmation.", txHash: hash })
      );
      setBuyTx({ phase: "confirmed", message: "Ownership transfer confirmed.", txHash: res.txHash });
      setReceipt({
        parcelId: buyParcel.parcelId,
        location: cleanLocationText(buyParcel.propertyLocation),
        priceEth: buyParcel.priceEth,
        previousOwner: buyParcel.currentOwner,
        newOwner: res.buyer || wallet?.address || "",
        txHash: res.txHash,
        completedAt: Date.now(),
      });
      confetti({ particleCount: 55, spread: 52, origin: { y: 0.65 } });
      showToast(`Purchased parcel #${buyParcel.parcelId}.`, "success");
    } catch (err) {
      const msg = parseContractError(err);
      setBuyTx({ phase: "error", message: msg });
      showToast(msg, "error");
    } finally {
      setBuying(false);
    }
  };

  return (
    <div style={isGuest ? { maxWidth: "var(--content-max)", margin: "0 auto", padding: "2.25rem 1.5rem 4rem" } : undefined}>
      <div className="pg-head">
        <div>
          <h1 className="pg-title">Property marketplace</h1>
          <p className="pg-desc">Verified parcels listed directly on LandRegistry with atomic ETH settlement.</p>
        </div>
        <div className="tabular" style={{ fontSize: "0.85rem", color: "var(--ink-muted)", fontWeight: 500 }}>
          {filtered.length} listing{filtered.length === 1 ? "" : "s"}
        </div>
      </div>

      {isGuest && (
        <Notice
          tone="info"
          style={{ marginBottom: "1.25rem" }}
          action={
            <div style={{ display: "flex", gap: "0.45rem" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate("login")}>Sign in</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("register")}>Create account</button>
            </div>
          }
        >
          <span>Viewing as guest. Sign in or connect MetaMask to purchase a verified parcel.</span>
        </Notice>
      )}

      {/* Search & Controls Toolbar */}
      <div className="toolbar">
        <div className="control-wrap" style={{ flex: 1, minWidth: 230 }}>
          <Search size={15} className="c-left" />
          <input
            type="text"
            className="control has-left"
            placeholder="Search location, survey number, parcel ID, or seller address"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search marketplace listings"
          />
        </div>
        <select className="select" style={{ width: "auto", minWidth: 165 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort listings">
          <option value="newest">Newest first</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="area-desc">Largest area</option>
        </select>
        <button type="button" className={`btn ${filtersOpen ? "btn-primary" : "btn-secondary"}`} onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen}>
          <SlidersHorizontal size={15} /> Filters
        </button>
        <div className="seg-toggle" role="group" aria-label="Listing layout">
          <button type="button" className={`seg-btn ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")} aria-label="Grid view"><LayoutGrid size={15} /></button>
          <button type="button" className={`seg-btn ${viewMode === "table" ? "active" : ""}`} onClick={() => setViewMode("table")} aria-label="Table view"><List size={15} /></button>
        </div>
        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {filtersOpen && (
        <div className="filter-panel">
          <div className="field">
            <label htmlFor="mk-loc" className="field-label">Location</label>
            <input id="mk-loc" type="text" className="control" placeholder="City, sector, or state" value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mk-type" className="field-label">Property type</label>
            <select id="mk-type" className="select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All types</option>
              {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="field-hint">Matches text in location field.</span>
          </div>
          <div className="field">
            <label htmlFor="mk-pmin" className="field-label">Min price (ETH)</label>
            <input id="mk-pmin" type="number" min="0" step="0.01" className="control tabular" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mk-pmax" className="field-label">Max price (ETH)</label>
            <input id="mk-pmax" type="number" min="0" step="0.01" className="control tabular" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mk-amin" className="field-label">Min area (sq. ft.)</label>
            <input id="mk-amin" type="number" min="0" className="control tabular" value={minArea} onChange={(e) => setMinArea(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mk-amax" className="field-label">Max area (sq. ft.)</label>
            <input id="mk-amax" type="number" min="0" className="control tabular" value={maxArea} onChange={(e) => setMaxArea(e.target.value)} />
          </div>
        </div>
      )}

      {pageItems.length === 0 ? (
        <div className="panel">
          <EmptyBlock
            icon={<Store size={24} />}
            title={listed.length === 0 ? "No verified listings available" : "No listings match your filters"}
            description={
              listed.length === 0
                ? "Parcels appear here only after registrar approval and an owner listing transaction on LandRegistry."
                : "Adjust your location, price, or area filters to widen results."
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>Reset filters</button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("register-land")}>Register land</button>
              )
            }
          />
        </div>
      ) : viewMode === "grid" ? (
        <>
          <div className="parcel-grid">
            {pageItems.map((p) => {
              const isOwn = myAddr && p.currentOwner.toLowerCase() === myAddr;
              return (
                <article key={p.parcelId} className="parcel-tile">
                  <SurveyDiagram parcelId={p.parcelId} areaSqFt={p.areaSqFt} height={116} />
                  <div style={{ padding: "1.1rem 1.2rem", display: "flex", flexDirection: "column", gap: "0.7rem", flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span className="tabular" style={{ fontSize: "0.78rem", color: "var(--ink-muted)", fontWeight: 500 }}>
                        {formatCertificateId(p.parcelId)}
                      </span>
                      <StatusTag status={1} />
                    </div>

                    <div>
                      <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: 3 }}>{cleanLocationText(p.propertyLocation)}</h2>
                      <div style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                        Survey {extractSurveyNumber(p.propertyLocation)} · {Number(p.areaSqFt).toLocaleString()} sq. ft.
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingTop: "0.65rem", borderTop: "1px solid var(--rule-subtle)", marginTop: "auto" }}>
                      <div>
                        <div className="tabular" style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--ink)" }}>{p.priceEth} ETH</div>
                        <div className="hash" style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>{shortenAddress(p.currentOwner)}</div>
                      </div>
                      {isOwn && <span className="status-tag">Your listing</span>}
                    </div>

                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setDetailsParcel(p)}>Details</button>
                      {!isOwn && (
                        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => openBuy(p)}>Buy property</button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="panel" style={{ marginTop: "0.85rem" }}>
            <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </div>
        </>
      ) : (
        <div className="panel">
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Parcel</th>
                  <th>Location &amp; survey</th>
                  <th>Area</th>
                  <th>Seller</th>
                  <th>Price</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((p) => {
                  const isOwn = myAddr && p.currentOwner.toLowerCase() === myAddr;
                  return (
                    <tr key={p.parcelId}>
                      <td className="tabular" style={{ fontWeight: 600 }}>#{p.parcelId}</td>
                      <td>
                        <div className="cell-main">{cleanLocationText(p.propertyLocation)}</div>
                        <div className="cell-sub">Survey {extractSurveyNumber(p.propertyLocation)}</div>
                      </td>
                      <td className="tabular">{Number(p.areaSqFt).toLocaleString()} sf</td>
                      <td className="hash" style={{ fontSize: "0.78rem" }}>{shortenAddress(p.currentOwner)}</td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{p.priceEth} ETH</td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "0.35rem" }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailsParcel(p)}>Details</button>
                          {!isOwn && <button type="button" className="btn btn-primary btn-sm" onClick={() => openBuy(p)}>Buy</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      {/* Right Slide-Over Property Details Drawer */}
      <PropertyDetailsModal
        open={Boolean(detailsParcel)}
        parcel={detailsParcel}
        onClose={() => setDetailsParcel(null)}
        wallet={wallet}
        footerActions={
          detailsParcel && !(myAddr && detailsParcel.currentOwner.toLowerCase() === myAddr) && (
            <button type="button" className="btn btn-primary" onClick={() => openBuy(detailsParcel)}>
              Buy for {detailsParcel.priceEth} ETH
            </button>
          )
        }
      />

      {/* Purchase Confirmation Dialog */}
      <Dialog
        open={Boolean(buyParcel)}
        onClose={buying ? undefined : () => setBuyParcel(null)}
        title={receipt ? "Ownership transfer confirmed" : "Confirm property purchase"}
        subtitle={buyParcel ? `Parcel #${buyParcel.parcelId}, ${formatCertificateId(buyParcel.parcelId)}` : ""}
        footer={
          receipt ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => { setBuyParcel(null); onNavigate("titles"); }}>View title folio</button>
              <button type="button" className="btn btn-primary" onClick={() => setBuyParcel(null)}>Done</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setBuyParcel(null)} disabled={buying}>Cancel</button>
              {!wallet?.address ? (
                <button type="button" className="btn btn-primary" onClick={onConnectWallet}>Connect wallet</button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={confirmBuy} disabled={buying}>
                  {buying && <Loader2 size={14} className="spin" />}
                  <span>{buying ? "Confirming..." : `Confirm & pay ${buyParcel?.priceEth || 0} ETH`}</span>
                </button>
              )}
            </>
          )
        }
      >
        {receipt ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Notice tone="ok"><span>ERC-721 title token and LandRegistry ownership transferred on-chain.</span></Notice>
            <dl className="dl-rows">
              <div className="dl-row"><dt>Property</dt><dd>{receipt.location}</dd></div>
              <div className="dl-row"><dt>Amount paid</dt><dd className="tabular">{receipt.priceEth} ETH</dd></div>
              <div className="dl-row"><dt>Previous owner</dt><dd className="hash">{shortenAddress(receipt.previousOwner)}</dd></div>
              <div className="dl-row"><dt>New owner</dt><dd className="hash">{shortenAddress(receipt.newOwner)}</dd></div>
              <div className="dl-row"><dt>Completed</dt><dd>{formatDate(receipt.completedAt)}</dd></div>
              <div className="dl-row"><dt>Transaction hash</dt><dd className="hash">{receipt.txHash}</dd></div>
            </dl>
          </div>
        ) : buyParcel ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
              <div className="dl-row"><dt>Location</dt><dd>{cleanLocationText(buyParcel.propertyLocation)}</dd></div>
              <div className="dl-row"><dt>Area</dt><dd className="tabular">{Number(buyParcel.areaSqFt).toLocaleString()} sq. ft.</dd></div>
              <div className="dl-row"><dt>Seller</dt><dd className="hash">{shortenAddress(buyParcel.currentOwner)}</dd></div>
              <div className="dl-row"><dt>Settlement price</dt><dd className="tabular" style={{ fontWeight: 700, fontSize: "1.05rem" }}>{buyParcel.priceEth} ETH</dd></div>
            </dl>
            <p style={{ fontSize: "0.83rem", color: "var(--ink-muted)" }}>
              Confirming calls buyLand on LandRegistry. Exact ETH transfers to the seller, excess ETH is refunded, and the ERC-721 title token moves to your wallet in one atomic transaction.
            </p>
            {buyTx && <TxBanner state={buyTx} />}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

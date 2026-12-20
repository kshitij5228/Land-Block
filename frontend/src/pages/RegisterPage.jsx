import React, { useState, useEffect } from "react";
import {
  Check,
  UploadCloud,
  FileText,
  ExternalLink,
  Wallet,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import { connectWallet, getIPFSGatewayUrl, maskSensitiveId } from "../utils/web3";
import { Notice, ErrorSummary } from "../components/ui/Primitives";

const STEPS = [
  { num: 1, title: "Account type", desc: "Choose your registry role" },
  { num: 2, title: "Personal details", desc: "Legal name and contact" },
  { num: 3, title: "Identity verification", desc: "ID numbers and proof" },
  { num: 4, title: "Residential address", desc: "Jurisdiction records" },
  { num: 5, title: "Wallet connection", desc: "Bind MetaMask address" },
  { num: 6, title: "Review and finish", desc: "Password and declaration" },
];

export default function RegisterPage({ onRegisterSuccess, onNavigate }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    role: "citizen",
    officerId: "",
    departmentCode: "",
    fullName: "",
    fatherOrSpouseName: "",
    dob: "",
    gender: "male",
    email: "",
    phone: "",
    aadhaarNumber: "",
    panNumber: "",
    kycDocCID: "",
    state: "",
    district: "",
    tehsil: "",
    cityVillage: "",
    pinCode: "",
    walletAddress: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });

  const [kycFile, setKycFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [walletInfo, setWalletInfo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (kycFile?.previewUrl) URL.revokeObjectURL(kycFile.previewUrl);
    };
  }, [kycFile]);

  const setField = (k, v) => {
    setFormData((p) => ({ ...p, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((p) => ({ ...p, [k]: "" }));
    if (serverError) setServerError("");
  };

  const handleKycUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setServerError("Identity proof must be 15 MB or smaller.");
      return;
    }
    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setUploading(true);
    setUploadPct(35);
    setServerError("");
    try {
      const fd = new FormData();
      fd.append("document", file);
      setUploadPct(70);
      const res = await fetch("/api/ipfs/upload-file", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Upload failed.");
      setUploadPct(100);
      setField("kycDocCID", data.cid);
      setKycFile({ name: file.name, size: file.size, previewUrl, provider: data.provider });
    } catch (err) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setUploadPct(0);
      setServerError(`Identity document upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleConnect = async () => {
    setConnecting(true);
    setServerError("");
    try {
      const w = await connectWallet();
      setWalletInfo(w);
      setField("walletAddress", w.address);
    } catch (err) {
      setServerError(err.message || "Could not connect MetaMask.");
    } finally {
      setConnecting(false);
    }
  };

  const validateStep = (n) => {
    const errs = {};
    if (n === 1 && formData.role === "registrar" && !formData.officerId.trim()) {
      errs.officerId = "Enter your government officer employee ID.";
    }
    if (n === 2) {
      if (!formData.fullName.trim()) errs.fullName = "Enter your full legal name.";
      if (!formData.email.trim()) errs.email = "Enter an email address.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) errs.email = "Enter a valid email address.";
      if (!formData.phone.trim()) errs.phone = "Enter your mobile phone number.";
    }
    if (n === 3) {
      if (!formData.aadhaarNumber.trim()) errs.aadhaarNumber = "Enter your 12-digit Aadhaar or national ID.";
      else if (!/^\d{12}$/.test(formData.aadhaarNumber.trim())) errs.aadhaarNumber = "ID number must be exactly 12 digits.";
    }
    if (n === 4) {
      if (!formData.state.trim()) errs.state = "Enter your state or province.";
      if (!formData.district.trim()) errs.district = "Enter your district.";
      if (!formData.pinCode.trim()) errs.pinCode = "Enter your postal PIN code.";
      else if (!/^\d{4,10}$/.test(formData.pinCode.trim())) errs.pinCode = "Enter a valid numeric postal code.";
    }
    if (n === 5 && !formData.walletAddress.trim()) {
      errs.walletAddress = "Connect your MetaMask wallet before continuing.";
    }
    if (n === 6) {
      if (!formData.password || formData.password.length < 6) errs.password = "Password must be at least 6 characters.";
      if (formData.password !== formData.confirmPassword) errs.confirmPassword = "Passwords do not match.";
      if (!formData.acceptedTerms) errs.acceptedTerms = "Confirm the declaration to create your account.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const next = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(6, s + 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const back = () => {
    setFieldErrors({});
    setServerError("");
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(6)) return;
    setSubmitting(true);
    setServerError("");
    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        fatherOrSpouseName: formData.fatherOrSpouseName.trim(),
        dob: formData.dob,
        gender: formData.gender,
        aadhaarNumber: formData.aadhaarNumber.trim(),
        panNumber: formData.panNumber.trim().toUpperCase(),
        address: {
          state: formData.state.trim(),
          district: formData.district.trim(),
          tehsil: formData.tehsil.trim(),
          cityVillage: formData.cityVillage.trim(),
          pinCode: formData.pinCode.trim(),
        },
        walletAddress: formData.walletAddress.trim(),
        password: formData.password,
        officerId: formData.officerId.trim(),
        departmentCode: formData.departmentCode.trim(),
        kycDocCID: formData.kycDocCID,
      };
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Registration failed.");
      onRegisterSuccess(data.user, walletInfo);
    } catch (err) {
      setServerError(err.message || "Unable to complete registration.");
    } finally {
      setSubmitting(false);
    }
  };

  const errItems = Object.entries(fieldErrors)
    .filter(([, v]) => v)
    .map(([k, message]) => ({ id: `reg-${k}`, message }));

  return (
    <div className="split-auth">
      {/* Left Vertical Progress Rail */}
      <aside className="auth-aside" aria-label="Registration steps">
        <div>
          <h2 style={{ fontSize: "1.6rem", fontWeight: 600, color: "#ffffff", marginBottom: "0.45rem" }}>
            Create account
          </h2>
          <p style={{ color: "#bfd4cd", fontSize: "0.875rem", marginBottom: "2.25rem" }}>
            Complete all six steps to link your identity record and wallet.
          </p>

          <ol style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {STEPS.map((s) => {
              const active = step === s.num;
              const done = step > s.num;
              return (
                <li key={s.num}>
                  <button
                    type="button"
                    disabled={s.num > step}
                    onClick={() => s.num < step && setStep(s.num)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.8rem",
                      padding: "0.65rem 0.7rem",
                      borderRadius: "var(--r-sm)",
                      border: "none",
                      background: active ? "rgba(255,255,255,0.1)" : "transparent",
                      color: active ? "#ffffff" : done ? "#c8e0d8" : "#8aa89f",
                      textAlign: "left",
                      cursor: s.num < step ? "pointer" : "default",
                      opacity: 1,
                    }}
                  >
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        flexShrink: 0,
                        border: done ? "1.5px solid #8fd3c2" : active ? "1.5px solid #ffffff" : "1px solid rgba(255,255,255,0.3)",
                        background: done ? "#8fd3c2" : "transparent",
                        color: done ? "#0d2b24" : active ? "#ffffff" : "#8aa89f",
                      }}
                    >
                      {done ? <Check size={13} /> : s.num}
                    </span>
                    <div>
                      <div style={{ fontSize: "0.88rem", fontWeight: active ? 600 : 500 }}>{s.title}</div>
                      <div style={{ fontSize: "0.75rem", opacity: 0.75 }}>{s.desc}</div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div style={{ fontSize: "0.8rem", color: "#9eb8b0" }}>
          Progress: Step {step} of 6
        </div>
      </aside>

      {/* Right Form Surface */}
      <div className="auth-main">
        <form onSubmit={handleSubmit} noValidate style={{ width: "100%", maxWidth: 540 }}>
          {/* Mobile step progress bar */}
          <div style={{ marginBottom: "1.5rem" }}>
            <div style={{ fontSize: "0.8rem", color: "var(--spruce)", fontWeight: 600, marginBottom: 4 }}>
              Step {step} of 6
            </div>
            <h1 style={{ fontSize: "1.55rem", fontWeight: 700, marginBottom: "0.3rem" }}>
              {STEPS[step - 1].title}
            </h1>
            <p style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>{STEPS[step - 1].desc}</p>
            <div style={{ height: 3, background: "var(--rule)", marginTop: "0.95rem", borderRadius: 2, overflow: "hidden" }}>
              <div style={{ width: `${((step - 1) / 5) * 100}%`, height: "100%", background: "var(--spruce)", transition: "width 220ms ease" }} />
            </div>
          </div>

          <ErrorSummary errors={errItems} />

          {serverError && (
            <Notice tone="err" style={{ marginBottom: "1rem" }}>
              <span>{serverError}</span>
            </Notice>
          )}

          {/* Step 1 */}
          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
              {[
                { val: "citizen", title: "Citizen / Land owner", desc: "Register plots, buy and sell verified land, inspect title folios, and file disputes." },
                { val: "registrar", title: "Government registrar", desc: "Review applications, mint ERC-721 title NFTs, reject filings, and resolve disputes." },
                { val: "surveyor", title: "Surveyor / Inspector", desc: "View pending parcel inspection queues. Cannot approve or reject titles." },
              ].map((opt) => {
                const selected = formData.role === opt.val;
                return (
                  <label
                    key={opt.val}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.85rem",
                      padding: "1rem 1.1rem",
                      border: selected ? "1.5px solid var(--spruce)" : "1px solid var(--rule)",
                      background: selected ? "var(--spruce-soft)" : "var(--surface)",
                      borderRadius: "var(--r-sm)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={opt.val}
                      checked={selected}
                      onChange={() => setField("role", opt.val)}
                      style={{ accentColor: "var(--spruce)", marginTop: 4 }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>{opt.title}</div>
                      <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)", marginTop: 2 }}>{opt.desc}</div>
                    </div>
                  </label>
                );
              })}

              {formData.role === "registrar" && (
                <div style={{ padding: "1rem 0 0", marginTop: "0.5rem", borderTop: "1px solid var(--rule-subtle)", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <div className="field">
                    <label htmlFor="reg-officerId" className="field-label">Government officer employee ID <span className="field-req">*</span></label>
                    <input
                      id="reg-officerId"
                      type="text"
                      className={`control ${fieldErrors.officerId ? "invalid" : ""}`}
                      placeholder="e.g. REV-REG-2026-04"
                      value={formData.officerId}
                      onChange={(e) => setField("officerId", e.target.value)}
                    />
                    {fieldErrors.officerId && <span className="field-err">{fieldErrors.officerId}</span>}
                  </div>
                  <div className="field">
                    <label htmlFor="reg-dept" className="field-label">Department code (optional)</label>
                    <input
                      id="reg-dept"
                      type="text"
                      className="control"
                      value={formData.departmentCode}
                      onChange={(e) => setField("departmentCode", e.target.value)}
                    />
                  </div>
                  <p className="field-hint">
                    On-chain verification actions still require your connected MetaMask wallet to hold REGISTRAR_ROLE on LandAccessControl.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div className="field">
                <label htmlFor="reg-fullName" className="field-label">Full legal name <span className="field-req">*</span></label>
                <input id="reg-fullName" type="text" className={`control ${fieldErrors.fullName ? "invalid" : ""}`} value={formData.fullName} onChange={(e) => setField("fullName", e.target.value)} />
                {fieldErrors.fullName && <span className="field-err">{fieldErrors.fullName}</span>}
              </div>
              <div className="field">
                <label htmlFor="reg-father" className="field-label">Father&apos;s or spouse&apos;s name</label>
                <input id="reg-father" type="text" className="control" value={formData.fatherOrSpouseName} onChange={(e) => setField("fatherOrSpouseName", e.target.value)} />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-dob" className="field-label">Date of birth</label>
                  <input id="reg-dob" type="date" className="control" value={formData.dob} onChange={(e) => setField("dob", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="reg-gender" className="field-label">Gender</label>
                  <select id="reg-gender" className="select" value={formData.gender} onChange={(e) => setField("gender", e.target.value)}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-email" className="field-label">Email address <span className="field-req">*</span></label>
                  <input id="reg-email" type="email" className={`control ${fieldErrors.email ? "invalid" : ""}`} value={formData.email} onChange={(e) => setField("email", e.target.value)} />
                  {fieldErrors.email && <span className="field-err">{fieldErrors.email}</span>}
                </div>
                <div className="field">
                  <label htmlFor="reg-phone" className="field-label">Mobile phone number <span className="field-req">*</span></label>
                  <input id="reg-phone" type="tel" className={`control ${fieldErrors.phone ? "invalid" : ""}`} value={formData.phone} onChange={(e) => setField("phone", e.target.value)} />
                  {fieldErrors.phone && <span className="field-err">{fieldErrors.phone}</span>}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-aadhaarNumber" className="field-label">Aadhaar / national ID (12 digits) <span className="field-req">*</span></label>
                  <input
                    id="reg-aadhaarNumber"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    className={`control tabular ${fieldErrors.aadhaarNumber ? "invalid" : ""}`}
                    value={formData.aadhaarNumber}
                    onChange={(e) => setField("aadhaarNumber", e.target.value.replace(/\D/g, ""))}
                  />
                  {fieldErrors.aadhaarNumber && <span className="field-err">{fieldErrors.aadhaarNumber}</span>}
                </div>
                <div className="field">
                  <label htmlFor="reg-pan" className="field-label">PAN / tax ID (optional)</label>
                  <input
                    id="reg-pan"
                    type="text"
                    maxLength={10}
                    className="control"
                    value={formData.panNumber}
                    onChange={(e) => setField("panNumber", e.target.value.toUpperCase())}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">Identity proof upload (PDF, JPG, or PNG, max 15 MB)</label>
                <label htmlFor="reg-kyc-file" className={`dropzone ${formData.kycDocCID ? "done" : ""}`}>
                  <input id="reg-kyc-file" type="file" accept=".pdf,image/*" onChange={handleKycUpload} className="sr-only" />
                  {uploading ? (
                    <>
                      <Loader2 size={22} className="spin" color="#0b5d4b" />
                      <strong style={{ fontSize: "0.9rem" }}>Uploading to IPFS ({uploadPct}%)</strong>
                    </>
                  ) : formData.kycDocCID ? (
                    <>
                      <Check size={22} color="#0b5d4b" />
                      <strong style={{ color: "var(--ok-fg)" }}>Document uploaded</strong>
                      <span className="hash" style={{ fontSize: "0.75rem" }}>{formData.kycDocCID}</span>
                      <span className="field-hint">Select again to replace</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud size={22} color="#5b6572" />
                      <strong style={{ fontSize: "0.9rem" }}>Choose identity document</strong>
                      <span className="field-hint">Stored via Pinata IPFS with local fallback emulator</span>
                    </>
                  )}
                </label>

                {kycFile && formData.kycDocCID && (
                  <div style={{ marginTop: "0.65rem", display: "flex", alignItems: "center", gap: "0.85rem", padding: "0.7rem", border: "1px solid var(--rule)", borderRadius: "var(--r-sm)", flexWrap: "wrap" }}>
                    {kycFile.previewUrl ? (
                      <img src={kycFile.previewUrl} alt="Identity document preview" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 4, border: "1px solid var(--rule)" }} />
                    ) : (
                      <FileText size={24} color="#0b5d4b" />
                    )}
                    <div style={{ flex: 1, minWidth: 140 }}>
                      <div style={{ fontWeight: 500, fontSize: "0.86rem" }}>{kycFile.name}</div>
                      <div className="field-hint">{(kycFile.size / 1024).toFixed(1)} KB</div>
                    </div>
                    <a href={getIPFSGatewayUrl(formData.kycDocCID)} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                      Open <ExternalLink size={12} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4 */}
          {step === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-state" className="field-label">State or province <span className="field-req">*</span></label>
                  <input id="reg-state" type="text" className={`control ${fieldErrors.state ? "invalid" : ""}`} value={formData.state} onChange={(e) => setField("state", e.target.value)} />
                  {fieldErrors.state && <span className="field-err">{fieldErrors.state}</span>}
                </div>
                <div className="field">
                  <label htmlFor="reg-district" className="field-label">District <span className="field-req">*</span></label>
                  <input id="reg-district" type="text" className={`control ${fieldErrors.district ? "invalid" : ""}`} value={formData.district} onChange={(e) => setField("district", e.target.value)} />
                  {fieldErrors.district && <span className="field-err">{fieldErrors.district}</span>}
                </div>
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-tehsil" className="field-label">Tehsil / Taluka</label>
                  <input id="reg-tehsil" type="text" className="control" value={formData.tehsil} onChange={(e) => setField("tehsil", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="reg-pinCode" className="field-label">Postal PIN code <span className="field-req">*</span></label>
                  <input id="reg-pinCode" type="text" inputMode="numeric" className={`control tabular ${fieldErrors.pinCode ? "invalid" : ""}`} value={formData.pinCode} onChange={(e) => setField("pinCode", e.target.value)} />
                  {fieldErrors.pinCode && <span className="field-err">{fieldErrors.pinCode}</span>}
                </div>
              </div>
              <div className="field">
                <label htmlFor="reg-city" className="field-label">City, village, or street details</label>
                <input id="reg-city" type="text" className="control" value={formData.cityVillage} onChange={(e) => setField("cityVillage", e.target.value)} />
              </div>
            </div>
          )}

          {/* Step 5 */}
          {step === 5 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ padding: "1.75rem 1.25rem", border: `1px solid ${formData.walletAddress ? "var(--ok-border)" : "var(--rule)"}`, background: formData.walletAddress ? "var(--ok-bg)" : "var(--surface-subtle)", borderRadius: "var(--r-md)" }}>
                {formData.walletAddress ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                    <span className="status-tag ok" style={{ width: "fit-content" }}><span className="dot ok" /> Wallet connected</span>
                    <div className="hash" style={{ fontSize: "0.86rem", wordBreak: "break-all" }}>{formData.walletAddress}</div>
                    {walletInfo && (
                      <div className="field-hint tabular">
                        Chain {walletInfo.chainId}, balance {walletInfo.balanceEth} ETH
                      </div>
                    )}
                    <div style={{ marginTop: "0.4rem" }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleConnect} disabled={connecting}>
                        {connecting ? "Switching..." : "Switch wallet"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", alignItems: "flex-start" }}>
                    <p style={{ fontSize: "0.9rem", color: "var(--ink-secondary)" }}>
                      Connect the Ethereum wallet that will hold title tokens and sign land registry transactions.
                    </p>
                    <button type="button" id="reg-walletAddress" className="btn btn-primary" onClick={handleConnect} disabled={connecting}>
                      {connecting ? <Loader2 size={15} className="spin" /> : <Wallet size={15} />}
                      <span>{connecting ? "Waiting for MetaMask..." : "Connect MetaMask"}</span>
                    </button>
                  </div>
                )}
              </div>
              {fieldErrors.walletAddress && <span className="field-err">{fieldErrors.walletAddress}</span>}
            </div>
          )}

          {/* Step 6 */}
          {step === 6 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
              <dl className="dl-rows" style={{ borderTop: "1px solid var(--rule)", borderBottom: "1px solid var(--rule)" }}>
                <div className="dl-row"><dt>Role</dt><dd style={{ textTransform: "capitalize" }}>{formData.role}</dd></div>
                <div className="dl-row"><dt>Full name</dt><dd>{formData.fullName}</dd></div>
                <div className="dl-row"><dt>Contact</dt><dd>{formData.email}, {formData.phone}</dd></div>
                <div className="dl-row"><dt>Identity ID</dt><dd className="hash">{maskSensitiveId(formData.aadhaarNumber)}</dd></div>
                <div className="dl-row"><dt>Address</dt><dd>{[formData.district, formData.state, formData.pinCode].filter(Boolean).join(", ")}</dd></div>
                <div className="dl-row"><dt>Wallet</dt><dd className="hash">{formData.walletAddress}</dd></div>
              </dl>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="reg-password" className="field-label">Password <span className="field-req">*</span></label>
                  <div className="control-wrap">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      className={`control ${fieldErrors.password ? "invalid" : ""}`}
                      style={{ paddingRight: "2.5rem" }}
                      value={formData.password}
                      onChange={(e) => setField("password", e.target.value)}
                    />
                    <button type="button" className="c-right" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? "Hide password" : "Show password"}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.password && <span className="field-err">{fieldErrors.password}</span>}
                </div>
                <div className="field">
                  <label htmlFor="reg-confirmPassword" className="field-label">Confirm password <span className="field-req">*</span></label>
                  <input
                    id="reg-confirmPassword"
                    type={showPassword ? "text" : "password"}
                    className={`control ${fieldErrors.confirmPassword ? "invalid" : ""}`}
                    value={formData.confirmPassword}
                    onChange={(e) => setField("confirmPassword", e.target.value)}
                  />
                  {fieldErrors.confirmPassword && <span className="field-err">{fieldErrors.confirmPassword}</span>}
                </div>
              </div>

              <label style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem", fontSize: "0.85rem", color: "var(--ink-secondary)", cursor: "pointer" }}>
                <input
                  id="reg-acceptedTerms"
                  type="checkbox"
                  checked={formData.acceptedTerms}
                  onChange={(e) => setField("acceptedTerms", e.target.checked)}
                  style={{ accentColor: "var(--spruce)", marginTop: 3 }}
                />
                <span>I confirm the personal, identity, and wallet records entered above are accurate and belong to me.</span>
              </label>
              {fieldErrors.acceptedTerms && <span className="field-err">{fieldErrors.acceptedTerms}</span>}
            </div>
          )}

          {/* Action Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginTop: "1.75rem", paddingTop: "1.25rem", borderTop: "1px solid var(--rule-subtle)" }}>
            {step > 1 ? (
              <button type="button" className="btn btn-secondary" onClick={back} disabled={submitting}>Back</button>
            ) : (
              <span />
            )}
            {step < 6 ? (
              <button type="button" className="btn btn-primary" onClick={next} disabled={uploading}>
                Continue
              </button>
            ) : (
              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                {submitting && <Loader2 size={15} className="spin" />}
                <span>{submitting ? "Creating account..." : "Create account"}</span>
              </button>
            )}
          </div>

          <div style={{ marginTop: "1.5rem", fontSize: "0.85rem", color: "var(--ink-muted)" }}>
            Already registered?{" "}
            <button type="button" onClick={() => onNavigate("login")} style={{ background: "none", border: "none", color: "var(--spruce)", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 2 }}>
              Sign in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { 
  User, 
  Shield, 
  Building2, 
  UploadCloud, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  Wallet,
  Lock,
  Mail,
  Phone,
  FileText
} from "lucide-react";
import { connectWallet, shortenAddress } from "../utils/web3";

export default function RegisterPage({ onRegisterSuccess, onNavigate }) {
  const [currentStep, setCurrentStep] = useState(1);

  // Form Data
  const [formData, setFormData] = useState({
    // Step 1: Role
    role: "citizen", // "citizen", "registrar", "surveyor"
    officerId: "",
    departmentCode: "",
    // Step 2: Personal
    fullName: "",
    fatherOrSpouseName: "",
    dob: "",
    gender: "male",
    email: "",
    phone: "",
    // Step 3: KYC
    aadhaarNumber: "",
    panNumber: "",
    kycDocCID: "",
    // Step 4: Address
    state: "",
    district: "",
    tehsil: "",
    cityVillage: "",
    pinCode: "",
    // Step 5: Wallet
    walletAddress: "",
    // Step 6: Security
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });

  const [walletConnected, setWalletConnected] = useState(false);
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const steps = [
    { num: 1, label: "ACCOUNT TYPE" },
    { num: 2, label: "PERSONAL DETAILS" },
    { num: 3, label: "IDENTITY & KYC" },
    { num: 4, label: "RESIDENTIAL ADDRESS" },
    { num: 5, label: "WALLET BINDING" },
    { num: 6, label: "FINALIZE" },
  ];

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Upload KYC Doc
  const handleKycUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingKyc(true);
    setError("");

    try {
      const data = new FormData();
      data.append("document", file);

      const res = await fetch("/api/ipfs/upload-file", {
        method: "POST",
        body: data,
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || "Failed to upload document");
      }
      updateField("kycDocCID", result.cid);
    } catch (err) {
      setError("KYC Document upload failed: " + err.message);
    } finally {
      setUploadingKyc(false);
    }
  };

  // Connect Wallet
  const handleConnectWallet = async () => {
    try {
      const w = await connectWallet();
      updateField("walletAddress", w.address);
      setWalletConnected(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // Step Validation
  const validateCurrentStep = () => {
    setError("");
    if (currentStep === 1) {
      if (!formData.role) {
        setError("Please select an account type.");
        return false;
      }
      if (formData.role === "registrar" && !formData.officerId) {
        setError("Government Officer ID is required for official registrar accounts.");
        return false;
      }
    } else if (currentStep === 2) {
      if (!formData.fullName || !formData.email || !formData.phone) {
        setError("Full Name, Email, and Phone number are required.");
        return false;
      }
    } else if (currentStep === 3) {
      if (!formData.aadhaarNumber) {
        setError("Aadhaar / National ID number is required for verification.");
        return false;
      }
    } else if (currentStep === 4) {
      if (!formData.state || !formData.district || !formData.pinCode) {
        setError("State, District, and PIN Code are required.");
        return false;
      }
    } else if (currentStep === 5) {
      if (!formData.walletAddress) {
        setError("Please connect your MetaMask wallet to bind with your account.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setCurrentStep((prev) => Math.min(prev + 1, 6));
    }
  };

  const handleBack = () => {
    setError("");
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Submit Final Registration
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.password || formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!formData.acceptedTerms) {
      setError("You must declare that all records are legally authentic.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      // Build properly nested payload (address must be an object for the backend User model)
      const payload = {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        role: formData.role,
        fatherOrSpouseName: formData.fatherOrSpouseName,
        dob: formData.dob,
        gender: formData.gender,
        aadhaarNumber: formData.aadhaarNumber,
        panNumber: formData.panNumber,
        address: {
          state: formData.state,
          district: formData.district,
          tehsil: formData.tehsil,
          cityVillage: formData.cityVillage,
          pinCode: formData.pinCode,
        },
        walletAddress: formData.walletAddress,
        password: formData.password,
        officerId: formData.officerId,
        departmentCode: formData.departmentCode,
        kycDocCID: formData.kycDocCID,
      };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Registration failed");
      }

      alert("🎉 Account created successfully! Logging you in...");
      onRegisterSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: "680px", margin: "2.5rem auto", padding: "0 1.5rem" }}>
      {/* Title & Subtitle (matching PDF page 5) */}
      <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.2rem", fontWeight: 800, color: "#0f172a", marginBottom: "0.4rem" }}>
          Create Your Account
        </h1>
        <p style={{ color: "#64748b", fontSize: "0.95rem" }}>
          Register your identity on the LandBlock blockchain
        </p>
      </div>

      {/* 6-Step Stepper (matching PDF page 5) */}
      <div className="stepper-container">
        {steps.map((s) => (
          <div 
            key={s.num} 
            className="stepper-step"
            onClick={() => {
              if (s.num < currentStep) setCurrentStep(s.num);
            }}
          >
            <div className={`step-circle ${currentStep === s.num ? "active" : currentStep > s.num ? "completed" : ""}`}>
              {s.num}
            </div>
            <span className={`step-label ${currentStep === s.num ? "active" : ""}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Card Form */}
      <div className="light-card" style={{ padding: "2.5rem 2rem", borderRadius: "16px" }}>
        {error && (
          <div style={{
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            borderRadius: "8px",
            padding: "0.75rem 1rem",
            fontSize: "0.85rem",
            marginBottom: "1.5rem"
          }}>
            {error}
          </div>
        )}

        {/* STEP 1: Account Type */}
        {currentStep === 1 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Account Type
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Select your role to get started.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {/* Option 1: Citizen */}
              <label style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "1.25rem 1.5rem",
                borderRadius: "12px",
                border: formData.role === "citizen" ? "2px solid #0f172a" : "1px solid #e2e8f0",
                backgroundColor: formData.role === "citizen" ? "#f8fafc" : "#ffffff",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <div style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "10px",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#0f172a"
                  }}>
                    <User size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "1rem" }}>
                      Citizen
                    </div>
                    <div style={{ color: "#64748b", fontSize: "0.85rem" }}>
                      Land Buyer / Land Seller
                    </div>
                  </div>
                </div>
                <input
                  type="radio"
                  name="role"
                  value="citizen"
                  checked={formData.role === "citizen"}
                  onChange={() => updateField("role", "citizen")}
                  style={{ accentColor: "#0f172a", width: "18px", height: "18px" }}
                />
              </label>

              {/* Option 2: Government Registrar */}
              <label style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "1.25rem 1.5rem",
                borderRadius: "12px",
                border: formData.role === "registrar" ? "2px solid #0f172a" : "1px solid #e2e8f0",
                backgroundColor: formData.role === "registrar" ? "#f8fafc" : "#ffffff",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <div style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "10px",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#0f172a"
                  }}>
                    <Shield size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "1rem" }}>
                      Government Registrar
                    </div>
                    <div style={{ color: "#64748b", fontSize: "0.85rem" }}>
                      Revenue Officer / Registrar
                    </div>
                  </div>
                </div>
                <input
                  type="radio"
                  name="role"
                  value="registrar"
                  checked={formData.role === "registrar"}
                  onChange={() => updateField("role", "registrar")}
                  style={{ accentColor: "#0f172a", width: "18px", height: "18px" }}
                />
              </label>

              {/* Option 3: Land Surveyor */}
              <label style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "1.25rem 1.5rem",
                borderRadius: "12px",
                border: formData.role === "surveyor" ? "2px solid #0f172a" : "1px solid #e2e8f0",
                backgroundColor: formData.role === "surveyor" ? "#f8fafc" : "#ffffff",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                  <div style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "10px",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#0f172a"
                  }}>
                    <Building2 size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "1rem" }}>
                      Land Surveyor
                    </div>
                    <div style={{ color: "#64748b", fontSize: "0.85rem" }}>
                      Field Inspector / Verification
                    </div>
                  </div>
                </div>
                <input
                  type="radio"
                  name="role"
                  value="surveyor"
                  checked={formData.role === "surveyor"}
                  onChange={() => updateField("role", "surveyor")}
                  style={{ accentColor: "#0f172a", width: "18px", height: "18px" }}
                />
              </label>

              {/* Conditional Govt ID */}
              {formData.role === "registrar" && (
                <div style={{ marginTop: "0.75rem", padding: "1rem", backgroundColor: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                    Government Officer Employee ID *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TNCA-REG-2024-09"
                    value={formData.officerId}
                    onChange={(e) => updateField("officerId", e.target.value)}
                    className="input-field"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: Personal Details */}
        {currentStep === 2 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Personal Details
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Enter your legal personal records as per Government ID.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={formData.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Father's / Spouse's Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Robert Doe"
                  value={formData.fatherOrSpouseName}
                  onChange={(e) => updateField("fatherOrSpouseName", e.target.value)}
                  className="input-field"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => updateField("dob", e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    Gender
                  </label>
                  <select
                    value={formData.gender}
                    onChange={(e) => updateField("gender", e.target.value)}
                    className="input-field"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Email Address *
                </label>
                <input
                  type="email"
                  placeholder="john.doe@example.com"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Mobile Phone Number *
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Identity & KYC */}
        {currentStep === 3 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Identity & KYC Verification
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Secure identity binding for fraud prevention and legal ownership.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Aadhaar / National ID Number (12 Digits) *
                </label>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="XXXX XXXX XXXX"
                  value={formData.aadhaarNumber}
                  onChange={(e) => updateField("aadhaarNumber", e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  PAN / Tax Identification Number
                </label>
                <input
                  type="text"
                  placeholder="ABCDE1234F"
                  value={formData.panNumber}
                  onChange={(e) => updateField("panNumber", e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.4rem" }}>
                  Upload Identity Proof (Aadhaar / Passport / Voter ID)
                </label>
                <div style={{
                  border: "2px dashed #cbd5e1",
                  borderRadius: "12px",
                  padding: "1.75rem 1rem",
                  textAlign: "center",
                  backgroundColor: "#f8fafc",
                  cursor: "pointer"
                }}>
                  <input
                    type="file"
                    id="kycUpload"
                    accept=".pdf,image/*"
                    onChange={handleKycUpload}
                    style={{ display: "none" }}
                  />
                  <label htmlFor="kycUpload" style={{ cursor: "pointer", display: "block" }}>
                    <UploadCloud size={32} color="#64748b" style={{ margin: "0 auto 0.5rem" }} />
                    <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#0f172a" }}>
                      {uploadingKyc ? "Uploading to IPFS..." : formData.kycDocCID ? "Document Uploaded ✓" : "Click to upload identity document"}
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "0.25rem" }}>
                      {formData.kycDocCID ? `IPFS CID: ${formData.kycDocCID.substring(0, 16)}...` : "PDF, JPG, or PNG up to 15MB"}
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Residential Address */}
        {currentStep === 4 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Permanent Residential Address
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Jurisdictional registration details.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    State / Province *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Haryana"
                    value={formData.state}
                    onChange={(e) => updateField("state", e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    District *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Gurugram"
                    value={formData.district}
                    onChange={(e) => updateField("district", e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    Tehsil / Taluka
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Wazirabad"
                    value={formData.tehsil}
                    onChange={(e) => updateField("tehsil", e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                    Postal PIN Code *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 122001"
                    value={formData.pinCode}
                    onChange={(e) => updateField("pinCode", e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Street / Village / House Details
                </label>
                <input
                  type="text"
                  placeholder="Plot No., Colony, Landmark"
                  value={formData.cityVillage}
                  onChange={(e) => updateField("cityVillage", e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: Wallet Binding */}
        {currentStep === 5 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Web3 Wallet Binding
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Connect your Ethereum wallet to receive Title NFTs and execute property transactions.
            </p>

            <div style={{ textAlign: "center", padding: "2rem 1rem", backgroundColor: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>🦊</div>

              {formData.walletAddress ? (
                <div>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", color: "#059669", fontWeight: 700, marginBottom: "0.5rem" }}>
                    <CheckCircle2 size={18} />
                    <span>Wallet Connected & Bound</span>
                  </div>
                  <div style={{ fontFamily: "monospace", fontSize: "0.95rem", color: "#0f172a", fontWeight: 600 }}>
                    {formData.walletAddress}
                  </div>
                  <button
                    onClick={handleConnectWallet}
                    style={{ marginTop: "1rem", background: "none", border: "none", color: "#64748b", fontSize: "0.82rem", cursor: "pointer", textDecoration: "underline" }}
                  >
                    Change Wallet
                  </button>
                </div>
              ) : (
                <div>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.5rem" }}>
                    No Wallet Connected Yet
                  </h3>
                  <p style={{ color: "#64748b", fontSize: "0.88rem", maxWidth: "380px", margin: "0 auto 1.5rem" }}>
                    Click below to open MetaMask and bind your address to your verified identity.
                  </p>
                  <button
                    onClick={handleConnectWallet}
                    className="btn-dark"
                    style={{ padding: "0.75rem 1.75rem", borderRadius: "8px" }}
                  >
                    Connect MetaMask Wallet
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 6: Finalize */}
        {currentStep === 6 && (
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.25rem" }}>
              Finalize Your Account
            </h2>
            <p style={{ color: "#64748b", fontSize: "0.85rem", marginBottom: "1.75rem" }}>
              Set your password and confirm your legal declaration.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Account Password *
                </label>
                <input
                  type="password"
                  placeholder="At least 6 characters"
                  value={formData.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#334155", marginBottom: "0.35rem" }}>
                  Confirm Password *
                </label>
                <input
                  type="password"
                  placeholder="Re-type password"
                  value={formData.confirmPassword}
                  onChange={(e) => updateField("confirmPassword", e.target.value)}
                  className="input-field"
                />
              </div>

              {/* Consent Checkbox */}
              <div style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "0.6rem",
                marginTop: "0.5rem",
                padding: "1rem",
                backgroundColor: "#f8fafc",
                borderRadius: "8px",
                border: "1px solid #e2e8f0"
              }}>
                <input
                  type="checkbox"
                  id="acceptedTerms"
                  checked={formData.acceptedTerms}
                  onChange={(e) => updateField("acceptedTerms", e.target.checked)}
                  style={{ accentColor: "#0f172a", marginTop: "0.2rem", cursor: "pointer" }}
                />
                <label htmlFor="acceptedTerms" style={{ fontSize: "0.82rem", color: "#475569", lineHeight: 1.5, cursor: "pointer" }}>
                  I solemnly declare that all personal and identity credentials provided are legally authentic. I understand that fraudulent submissions are punishable under the National Land Governance & IT Act.
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons (Back & Next Step) */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "2.5rem",
          paddingTop: "1.5rem",
          borderTop: "1px solid #e2e8f0"
        }}>
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              className="btn-outline"
              style={{ padding: "0.65rem 1.4rem", borderRadius: "8px" }}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
          ) : (
            <div></div>
          )}

          {currentStep < 6 ? (
            <button
              type="button"
              onClick={handleNext}
              className="btn-dark"
              style={{ padding: "0.65rem 1.6rem", borderRadius: "8px" }}
            >
              <span>Next Step</span>
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="btn-dark"
              style={{ padding: "0.75rem 2rem", borderRadius: "8px" }}
            >
              {submitting ? "Registering on Blockchain..." : "Create Account & Register"}
            </button>
          )}
        </div>
      </div>

      {/* Bottom Link (matching PDF page 5) */}
      <div style={{ textAlign: "center", marginTop: "2rem", fontSize: "0.88rem", color: "#64748b" }}>
        Already have an account?{" "}
        <button
          onClick={() => onNavigate("login")}
          style={{
            background: "none",
            border: "none",
            fontWeight: 700,
            color: "#0f172a",
            cursor: "pointer",
            textDecoration: "underline"
          }}
        >
          Log In here.
        </button>
      </div>
    </div>
  );
}

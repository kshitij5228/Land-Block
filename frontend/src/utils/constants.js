export const ROLES = {
  GUEST: "guest",
  CITIZEN: "citizen",
  REGISTRAR: "registrar",
  SURVEYOR: "surveyor",
};

export const PARCEL_STATUS = {
  0: { key: "PENDING_VERIFICATION", label: "Pending Verification", badge: "badge-pending" },
  1: { key: "VERIFIED", label: "Verified", badge: "badge-verified" },
  2: { key: "REJECTED", label: "Rejected", badge: "badge-rejected" },
  3: { key: "LISTED_FOR_SALE", label: "Listed for Sale", badge: "badge-listed" },
  4: { key: "DISPUTED", label: "Disputed", badge: "badge-disputed" },
};

export const DISPUTE_STATUS = {
  PENDING: { code: 0, label: "Pending", badge: "badge-pending" },
  UNDER_INVESTIGATION: { code: 1, label: "Under Investigation", badge: "badge-listed" },
  RESOLVED_DISMISSED: { code: 2, label: "Resolved — Dismissed", badge: "badge-neutral" },
  RESOLVED_UPHELD: { code: 3, label: "Resolved — Upheld", badge: "badge-verified" },
};

export const PROPERTY_TYPES = [
  "Residential Plot",
  "Commercial Property",
  "Agricultural Land",
  "Industrial Plot",
  "Mixed-Use Land",
];

// Primary navigation definitions per role
export const GUEST_NAV = [
  { id: "home", label: "Home" },
  { id: "marketplace", label: "Marketplace" },
];

export const CITIZEN_NAV = [
  { id: "home", label: "Home" },
  { id: "marketplace", label: "Marketplace" },
  { id: "citizen-dashboard", label: "Dashboard" },
  { id: "my-properties", label: "My Properties" },
  { id: "register-land", label: "Register Land" },
  { id: "titles", label: "My Titles" },
  { id: "disputes", label: "Disputes" },
  { id: "profile", label: "Profile" },
];

export const REGISTRAR_NAV = [
  { id: "registrar-dashboard", label: "Dashboard" },
  { id: "registrar-applications", label: "Applications" },
  { id: "registrar-verification", label: "Land Verification" },
  { id: "disputes", label: "Dispute Management" },
  { id: "registrar-records", label: "Property Records" },
  { id: "registrar-reports", label: "Reports" },
  { id: "profile", label: "Profile" },
];

export const SURVEYOR_NAV = [
  { id: "surveyor-dashboard", label: "Dashboard" },
  { id: "surveyor-inspections", label: "Assigned Inspections" },
  { id: "surveyor-details", label: "Inspection Details" },
  { id: "surveyor-reports", label: "Inspection Reports" },
  { id: "profile", label: "Profile" },
];

// Strict route access matrix
export const ROUTE_ACCESS = {
  home: { auth: false },
  marketplace: { auth: false },
  login: { auth: false },
  register: { auth: false },

  "citizen-dashboard": { auth: true, roles: [ROLES.CITIZEN] },
  "my-properties": { auth: true, roles: [ROLES.CITIZEN] },
  "register-land": { auth: true, roles: [ROLES.CITIZEN] },
  titles: { auth: true, roles: [ROLES.CITIZEN] },

  "registrar-dashboard": { auth: true, roles: [ROLES.REGISTRAR] },
  "registrar-applications": { auth: true, roles: [ROLES.REGISTRAR] },
  "registrar-verification": { auth: true, roles: [ROLES.REGISTRAR] },
  "registrar-records": { auth: true, roles: [ROLES.REGISTRAR] },
  "registrar-reports": { auth: true, roles: [ROLES.REGISTRAR] },

  "surveyor-dashboard": { auth: true, roles: [ROLES.SURVEYOR] },
  "surveyor-inspections": { auth: true, roles: [ROLES.SURVEYOR] },
  "surveyor-details": { auth: true, roles: [ROLES.SURVEYOR] },
  "surveyor-reports": { auth: true, roles: [ROLES.SURVEYOR] },

  disputes: { auth: true, roles: [ROLES.CITIZEN, ROLES.REGISTRAR] },
  profile: { auth: true, roles: [ROLES.CITIZEN, ROLES.REGISTRAR, ROLES.SURVEYOR] },
};

// Backwards-compatible aliases
export const ROUTE_ALIASES = {
  seller: "register-land",
  registrar: "registrar-dashboard",
  dashboard: "citizen-dashboard",
};

export function resolveEffectiveRole(currentUser, wallet) {
  if (currentUser?.role === ROLES.REGISTRAR || wallet?.isRegistrar) return ROLES.REGISTRAR;
  if (currentUser?.role === ROLES.SURVEYOR || wallet?.isInspector) return ROLES.SURVEYOR;
  if (currentUser || wallet) return ROLES.CITIZEN;
  return ROLES.GUEST;
}

export function getDefaultRouteForRole(role) {
  if (role === ROLES.REGISTRAR) return "registrar-dashboard";
  if (role === ROLES.SURVEYOR) return "surveyor-dashboard";
  if (role === ROLES.CITIZEN) return "citizen-dashboard";
  return "home";
}

export function getNavForRole(role) {
  if (role === ROLES.REGISTRAR) return REGISTRAR_NAV;
  if (role === ROLES.SURVEYOR) return SURVEYOR_NAV;
  if (role === ROLES.CITIZEN) return CITIZEN_NAV;
  return GUEST_NAV;
}

export function parseRouteFromHash() {
  try {
    const raw = window.location.hash.replace(/^#\/?/, "").trim();
    if (!raw) return "home";
    const normalized = ROUTE_ALIASES[raw] || raw;
    return ROUTE_ACCESS[normalized] ? normalized : "home";
  } catch {
    return "home";
  }
}

export function formatApplicationId(parcelId) {
  return `APP-${5500 + Number(parcelId || 0)}`;
}

export function formatCertificateId(parcelId) {
  return `LB-NFT-${99200 + Number(parcelId || 0)}`;
}

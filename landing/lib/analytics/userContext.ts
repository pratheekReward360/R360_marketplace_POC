import type { ProfileSummary } from "@/apis/lms/entities";
import { sha256Hex } from "@/lib/analytics/hash";

export type AnalyticsUserContext = {
  is_logged_in: boolean;
  pci_sha256?: string;
  personal_info?: {
    el_sha256?: string;
    pe_sha256?: string;
    fne_sha256?: string;
    lne_sha256?: string;
    lld?: number;
  };
  visibility?: {
    csp?: boolean;
    csm?: boolean;
  };
  pio?: ProfileSummary["pointsInfo"];
  mio?: ProfileSummary["milesInfo"];
};

let userContext: AnalyticsUserContext = { is_logged_in: false };

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "");
}

function normalizeName(name: string) {
  return name.trim().toLowerCase();
}

function normalizeId(id: string) {
  return id.trim();
}

export function setAnalyticsUserContextFromProfile(profile: ProfileSummary) {
  userContext = {
    is_logged_in: true,
    pci_sha256: profile.programCustomerId
      ? sha256Hex(normalizeId(profile.programCustomerId))
      : undefined,
    personal_info: {
      el_sha256: profile.personalInfo.email
        ? sha256Hex(normalizeEmail(profile.personalInfo.email))
        : undefined,
      pe_sha256: profile.personalInfo.phoneNumber
        ? sha256Hex(normalizePhone(profile.personalInfo.phoneNumber))
        : undefined,
      fne_sha256: profile.personalInfo.firstName
        ? sha256Hex(normalizeName(profile.personalInfo.firstName))
        : undefined,
      lne_sha256: profile.personalInfo.lastName
        ? sha256Hex(normalizeName(profile.personalInfo.lastName))
        : undefined,
      lld: profile.personalInfo.lastLoginDate,
    },
    visibility: {
      csp: profile.ifCustomerCanSeePoints,
      csm: profile.ifCustomerCanSeeMiles,
    },
    pio: profile.pointsInfo,
    mio: profile.milesInfo,
  };
}

export function clearAnalyticsUserContext() {
  userContext = { is_logged_in: false };
}

export function getAnalyticsUserContext(): AnalyticsUserContext {
  return userContext;
}

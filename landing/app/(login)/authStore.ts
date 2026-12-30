import { create } from "zustand";

export const MOBILE_APP_KEY = "isInMobileApp";
export const IB_SSO_KEY = "isIbSsoLogin";
export const MB_CHANNEL_SESSION_KEY = "mbChannelSession";

interface AuthStore {
  isLoggedIn: boolean;
  login: () => void;
  logout: () => void;

  openLoginPrompt: boolean;
  setOpenLoginPrompt: (open: boolean) => void;

  isInMobileApp: boolean;
  setIsInMobileApp: (inApp: boolean) => void;

  isIbSsoLogin: boolean;
  setIsIbSsoLogin: (isIbSsoLogin: boolean) => void;

  isLoggingIn: boolean;
  setIsLoggingIn: (isLoggingIn: boolean) => void;
}

const getPersistedValue = (key: string): string | undefined => {
  if (typeof window === "undefined") return undefined;
  try {
    return localStorage.getItem(key) || undefined;
  } catch {
    return undefined;
  }
};

const setPersistedFlag = (key: string, value: boolean) => {
  if (typeof window === "undefined") return;
  try {
    if (value) localStorage.setItem(key, "true");
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

function readMobileAppContext(): boolean {
  return (
    getPersistedValue(MOBILE_APP_KEY) === "true" ||
    getPersistedValue(MB_CHANNEL_SESSION_KEY) === "true"
  );
}

export const useAuthStore = create<AuthStore>((set) => ({
  isLoggedIn: false,
  isLoggingIn: true, // true until guest confirmed or logged-in profile summary is ready
  openLoginPrompt: false,
  isInMobileApp: readMobileAppContext(),
  isIbSsoLogin: getPersistedValue(IB_SSO_KEY) === "true",

  login: () => set({ isLoggedIn: true, isLoggingIn: false }),

  logout: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(MOBILE_APP_KEY);
      localStorage.removeItem(IB_SSO_KEY);
      localStorage.removeItem(MB_CHANNEL_SESSION_KEY);
      localStorage.removeItem("preferNativeAppChrome"); // legacy flag from earlier TE chrome experiments
    }
    set({
      isLoggedIn: false,
      isInMobileApp: false,
      isIbSsoLogin: false,
      isLoggingIn: false,
    });
  },

  setOpenLoginPrompt: (open: boolean) => set({ openLoginPrompt: open }),

  setIsInMobileApp: (inApp: boolean) => {
    setPersistedFlag(MOBILE_APP_KEY, inApp);
    setPersistedFlag(MB_CHANNEL_SESSION_KEY, inApp);
    set({ isInMobileApp: inApp });
  },

  setIsIbSsoLogin: (isIbSsoLogin: boolean) => {
    setPersistedFlag(IB_SSO_KEY, isIbSsoLogin);
    set({ isIbSsoLogin: isIbSsoLogin });
  },

  setIsLoggingIn: (isLoggingIn: boolean) => set({ isLoggingIn }),
}));

export function restoreMobileAppContextIfNeeded(): boolean {
  const inMobileApp = getPersistedValue(MB_CHANNEL_SESSION_KEY) === "true";
  if (inMobileApp) {
    setPersistedFlag(MOBILE_APP_KEY, true);
    useAuthStore.setState({ isInMobileApp: true });
  }
  return inMobileApp;
}

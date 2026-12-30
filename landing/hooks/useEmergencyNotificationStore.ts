import { create } from "zustand";

interface EmergencyNotificationStore {
  isDismissed: boolean;
  dismiss: () => void;
  resetDismissal: () => void;
}

export const useEmergencyNotificationStore = create<EmergencyNotificationStore>((set) => ({
  isDismissed: false,
  dismiss: () => set({ isDismissed: true }),
  resetDismissal: () => set({ isDismissed: false }),
}));

import { SortBy } from "@/common/cmsEntities/productEntities";
import { create } from "zustand";

interface VoucherFiltersStore {
  redeemAt?: string;
  sortBy?: string | SortBy;
  pointsRange?: [number, number];
  selectedPointsRange?: string;

  setRedeemAt: (value?: string) => void;
  setSortBy: (value?: string | SortBy) => void;
  setPointsRange: (range?: [number, number]) => void;
  setSelectedPointsRange: (range?: string) => void;
  clearFilters: () => void;
}

export const useVoucherFilters = create<VoucherFiltersStore>((set) => ({
  // No defaults applied initially
  redeemAt: undefined,
  sortBy: undefined,
  pointsRange: undefined,
  selectedPointsRange: undefined,

  setRedeemAt: (value) => set({ redeemAt: value }),
  setSortBy: (value) => set({ sortBy: value }),
  setPointsRange: (range) => set({ pointsRange: range }),
  setSelectedPointsRange: (range) => set({ selectedPointsRange: range }),
  clearFilters: () =>
    set({
      redeemAt: undefined,
      sortBy: undefined,
      pointsRange: undefined,
      selectedPointsRange: undefined,
    }),
}));

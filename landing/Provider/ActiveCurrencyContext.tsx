"use client";
import { CurrencyType } from "@/apis/lms/entities";
import { create } from "zustand";
import { persist } from "zustand/middleware";

const CURRENCY_STORAGE_KEY = "activeCurrency";

interface ActiveCurrencyStore {
  activeCurrency: CurrencyType;
  ifCustomerCanSeePoints: boolean;
  ifCustomerCanSeeMiles: boolean;

  setActiveCurrency: (currency: CurrencyType) => void;
  setCustomerCanSee: (canSeePoints: boolean, canSeeMiles: boolean) => void;
  syncWithProfileData: (canSeePoints: boolean, canSeeMiles: boolean) => void;
}

export const useActiveCurrency = create<ActiveCurrencyStore>()(
  persist(
    (set, get) => ({
      activeCurrency: CurrencyType.Points,
      ifCustomerCanSeePoints: true,
      ifCustomerCanSeeMiles: false,

      setActiveCurrency: (currency: CurrencyType) => {
        const state = get();

        const canSeeCurrency =
          currency === CurrencyType.Points
            ? state.ifCustomerCanSeePoints
            : state.ifCustomerCanSeeMiles;

        if (!canSeeCurrency) {
          if (state.ifCustomerCanSeePoints) {
            set({ activeCurrency: CurrencyType.Points });
          } else if (state.ifCustomerCanSeeMiles) {
            set({ activeCurrency: CurrencyType.EDGEMiles });
          } else {
            set({ activeCurrency: CurrencyType.Points });
          }
          return;
        }

        set({ activeCurrency: currency });
      },

      setCustomerCanSee: (canSeePoints: boolean, canSeeMiles: boolean) => {
        const finalCanSeePoints = canSeePoints ?? true;
        const finalCanSeeMiles = canSeeMiles ?? false;

        let newCurrency: CurrencyType = CurrencyType.Points; // Default fallback

        if (finalCanSeePoints && finalCanSeeMiles) {
          const currentCurrency = get().activeCurrency;
          if (
            (currentCurrency === CurrencyType.Points && finalCanSeePoints) ||
            (currentCurrency === CurrencyType.EDGEMiles && finalCanSeeMiles)
          ) {
            newCurrency = currentCurrency;
          } else {
            newCurrency = CurrencyType.Points;
          }
        } else if (finalCanSeePoints) {
          newCurrency = CurrencyType.Points;
        } else if (finalCanSeeMiles) {
          newCurrency = CurrencyType.EDGEMiles;
        }

        set({
          ifCustomerCanSeePoints: finalCanSeePoints,
          ifCustomerCanSeeMiles: finalCanSeeMiles,
          activeCurrency: newCurrency,
        });
      },

      syncWithProfileData: (canSeePoints: boolean, canSeeMiles: boolean) => {
        const state = get();

        const finalCanSeePoints = canSeePoints ?? true;
        const finalCanSeeMiles = canSeeMiles ?? false;

        const visibilityChanged =
          state.ifCustomerCanSeePoints !== finalCanSeePoints ||
          state.ifCustomerCanSeeMiles !== finalCanSeeMiles;

        if (!visibilityChanged) {
          const currentCurrency = state.activeCurrency;
          const canSeeCurrentCurrency =
            currentCurrency === CurrencyType.Points ? finalCanSeePoints : finalCanSeeMiles;

          if (!canSeeCurrentCurrency) {
            let newCurrency: CurrencyType = CurrencyType.Points; // Default fallback
            if (finalCanSeePoints) {
              newCurrency = CurrencyType.Points;
            } else if (finalCanSeeMiles) {
              newCurrency = CurrencyType.EDGEMiles;
            }

            set({
              ifCustomerCanSeePoints: finalCanSeePoints,
              ifCustomerCanSeeMiles: finalCanSeeMiles,
              activeCurrency: newCurrency,
            });
          }
          return;
        }

        let newCurrency: CurrencyType = CurrencyType.Points; // Default fallback

        const currentCurrency = state.activeCurrency;
        const canSeeCurrentCurrency =
          currentCurrency === CurrencyType.Points ? finalCanSeePoints : finalCanSeeMiles;

        if (canSeeCurrentCurrency) {
          newCurrency = currentCurrency;
        } else {
          if (finalCanSeePoints && finalCanSeeMiles) {
            newCurrency = CurrencyType.Points;
          } else if (finalCanSeePoints) {
            newCurrency = CurrencyType.Points;
          } else if (finalCanSeeMiles) {
            newCurrency = CurrencyType.EDGEMiles;
          }
          // else: both false, fallback to Points (already set)
        }

        set({
          ifCustomerCanSeePoints: finalCanSeePoints,
          ifCustomerCanSeeMiles: finalCanSeeMiles,
          activeCurrency: newCurrency,
        });
      },
    }),
    {
      name: CURRENCY_STORAGE_KEY,
    }
  )
);

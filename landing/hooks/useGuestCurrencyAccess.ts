"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/app/(login)/authStore";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";

export function useGuestCurrencyAccess() {
  const { isLoggedIn } = useAuthStore();
  const { setCustomerCanSee, ifCustomerCanSeePoints, ifCustomerCanSeeMiles } = useActiveCurrency();

  useEffect(() => {
    if (isLoggedIn) {
      return;
    }

    if (ifCustomerCanSeePoints && ifCustomerCanSeeMiles) {
      return;
    }

    setCustomerCanSee(true, true);
  }, [isLoggedIn, ifCustomerCanSeePoints, ifCustomerCanSeeMiles, setCustomerCanSee]);
}

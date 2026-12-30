import { useEffect } from "react";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useAuthStore } from "@/app/(login)/authStore";
import { ProfileSummary } from "@/apis/lms/entities";

export function useSyncProfileCurrency(profileSummary: ProfileSummary | undefined) {
  const { isLoggedIn } = useAuthStore();
  const { syncWithProfileData } = useActiveCurrency();

  useEffect(() => {
    if (isLoggedIn && profileSummary) {
      syncWithProfileData(
        profileSummary.ifCustomerCanSeePoints,
        profileSummary.ifCustomerCanSeeMiles
      );
    }
  }, [isLoggedIn, profileSummary, syncWithProfileData]);
}

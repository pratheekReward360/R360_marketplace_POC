import { AxiosError } from "axios";
import { useAuthHelper } from "@/app/(login)/authHelper";
import { useAuthStore } from "@/app/(login)/authStore";
import { getLmsAxiosClient } from "@/apis/lms/axiosClient";
import { handleLmsResponse } from "@/apis/lms/lmsResponse";
import { isLoginTransitionActive } from "@/app/(login)/loginTransition";
import { errorLogger } from "@/lib/errorLogger";
import { handleError } from "@/lib/errorHandler";
import { toast } from "@/lib/toast";
import { useContent } from "@/Provider/ContentProvider";

export default function useAxios() {
  const { handleLogout } = useAuthHelper();
  const { t } = useContent();
  const axiosClient = getLmsAxiosClient();

  const handleResponseError = async (err: AxiosError) => {
    const status = err.response?.status;

    if (status === 403) {
      toast.error(t("login", "sessionConflict.title") || "Logged in from another session", {
        description:
          t("login", "sessionConflict.description") ||
          "User is already logged in from another session. Please close this browser tab.",
        disableClose: true,
        buttons: [
          {
            label: t("common", "buttons.ok") || "OK",
            onClick: () => {
              window.close();
            },
            variant: "primary",
          },
        ],
      });

      (err as any)._isToastShown = true;

      return Promise.reject(err);
    }

    if (status === 401) {
      await errorLogger.logAuthError(err, {
        endpoint: err.config?.url,
        method: err.config?.method,
      });

      const url = err.config?.url || "";
      const isLoginFlow =
        url.includes("/profile/summary") &&
        err.config?.params?.code != null &&
        err.config?.params?.state != null;

      const { isLoggedIn } = useAuthStore.getState();
      const isEstablishingSession = isLoginTransitionActive();
      const willLogout = !isEstablishingSession && (isLoginFlow || isLoggedIn);

      if (willLogout) {
        await handleLogout({
          sessionExpired: !isLoginFlow,
          loginFailed: isLoginFlow,
        });

        (err as any)._isToastShown = true;
      }

      return Promise.reject(err);
    }

    // Log and handle other errors
    await handleError(err, {
      endpoint: err.config?.url,
      method: err.config?.method,
      statusCode: status,
      axiosError: true,
    });

    return Promise.reject(err);
  };

  axiosClient.interceptors.response.use(
    (response) => {
      try {
        return handleLmsResponse(response);
      } catch (error) {
        // handleLmsResponse throws AxiosError for LMS error responses (200 status with error body).
        // Thrown errors in the success handler don't pass through the error handler of the same interceptor,
        // so we explicitly route them through our error handling logic.
        return handleResponseError(error as AxiosError);
      }
    },

    (error) => handleResponseError(error as AxiosError)
  );

  return axiosClient;
}

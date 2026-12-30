import useAxios from "@/apis/lms/useAxios";
import { useMutation } from "@tanstack/react-query";
import { AxiosHeaders, AxiosResponse } from "axios";
import { LmsSuccessResponse } from "@/apis/lms/entities";
import { adoptTabId } from "@/apis/lms/tabId";

export interface SsoLoginParams {
  headers: any;
  params: any;
}

export function useInbSsoLogin() {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (params: SsoLoginParams) => {
      const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/public/inbSso`,
        params.params,
        {
          headers: params.headers,
        }
      );

      return response.data;
    },
  });
}

export function useInbSsoV2Login() {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (payload: any) => {
      const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/public/inbSso/v2`,
        payload
      );

      const headers = response.headers;
      let rawTabId: unknown;
      if (headers instanceof AxiosHeaders) {
        rawTabId = headers.get("tabId") ?? headers.get("tabid");
      } else if (headers && typeof headers === "object") {
        const record = headers as Record<string, unknown>;
        rawTabId = record.tabId ?? record.tabid;
      }
      const tabId = typeof rawTabId === "string" && rawTabId ? rawTabId : undefined;

      if (tabId) {
        adoptTabId(tabId);
      }

      return response.data;
    },
  });
}

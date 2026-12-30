import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import { QueryClient, UndefinedInitialDataOptions, useQuery } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosError, AxiosInstance, AxiosResponse } from "axios";
import {
  CustomerAddress,
  CustomerContacts,
  LmsSuccessResponse,
  ProfileSummary,
} from "@/apis/lms/entities";
import { useAuthStore } from "@/app/(login)/authStore";
import { getLmsAxiosClient } from "@/apis/lms/axiosClient";
import { handleLmsResponse } from "@/apis/lms/lmsResponse";

interface ProfileSummaryParams {
  auth?: {
    code: string;
    state: string;
  };
}

const SESSION_PROBE_MAX_RETRIES = 2;
const SESSION_PROBE_RETRY_DELAY_MS = 400;

export function getProfileSummaryQueryKey() {
  return createQueryKey("getProfileSummary");
}

function requestProfileSummary(axios: AxiosInstance, params?: ProfileSummaryParams) {
  return axios.get<any, AxiosResponse<LmsSuccessResponse<ProfileSummary>>>("/profile/summary", {
    params: params?.auth ? { code: params.auth.code, state: params.auth.state } : {},
  });
}

async function requestProfileSummaryUnguarded(
  params?: ProfileSummaryParams
): Promise<ProfileSummary> {
  const response = await requestProfileSummary(getLmsAxiosClient(), params);
  handleLmsResponse(response);

  return response.data.value;
}

export function verifyProfileSummarySession(
  queryClient: QueryClient,
  params?: ProfileSummaryParams
): Promise<ProfileSummary> {
  return queryClient.fetchQuery({
    queryKey: getProfileSummaryQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    retry: (failureCount, error) => {
      if (failureCount >= SESSION_PROBE_MAX_RETRIES) return false;

      const status = (error as AxiosError)?.response?.status;
      return status === undefined || status === 401;
    },
    retryDelay: (failureCount) => SESSION_PROBE_RETRY_DELAY_MS * (failureCount + 1),
    queryFn: () => requestProfileSummaryUnguarded(params),
  });
}

export function probeProfileSummarySession(
  queryClient: QueryClient,
  axios: AxiosInstance
): Promise<ProfileSummary> {
  return queryClient.fetchQuery({
    queryKey: getProfileSummaryQueryKey(),
    staleTime: 0,
    retry: false,
    queryFn: async () => {
      const response = await requestProfileSummary(axios);

      return response.data.value;
    },
  });
}

export async function exchangeAuthCode(
  axios: AxiosInstance,
  queryClient: QueryClient,
  auth: { code: string; state: string }
): Promise<ProfileSummary> {
  const response = await requestProfileSummary(axios, { auth });
  const profile = response.data.value;

  queryClient.setQueryData(getProfileSummaryQueryKey(), profile);

  return profile;
}

export function useGetProfileSummary(
  params?: ProfileSummaryParams,
  options?: Partial<UndefinedInitialDataOptions<ProfileSummary>>
) {
  const axios = useAxios();
  const { isLoggedIn } = useAuthStore();
  const isAuthCallbackFlow = Boolean(params?.auth?.code && params?.auth?.state);

  return useQuery({
    queryKey: getProfileSummaryQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    enabled: options?.enabled ?? (isAuthCallbackFlow || isLoggedIn),
    ...options,

    queryFn: async () => {
      const response = await requestProfileSummary(axios, params);

      return response.data.value;
    },
  });
}

export function getCustomerAddressesQueryKey() {
  return createQueryKey("getCustomerAddresses");
}

export function useGetCustomerAddresses() {
  const axios = useAxios();
  return useQuery({
    queryKey: getCustomerAddressesQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<CustomerAddress>>>(
        "/profile/addresses"
      );

      return response.data.values;
    },
  });
}

export function getCustomerContactsQueryKey() {
  return createQueryKey("getCustomerContacts");
}

export function useGetCustomerContacts() {
  const axios = useAxios();
  return useQuery({
    queryKey: getCustomerContactsQueryKey(),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<CustomerContacts>>>(
        "/profile/contacts"
      );

      return response.data.value;
    },
  });
}

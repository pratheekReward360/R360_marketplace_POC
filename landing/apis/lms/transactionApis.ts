import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosResponse } from "axios";
import {
  CurrencyType,
  LmsSuccessResponse,
  LmsTransaction,
  PaginationParams,
  PointsSummary,
} from "@/apis/lms/entities";

interface TransactionsBaseParams {
  currencyType: CurrencyType;
}

export type TransactionTypeFilter = "all" | "earned" | "redeemed";

interface GetTransactionsParams extends TransactionsBaseParams, PaginationParams {}

export function getTransactionsQueryKey(params: GetTransactionsParams) {
  return createQueryKey("getTransactions", params);
}

export function useGetTransactions(params: GetTransactionsParams) {
  const axios = useAxios();

  return useQuery({
    queryKey: getTransactionsQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<LmsTransaction>>>(
        `/transactions/${params.currencyType}`,
        {
          params: {
            page: params.page,
            perPage: params.perPage,
          },
        }
      );

      return {
        values: response.data.values,
        totalRecords: response.data.totalRecords || 0,
      };
    },
  });
}

interface UseInfiniteTransactionsParams extends TransactionsBaseParams {
  perPage?: number;
}

export function useInfiniteTransactions(params: UseInfiniteTransactionsParams) {
  const axios = useAxios();
  const perPage = params.perPage ?? 20;

  return useInfiniteQuery({
    queryKey: createQueryKey("getTransactionsInfinite", {
      currencyType: params.currencyType,
      perPage,
    }),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    initialPageParam: 1,

    queryFn: async ({ pageParam }) => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<LmsTransaction>>>(
        `/transactions/${params.currencyType}`,
        {
          params: { page: pageParam, perPage },
        }
      );

      return {
        values: response.data.values ?? [],
        totalRecords: response.data.totalRecords ?? 0,
      };
    },

    getNextPageParam: (lastPage, allPages) => {
      const values = lastPage?.values ?? [];
      const totalRecords = lastPage?.totalRecords ?? 0;
      const loaded = allPages.reduce((sum, p) => sum + (p.values?.length ?? 0), 0);
      if (values.length === 0) return undefined;
      if (totalRecords > 0 && loaded >= totalRecords) return undefined;
      if (values.length >= perPage) return allPages.length + 1;
      return undefined;
    },
  });
}

export function getPointsSummaryQueryKey(params: TransactionsBaseParams) {
  return createQueryKey("getPointsSummary", params);
}

export function useGetPointsSummary(params: TransactionsBaseParams) {
  const axios = useAxios();

  return useQuery({
    queryKey: getPointsSummaryQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<PointsSummary>>>(
        `/transactions/points-summary/${params.currencyType}`
      );

      return {
        values: response.data.values,
        totalRecords: response.data.totalRecords || 0,
      };
    },
  });
}

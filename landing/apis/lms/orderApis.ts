import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import {
  UndefinedInitialDataOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosResponse } from "axios";
import {
  ConfirmPaymentResponse,
  CurrencyType,
  InitiateOrderResponse,
  LmsSuccessResponse,
  OrderDetails,
  OrderHistoryItem,
  PaginationParams,
} from "@/apis/lms/entities";
import { getCartItemsCountQueryKey, getCartQueryKey } from "@/apis/lms/cartApis";
import { getProfileSummaryQueryKey } from "@/apis/lms/profileApis";
import { omit } from "es-toolkit";
import { getWishListQueryKey } from "@/apis/lms/wishlistApis";

interface OrderBaseParams {
  currencyType: CurrencyType;
}

interface GetOrdersParams extends OrderBaseParams, PaginationParams {
  orderReference?: string;
}

export function getOrdersQueryKey(params?: GetOrdersParams) {
  return createQueryKey("getOrders", params);
}

const ORDERS_PER_PAGE = 20;

export function useGetOrders(
  params: GetOrdersParams,
  options?: Partial<UndefinedInitialDataOptions<OrderHistoryItem[]>>
) {
  const axios = useAxios();
  return useQuery({
    queryKey: getOrdersQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    ...options,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<OrderHistoryItem>>>(
        `/orders/${params.currencyType}`,
        {
          params,
        }
      );

      return response.data.values;
    },
  });
}

export function getOrdersInfiniteQueryKey(params: Omit<GetOrdersParams, "page" | "perPage">) {
  return [...createQueryKey("getOrdersInfinite", params)];
}

export function useGetOrdersInfinite(params: Omit<GetOrdersParams, "page" | "perPage">) {
  const axios = useAxios();
  return useInfiniteQuery({
    queryKey: getOrdersInfiniteQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    initialPageParam: 1,

    queryFn: async ({ pageParam }): Promise<LmsSuccessResponse<OrderHistoryItem>> => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<OrderHistoryItem>>>(
        `/orders/${params.currencyType}`,
        {
          params: { ...params, page: pageParam, perPage: ORDERS_PER_PAGE },
        }
      );

      return response.data;
    },

    getNextPageParam: (lastPage, allPages) => {
      const totalCount = lastPage?.totalRecords || 0;
      const totalPages = Math.ceil(totalCount / ORDERS_PER_PAGE);

      if (allPages.length >= totalPages) {
        return undefined;
      }

      return allPages.length + 1;
    },
  });
}

interface OrderDetailsParams {
  productOrderReference: string;
}

export function getOrderDetailsQueryKey(params: OrderDetailsParams) {
  return createQueryKey("getOrderDetails", params);
}

export function useGetOrderDetails(params: OrderDetailsParams) {
  const axios = useAxios();
  return useQuery({
    queryKey: getOrderDetailsQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    retry: false,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<OrderDetails>>>(
        `/orders/${params.productOrderReference}/details`
      );

      return response.data.value;
    },
  });
}

interface InitiateOrderParams extends OrderBaseParams {
  pointsToRedeem: number;
  addressIdentifier?: string;
  emailIdentifier?: string;
  mobileIdentifier?: string;
}

export function useInitiateOrder() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: InitiateOrderParams) => {
      const response = await axios.post<
        any,
        AxiosResponse<LmsSuccessResponse<InitiateOrderResponse>>
      >(`/orders/initiate-order/${params.currencyType}`, omit(params, ["currencyType"]));

      return response.data.value;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getCartItemsCountQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getCartQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getOrdersQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: getOrdersInfiniteQueryKey({ currencyType: CurrencyType.Points }),
        }),
        queryClient.invalidateQueries({
          queryKey: getOrdersInfiniteQueryKey({ currencyType: CurrencyType.EDGEMiles }),
        }),
        queryClient.invalidateQueries({ queryKey: getProfileSummaryQueryKey() }),
      ]);
    },
  });
}

interface ConfirmPaymentParams {
  orderReference: string;
  paymentGatewayParams: Record<string, any>;
}

export function useConfirmPayment() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ orderReference, paymentGatewayParams }: ConfirmPaymentParams) => {
      const response = await axios.post<
        any,
        AxiosResponse<LmsSuccessResponse<ConfirmPaymentResponse>>
      >(`/orders/confirm-payment/${orderReference}`, paymentGatewayParams);

      return response.data.value;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getProfileSummaryQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getCartItemsCountQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getCartQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getOrdersQueryKey() }),
        queryClient.invalidateQueries({
          queryKey: getOrdersInfiniteQueryKey({ currencyType: CurrencyType.Points }),
        }),
        queryClient.invalidateQueries({
          queryKey: getOrdersInfiniteQueryKey({ currencyType: CurrencyType.EDGEMiles }),
        }),
        queryClient.invalidateQueries({ queryKey: getWishListQueryKey() }),
      ]);
    },
  });
}

interface ResendVoucherParams {
  productOrderReference: string;
}

export function useResendVoucher() {
  const axios = useAxios();

  return useMutation({
    mutationFn: async ({ productOrderReference }: ResendVoucherParams) => {
      const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/orders/${productOrderReference}/resend-voucher`
      );

      return response.data;
    },
  });
}

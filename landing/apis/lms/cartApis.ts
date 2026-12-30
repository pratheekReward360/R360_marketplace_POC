import useAxios from "@/apis/lms/useAxios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosError, AxiosResponse } from "axios";
import {
  CartItem,
  CartItemsCount,
  CartPointsInfo,
  CurrencyType,
  LmsErrorResponse,
  LmsSuccessResponse,
} from "@/apis/lms/entities";
import { keepPreviousData } from "@tanstack/query-core";
import { useAuthStore } from "@/app/(login)/authStore";
import { toast } from "@/lib/toast";
import { transformApiMessage } from "@/lib/messageTransformer";
import { ProductType } from "@/common/cmsEntities/productEntities";
import { useContent } from "@/Provider/ContentProvider";

interface CartBaseParams {
  currencyType: CurrencyType;
}

export function getCartQueryKey(params?: CartBaseParams) {
  return params ? ["getCartItems", params.currencyType] : ["getCartItems"];
}

export function useGetCart(params: CartBaseParams) {
  const axios = useAxios();
  const { isLoggedIn } = useAuthStore();

  return useQuery({
    queryKey: getCartQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    enabled: isLoggedIn,
    placeholderData: keepPreviousData,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<CartItem>>>(
        `/cart/${params.currencyType}`
      );

      const cartItems = response.data.values ?? [];
      const productIdToCartItem = cartItems.map((it) => [it.productID, it] as [string, CartItem]);

      return new Map(productIdToCartItem);
    },
  });
}

export function getCartItemsCountQueryKey(params?: CartBaseParams) {
  return params ? ["getCartItemsCount", params.currencyType] : ["getCartItemsCount"];
}

export function useGetCartItemsCount(params: CartBaseParams) {
  const axios = useAxios();
  const { isLoggedIn } = useAuthStore();

  return useQuery({
    queryKey: getCartItemsCountQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    enabled: isLoggedIn,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<CartItemsCount>>>(
        `/cart/count/${params.currencyType}`
      );

      const cartItemsCount = response.data.value;

      return cartItemsCount?.totalCount || 0;
    },
  });
}

interface AddToCartParams extends CartBaseParams {
  productId: string;
  quantity: number;
  productType?: ProductType;
}

export function useAddToCart() {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { t } = useContent();

  return useMutation({
    mutationFn: async ({ productId, currencyType, quantity, productType }: AddToCartParams) => {
      try {
        const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<CartItem>>>(
          `/cart/${currencyType}`,
          { productId, quantity }
        );

        const cartItem = response.data.value;

        queryClient.setQueryData<Map<string, CartItem>>(
          getCartQueryKey({ currencyType }),
          (oldData) => {
            const newData = oldData ? new Map(oldData) : new Map();
            newData.set(productId, cartItem);

            return newData;
          }
        );

        return response.data;
      } catch (error) {
        const axiosError = error as AxiosError<LmsErrorResponse>;

        if (axiosError.response?.data && !axiosError.response.data.okResponse) {
          const errorMessage =
            axiosError.response.data.statusDesc || t("cart", "cartItem.addToCartFailedDescription");
          const itemType = productType === ProductType.digital_voucher ? "voucher" : "product";
          const transformedMessage = transformApiMessage(errorMessage, currencyType, itemType);
          toast.error(t("cart", "cartItem.addToCartFailed"), {
            description: transformedMessage,
            buttons: [
              { label: t("common", "buttons.tryAgain"), onClick: () => {}, variant: "outline" },
              { label: t("common", "buttons.ok"), onClick: () => {}, variant: "primary" },
            ],
          });
          (axiosError as any)._isToastShown = true;
        }

        throw axiosError;
      }
    },
    onSuccess: async (_, { currencyType }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getCartItems", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartPointsInfo", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartItemsCount", currencyType] }),
      ]);
    },
  });
}

interface RemoveFromCartParams extends CartBaseParams {
  cartItemId: string;
  productId: string;
}

export function useRemoveFromCart() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ cartItemId, productId, currencyType }: RemoveFromCartParams) => {
      await queryClient.cancelQueries({ queryKey: getCartQueryKey({ currencyType }) });
      const response = await axios.delete<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/cart/${cartItemId}/${currencyType}`
      );

      queryClient.setQueryData<Map<string, CartItem>>(
        getCartQueryKey({ currencyType }),
        (oldData) => {
          const newData = oldData ? new Map(oldData) : new Map();
          newData.delete(productId);

          return newData;
        }
      );

      return response.data;
    },
    onSuccess: async (_, { currencyType }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getCartItems", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartPointsInfo", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartItemsCount", currencyType] }),
      ]);
    },
  });
}

interface ToggleCartItemParams extends CartBaseParams {
  productId: string;
  quantity: number;
  cartItemId?: string;
  productType?: ProductType;
}

export function useToggleCartItem() {
  const { isLoggedIn, setOpenLoginPrompt } = useAuthStore();

  const { mutateAsync: addToCart } = useAddToCart();
  const { mutateAsync: removeFromCart } = useRemoveFromCart();

  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      currencyType,
      productId,
      quantity,
      cartItemId,
      productType,
    }: ToggleCartItemParams) => {
      if (!isLoggedIn) {
        setOpenLoginPrompt(true);
        return;
      }

      if (cartItemId) {
        return await removeFromCart({ currencyType, productId, cartItemId: cartItemId });
      }

      return await addToCart({ currencyType, productId, quantity, productType });
    },
    onSuccess: async (_, { currencyType }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getCartItems", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartPointsInfo", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartItemsCount", currencyType] }),
      ]);
    },
  });
}

interface UpdateCartItemParams extends CartBaseParams {
  productId: string;
  cartItemId: string;
  quantity: number;
}

export function useUpdateCartItem() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ productId, cartItemId, currencyType, quantity }: UpdateCartItemParams) => {
      const response = await axios.put<any, AxiosResponse<LmsSuccessResponse<CartItem>>>(
        `/cart/${cartItemId}`,
        { quantity }
      );

      const cartItem = response.data.value;

      queryClient.setQueryData<Map<string, CartItem>>(
        getCartQueryKey({ currencyType }),
        (oldData) => {
          const newData = oldData ? new Map(oldData) : new Map();
          newData.set(productId, cartItem);

          return newData;
        }
      );

      return response.data;
    },
    onSuccess: async (_, { currencyType }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getCartPointsInfo", currencyType] }),
        queryClient.invalidateQueries({ queryKey: ["getCartItemsCount", currencyType] }),
      ]);
    },
  });
}

interface CartPointsInfoParams extends CartBaseParams {
  pointsToRedeem?: number;
}

export function getCartPointsInfoQueryKey(params?: CartPointsInfoParams) {
  return params ? ["getCartPointsInfo", params.currencyType, params] : ["getCartPointsInfo"];
}

async function fetchCartPointsInfoQueryFn(
  axios: ReturnType<typeof useAxios>,
  params: CartPointsInfoParams
): Promise<CartPointsInfo> {
  const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<CartPointsInfo>>>(
    `/cart/pointsInfo/${params.currencyType}`,
    {
      params: {
        ...(params.pointsToRedeem != null && { pointsToRedeem: params.pointsToRedeem }),
        currencyType: params.currencyType,
      },
    }
  );
  return response.data.value;
}

/** Fetch points info for given params (e.g. on redeem click for exact totalPayableAmount). */
export async function fetchCartPointsInfo(
  axios: ReturnType<typeof useAxios>,
  params: CartPointsInfoParams
): Promise<CartPointsInfo> {
  return fetchCartPointsInfoQueryFn(axios, params);
}

export function useGetCartPointsInfo(params: CartPointsInfoParams) {
  const axios = useAxios();

  return useQuery({
    queryKey: getCartPointsInfoQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    placeholderData: keepPreviousData,

    queryFn: () => fetchCartPointsInfoQueryFn(axios, params),
  });
}

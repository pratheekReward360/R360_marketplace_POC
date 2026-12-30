import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosResponse } from "axios";
import { CurrencyType, LmsSuccessResponse, WishListItem } from "@/apis/lms/entities";
import { useAuthStore } from "@/app/(login)/authStore";

interface WishListBaseParams {
  currencyType: CurrencyType;
}

function normalizeWishListMap(data: unknown): Map<string, number> {
  if (data instanceof Map) {
    return new Map(data);
  }

  if (Array.isArray(data)) {
    const entries = data.filter(
      (item): item is [string, number] =>
        Array.isArray(item) &&
        item.length === 2 &&
        typeof item[0] === "string" &&
        typeof item[1] === "number"
    );
    return new Map(entries);
  }

  if (data && typeof data === "object") {
    const entries = Object.entries(data).filter(
      (entry): entry is [string, number] => typeof entry[1] === "number"
    );
    return new Map(entries);
  }

  return new Map();
}

export function getWishListQueryKey(params?: WishListBaseParams) {
  return createQueryKey("getWishList", params);
}

export function useGetWishList(params: WishListBaseParams) {
  const axios = useAxios();
  const { isLoggedIn } = useAuthStore();

  return useQuery({
    queryKey: getWishListQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    enabled: isLoggedIn,

    queryFn: async () => {
      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<WishListItem>>>(
        `/wishlist/${params.currencyType}`
      );

      const wishListItems = response.data.values ?? [];
      const productIdToWishlistId = wishListItems.map(
        (it) => [it.productID, it.wishListId] as [string, number]
      );

      return new Map(productIdToWishlistId);
    },
    select: (data) => normalizeWishListMap(data),
  });
}

interface AddToWishListParams extends WishListBaseParams {
  productId: string;
}

export function useAddToWishList() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ productId, currencyType }: AddToWishListParams) => {
      const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<WishListItem>>>(
        `/wishlist/${currencyType}`,
        { productId }
      );

      const wishListItem = response.data.value;
      const wishListId = wishListItem.wishListId;

      queryClient.setQueryData<Map<string, number>>(
        getWishListQueryKey({ currencyType }),
        (oldData) => {
          const newData = normalizeWishListMap(oldData);
          newData.set(productId, wishListId);

          return newData;
        }
      );

      return response.data;
    },
  });
}

interface RemoveFromWishListParams extends WishListBaseParams {
  wishListId: number;
  productId: string;
}

export function useRemoveFromWishList() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ wishListId, productId, currencyType }: RemoveFromWishListParams) => {
      const response = await axios.delete<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/wishlist/${wishListId}/${currencyType}`
      );

      queryClient.setQueryData<Map<string, number>>(
        getWishListQueryKey({ currencyType }),
        (oldData) => {
          const newData = normalizeWishListMap(oldData);
          newData.delete(productId);

          return newData;
        }
      );

      return response.data;
    },
  });
}

interface ToggleWishListItemParams extends WishListBaseParams {
  productId: string;
  wishListId?: number;
}

export function useToggleWishListItem() {
  const { isLoggedIn, setOpenLoginPrompt } = useAuthStore();

  const { mutateAsync: addToWishList } = useAddToWishList();
  const { mutateAsync: removeFromWishList } = useRemoveFromWishList();

  return useMutation({
    mutationFn: async ({ currencyType, productId, wishListId }: ToggleWishListItemParams) => {
      if (!isLoggedIn) {
        setOpenLoginPrompt(true);
        return;
      }

      if (wishListId) {
        return await removeFromWishList({ currencyType, productId, wishListId });
      }

      return await addToWishList({ currencyType, productId });
    },
  });
}

export function useClearWishList() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ currencyType }: WishListBaseParams) => {
      const response = await axios.delete<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/wishlist/clear/${currencyType}`
      );

      queryClient.setQueryData<Map<string, number>>(
        getWishListQueryKey({ currencyType }),
        () => new Map<string, number>()
      );

      return response.data;
    },
  });
}

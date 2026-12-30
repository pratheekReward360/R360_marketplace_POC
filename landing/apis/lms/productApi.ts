import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import { UndefinedInitialDataOptions, useQuery } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosResponse } from "axios";
import { LmsSuccessResponse, PinCode } from "@/apis/lms/entities";

interface PinCodeParams {
  pinCode: string;
  vendor: string;
}

export function getPinCodeInfoQueryKey(params: PinCodeParams) {
  return createQueryKey("getPinCodeInfo", params);
}

export function useGetPinCodeInfo(
  params: PinCodeParams,
  options?: Partial<UndefinedInitialDataOptions<PinCode>>
) {
  const axios = useAxios();
  return useQuery({
    queryKey: getPinCodeInfoQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    ...options,

    queryFn: async () => {
      const { pinCode, vendor } = params;

      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<PinCode>>>(
        `/public/products/pinCode/${pinCode}/${vendor}`
      );

      return response.data.value;
    },
  });
}

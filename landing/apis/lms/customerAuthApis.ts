import { createQueryKey } from "@/apis/utils";
import useAxios from "@/apis/lms/useAxios";
import { UndefinedInitialDataOptions, useQuery } from "@tanstack/react-query";
import { QueryStaleTime } from "@/lib/constants";
import { AxiosResponse } from "axios";
import { EdgeComToken, LmsSuccessResponse } from "@/apis/lms/entities";

interface EdgeComTokenParams {
  channel: string;
  partnerId: string;
}

export function getEdgeComTokenQueryKey(params: EdgeComTokenParams) {
  return createQueryKey("getEdgeComToken", params);
}

export function useGetEdgeComToken(
  params: EdgeComTokenParams,
  options?: Partial<UndefinedInitialDataOptions<EdgeComToken>>
) {
  const axios = useAxios();
  return useQuery({
    queryKey: getEdgeComTokenQueryKey(params),
    staleTime: QueryStaleTime.SIXTY_MINUTES,
    ...options,

    queryFn: async () => {
      const { channel, partnerId } = params;

      const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<EdgeComToken>>>(
        `/auth/edgecom-token/${channel}/${partnerId}`
      );

      return response.data.value;
    },
  });
}

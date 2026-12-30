import { useQuery } from "@tanstack/react-query";
import { createQueryKey } from "@/apis/utils";
import { getClientConfigs } from "@/lib/clientConfigActions";

export function getClientConfigsQueryKey() {
  return createQueryKey("getClientConfigs");
}
export function useClientConfigs() {
  return useQuery({
    queryKey: getClientConfigsQueryKey(),
    staleTime: Infinity,
    queryFn: async () => {
      return await getClientConfigs();
    },
  });
}

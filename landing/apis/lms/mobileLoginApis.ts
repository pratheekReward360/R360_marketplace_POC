import useAxios from "@/apis/lms/useAxios";
import { useMutation } from "@tanstack/react-query";
import { AxiosResponse } from "axios";
import { LmsSuccessResponse } from "@/apis/lms/entities";

export interface MobileLoginParams {
  headers: any;
  params: any;
}

export function useMobileLogin() {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (params: MobileLoginParams) => {
      const response = await axios.post<any, AxiosResponse<LmsSuccessResponse<null>>>(
        `/public/mobileLogin`,
        params.params,
        {
          headers: params.headers,
        }
      );

      return response.data;
    },
  });
}

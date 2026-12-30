import { AxiosError, AxiosResponse } from "axios";
import { LmsSuccessResponse } from "@/apis/lms/entities";

export function handleLmsResponse(response: AxiosResponse<any, any, any>, status: number = 400) {
  const lmsResponse = response.data as LmsSuccessResponse<any>;

  if (lmsResponse && !lmsResponse.okResponse) {
    let statusCode = status;
    const lmsStatus = lmsResponse.status;
    if (lmsStatus === 401 || lmsStatus === 403) {
      statusCode = lmsStatus;
    }

    throw new AxiosError(
      lmsResponse.statusDesc,
      `${statusCode}`,
      response.config,
      response.request,
      {
        request: response.request,
        statusText: lmsResponse.statusDesc || "Bad Request",
        status: statusCode,
        data: lmsResponse,
        headers: response.headers,
        config: response.config,
      }
    );
  }

  return response;
}

export function isAuthRejection(error: unknown): boolean {
  const status = (error as AxiosError | undefined)?.response?.status;

  return status === 401 || status === 403;
}

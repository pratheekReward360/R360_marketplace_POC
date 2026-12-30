import { NextRequest, NextResponse } from "next/server";
import { properPath } from "@/lib/pathUtils";
import { MOBILE_SSO_KEY_PREFIX } from "@/app/(login)/constants";
import { handleApiError } from "@/lib/apiErrorHandler";
import { setSsoPayload } from "@/app/(login)/ssoActions";
import { redirectWithInvalidatedSession } from "@/lib/sessionCookieClear";

export async function POST(req: NextRequest) {
  try {
    const headers = req.headers;
    let searchParams: URLSearchParams | FormData = req.nextUrl.searchParams;
    if (!searchParams || searchParams.size === 0) {
      searchParams = await req.formData();
    }
    const rawParams = Object.fromEntries(searchParams.entries());
    if (rawParams === null || Object.keys(rawParams).length === 0) {
      return NextResponse.error();
    }

    const params = { ...rawParams };
    const partner = String(params.partnerid ?? params.partnerId ?? "").trim();
    if (partner) {
      params.partnerid = partner;
    }

    const username = headers.get("username") || "unknown";
    const payload = { headers: { username }, params };
    const token = await setSsoPayload(MOBILE_SSO_KEY_PREFIX, payload);
    const loginPath = properPath(`/login/mobileApp?token=${token}`);
    return await redirectWithInvalidatedSession(req, loginPath);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/mobileApp/mobileLogin",
      method: "POST",
    });
  }
}

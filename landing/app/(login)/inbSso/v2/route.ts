import { NextRequest, NextResponse } from "next/server";
import { properPath } from "@/lib/pathUtils";
import { INB_SSO_KEY_PREFIX } from "@/app/(login)/constants";
import { handleApiError } from "@/lib/apiErrorHandler";
import { setSsoPayload } from "@/app/(login)/ssoActions";
import { redirectWithInvalidatedSession } from "@/lib/sessionCookieClear";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const payload = Object.fromEntries(formData.entries());
    if (payload === null || Object.keys(payload).length === 0) {
      return NextResponse.error();
    }

    const token = await setSsoPayload(INB_SSO_KEY_PREFIX, payload);

    const loginPath = properPath(`/login/inbSso?token=${token}&v2=true`);
    return await redirectWithInvalidatedSession(req, loginPath);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/inbSso/v2",
      method: "POST",
    });
  }
}

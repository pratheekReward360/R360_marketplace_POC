import { NextRequest, NextResponse } from "next/server";
import { properPath } from "@/lib/pathUtils";
import { INB_SSO_KEY_PREFIX } from "@/app/(login)/constants";
import { handleApiError } from "@/lib/apiErrorHandler";
import { setSsoPayload } from "@/app/(login)/ssoActions";
import { redirectWithInvalidatedSession } from "@/lib/sessionCookieClear";

export async function POST(req: NextRequest) {
  try {
    const headers = req.headers;
    const formData = await req.formData();
    const params = Object.fromEntries(formData.entries());
    if (Object.keys(params).length === 0) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    const username = headers.get("username") || "unknown";
    const payload = { headers: { username }, params };

    const token = await setSsoPayload(INB_SSO_KEY_PREFIX, payload);

    const loginPath = properPath(`/login/inbSso?token=${token}`);
    return await redirectWithInvalidatedSession(req, loginPath);
  } catch (error) {
    return handleApiError(error, {
      endpoint: "/inbSso",
      method: "POST",
    });
  }
}

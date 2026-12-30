"use server";

import { cookies } from "next/headers";

export interface AuthData {
  sessionId: string;
}

export async function saveAuthCookie() {
  const cookieStore = await cookies();
  const authData: AuthData = {
    sessionId: crypto.randomUUID(),
  };

  cookieStore.set("auth", JSON.stringify(authData), {
    httpOnly: true,
    path: "/",
  });
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();

  cookieStore.delete({ name: "auth", path: "/" });
}

export async function getAuthCookie(): Promise<AuthData | null> {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("auth");

  if (!authCookie) {
    return null;
  }

  try {
    return JSON.parse(authCookie.value);
  } catch {
    return null;
  }
}

"use server";

import { getRedisClient } from "@/app/api/redis";
import { randomUUID } from "node:crypto";
import { SSO_TOKEN_TTL_SECONDS } from "@/app/(login)/constants";

export async function setSsoPayload(keyPrefix: string, payload: any): Promise<string> {
  const redis = getRedisClient();
  const token = randomUUID();

  const key = `${keyPrefix}:${token}`;
  await redis.set(key, JSON.stringify(payload), "EX", SSO_TOKEN_TTL_SECONDS);

  return token;
}

export async function getSsoPayload(keyPrefix: string, token: string) {
  if (!token) {
    return undefined;
  }

  const redis = getRedisClient();
  const key = `${keyPrefix}:${token}`;

  let payloadString: string | null = null;
  try {
    payloadString = await redis.getdel(key);
  } catch {
    payloadString = (await redis.eval(
      "local v = redis.call('GET', KEYS[1]); if v then redis.call('DEL', KEYS[1]) end; return v",
      1,
      key
    )) as string | null;
  }

  if (!payloadString) {
    return undefined;
  }

  return JSON.parse(payloadString) as unknown;
}

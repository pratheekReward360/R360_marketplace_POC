import Redis from "ioredis";
import { serverConfig } from "@/lib/serverConfig";

let redis: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redis) {
    redis = new Redis(serverConfig().REDIS_URL!, {
      password: serverConfig().REDIS_PASSWORD,
    });
  }

  return redis;
}

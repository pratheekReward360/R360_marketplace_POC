import { LmsSuccessResponse } from "@/apis/lms/entities";
import axios, { AxiosResponse } from "axios";
import { ClientConfig } from "@/lib/clientConfigActions";
import { logBackendFetch } from "@/lib/backendRequestLogger";
import { isDemoMode } from "@/lib/demoMode";

/**
 * **IMPORTANT**: Strictly to be used for **server side config/env variables**  of Next.js.
 * No client side or PUBLIC config/env variables should be present in this object.
 */
const requiredServerConfig = {
  HOST_HEADER_ALLOWED_HOSTS: "",

  CMS_BASE_URL: "",
  CMS_API_KEY: "",

  CMS_PRODUCTS_AUTH_TOKEN: "",
  CMS_VOUCHER_AUTH_TOKEN: "",

  REDIS_URL: "",
  REDIS_PASSWORD: "",
};

const CMS_ENV_KEYS = [
  "CMS_BASE_URL",
  "CMS_API_KEY",
  "CMS_PRODUCTS_AUTH_TOKEN",
  "CMS_VOUCHER_AUTH_TOKEN",
] as const;

type ServerConfig = typeof requiredServerConfig;
let cachedServerConfig: ServerConfig = undefined as unknown as ServerConfig;

type AllConfigs = ServerConfig & ClientConfig;

function shouldPreferEnvCmsConfig(): boolean {
  return process.env.USE_ENV_CMS_CONFIG === "true";
}

export async function loadServerConfig(): Promise<void> {
  "use server";

  if (isDemoMode()) return;

  try {
    const apiBaseUrl = process.env.LMS_API_BASE_URL!;
    const apiKey = process.env.LMS_API_KEY!;
    const configUrl = `${apiBaseUrl}/edge-rewards-config`;
    const preferEnvCms = shouldPreferEnvCmsConfig();

    const startedAt = Date.now();

    const response = await axios.get<any, AxiosResponse<LmsSuccessResponse<AllConfigs>>>(
      configUrl,
      {
        proxy: false,
        headers: {
          "X-API-KEY": apiKey,
        },
      }
    );

    const lmsResponse = response.data;

    logBackendFetch("LMS-config", {
      method: "GET",
      url: configUrl,
      status: response.status,
      statusText: response.statusText,
      durationMs: Date.now() - startedAt,
      meta: {
        preferEnvCms,
        okResponse: Boolean(lmsResponse?.okResponse),
        configKeyCount: lmsResponse?.value ? Object.keys(lmsResponse.value).length : 0,
      },
    });

    if (!lmsResponse?.okResponse) {
    }

    const allConfigs = lmsResponse.value;

    Object.entries(allConfigs).forEach(([key, value]) => {
      const isCmsKey = (CMS_ENV_KEYS as readonly string[]).includes(key);

      if (isCmsKey && preferEnvCms && process.env[key]) {
        return;
      }

      const keyAlreadyExists = !!process.env[key];
      if (keyAlreadyExists && !(isCmsKey && !preferEnvCms)) {
        return;
      }

      process.env[key] = String(value);
    });
  } catch (error) {
    logBackendFetch("LMS-config", {
      method: "GET",
      url: `${process.env.LMS_API_BASE_URL}/edge-rewards-config`,
      error,
    });
    throw error;
  }
}

/**
 * **IMPORTANT**: Strictly to be used on **server side** of Next.js
 */
export function serverConfig(): ServerConfig {
  const requiredConfigVariables = Object.keys(requiredServerConfig);

  if (!cachedServerConfig) {
    const config = {} as ServerConfig;

    for (const variable of requiredConfigVariables) {
      config[variable as keyof ServerConfig] = process.env[variable]!;
    }

    cachedServerConfig = config;
  }

  return cachedServerConfig;
}

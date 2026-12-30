"use server";

/**
 * **IMPORTANT**: Strictly to be used for **client side config/env variables**  of Next.js.
 * Only client side or PUBLIC config/env variables should be present in this object.
 */
const requiredClientConfig = {
  OAUTH_LOGIN_URL: "",
  OAUTH_CLIENT_ID: "",
};

export type ClientConfig = typeof requiredClientConfig;
let cachedClientConfig: ClientConfig = undefined as unknown as ClientConfig;

/**
 * **IMPORTANT**: Strictly to be called from **client side** of Next.js
 */
export async function getClientConfigs(): Promise<ClientConfig> {
  const requiredConfigVariables = Object.keys(requiredClientConfig);

  if (!cachedClientConfig) {
    const config = {} as ClientConfig;

    for (const variable of requiredConfigVariables) {
      config[variable as keyof ClientConfig] = process.env[variable]!;
    }

    cachedClientConfig = config;
  }

  return cachedClientConfig;
}

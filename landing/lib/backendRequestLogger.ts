import type { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from "axios";

const LOG_PREFIX = "[backend-request]";

type StructuredLogEntry = {
  ts?: string;
  level?: "info" | "warn" | "error";
  type: "api" | "action" | "error" | "middleware";
  action: string;
  user?: string;
  method?: string;
  path?: string;
  status?: number;
  durationMs?: number;
  error?: string;
  meta?: Record<string, unknown>;
};

function writeStructuredLog(entry: StructuredLogEntry): void {
  if (process.env.NEXT_RUNTIME === "edge") return;

  void import("@/lib/middlewareFileLogger")
    .then(({ appendMiddlewareLogEntry }) => {
      appendMiddlewareLogEntry(entry);
    })
    .catch(() => {
      // File logging is best-effort.
    });
}

function resolvePath(config: InternalAxiosRequestConfig): string {
  const url = config.url || "";
  try {
    if (/^https?:\/\//i.test(url)) {
      return new URL(url).pathname;
    }
    if (config.baseURL) {
      return new URL(url, config.baseURL).pathname;
    }
  } catch {
    // fall through
  }
  return url.split("?")[0] || "/";
}

function resolveUrlPath(url: string): string {
  try {
    if (/^https?:\/\//i.test(url)) {
      return new URL(url).pathname;
    }
  } catch {
    // fall through
  }
  return url.split("?")[0] || url;
}

function summarizeError(error: unknown): string | undefined {
  if (error == null) return undefined;
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error).slice(0, 300);
  } catch {
    return String(error);
  }
}

type RequestMeta = { startedAt: number };

export function attachBackendRequestLogging(client: AxiosInstance, source: string): void {
  client.interceptors.request.use((config) => {
    (config as InternalAxiosRequestConfig & { __mwLog?: RequestMeta }).__mwLog = {
      startedAt: Date.now(),
    };
    return config;
  });

  client.interceptors.response.use(
    (response: AxiosResponse) => {
      const meta = (response.config as InternalAxiosRequestConfig & { __mwLog?: RequestMeta })
        .__mwLog;
      const method = (response.config.method || "get").toUpperCase();
      const path = resolvePath(response.config);
      const durationMs = meta?.startedAt != null ? Date.now() - meta.startedAt : undefined;

      writeStructuredLog({
        type: "api",
        level: "info",
        action: `${source} ${method} ${path}`,
        method,
        path,
        status: response.status,
        durationMs,
        meta: { source, outcome: "success" },
      });

      if (process.env.NODE_ENV !== "production") {
        console.log(
          `${LOG_PREFIX} ${source} ←`,
          method,
          path,
          response.status,
          `${durationMs ?? "?"}ms`
        );
      }

      return response;
    },
    (error) => {
      const config = error?.config as
        | (InternalAxiosRequestConfig & { __mwLog?: RequestMeta })
        | undefined;
      const method = config ? (config.method || "get").toUpperCase() : undefined;
      const path = config ? resolvePath(config) : undefined;
      const status = error?.response?.status as number | undefined;
      const durationMs =
        config?.__mwLog?.startedAt != null ? Date.now() - config.__mwLog.startedAt : undefined;
      const message = summarizeError(error) || "request failed";

      writeStructuredLog({
        type: "api",
        level: "error",
        action: `${source} ${method || "?"} ${path || "?"}`,
        method,
        path,
        status,
        durationMs,
        error: message,
        meta: { source, outcome: "error", code: error?.code },
      });

      console.error(`${LOG_PREFIX} ${source} ← ERROR`, method, path, status, message);

      return Promise.reject(error);
    }
  );
}

/** Log an outbound fetch (e.g. LMS proxy / config load) at a high level. */
export function logBackendFetch(
  source: string,
  info: {
    method: string;
    url: string;
    status?: number;
    statusText?: string;
    error?: unknown;
    durationMs?: number;
    user?: string;
    meta?: Record<string, unknown>;
  }
): void {
  const method = info.method.toUpperCase();
  const path = resolveUrlPath(info.url);
  const isError = Boolean(info.error) || (info.status != null && info.status >= 400);
  const errorMessage = summarizeError(info.error);

  writeStructuredLog({
    type: "api",
    level: isError ? "error" : "info",
    action: `${source} ${method} ${path}`,
    method,
    path,
    status: info.status,
    durationMs: info.durationMs,
    user: info.user,
    error: errorMessage || (isError ? info.statusText : undefined),
    meta: {
      source,
      outcome: isError ? "error" : "success",
      ...(info.meta || {}),
    },
  });

  if (isError) {
    console.error(
      `${LOG_PREFIX} ${source}`,
      method,
      path,
      info.status,
      errorMessage || info.statusText
    );
  } else if (process.env.NODE_ENV !== "production") {
    console.log(`${LOG_PREFIX} ${source}`, method, path, info.status ?? "→");
  }
}

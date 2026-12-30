import { Product } from "@/common/cmsEntities/productEntities";
import { addBasePath } from "next/dist/client/add-base-path";

/** Allowlist: only http(s), relative paths, or data:image/ URIs */
const SAFE_IMAGE_PROTOCOLS = /^(https?:|\/|data:image\/)/i;

/**
 * Sanitizes a URL for use in img src to prevent DOM XSS.
 * Only allows http:, https:, relative paths (/), or data:image/ URIs.
 */
export function sanitizeImageSrc(url: string | null | undefined): string {
  if (url == null || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (trimmed === "") return "";
  if (SAFE_IMAGE_PROTOCOLS.test(trimmed)) return trimmed;
  return "";
}

function normalizePath(path: string): string {
  if (!path) return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Prefix a path with the app base path (NEXT_PUBLIC_BASE_PATH / next.config basePath).
 * On the client uses Next.js `addBasePath` so paths stay in sync with the router.
 */
export function properPath(path: string): string {
  const normalized = normalizePath(path);

  if (typeof window !== "undefined") {
    return addBasePath(normalized);
  }

  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  if (!basePath) return normalized;
  return `${basePath}${normalized}`.replace(/\/+/g, "/");
}

/** In-app route with base path from NEXT_PUBLIC_BASE_PATH (e.g. `/lms/wishlist`). */
export function appPath(path: string): string {
  return properPath(normalizePath(path));
}

/** Navigate to an in-app route (for toast/modal buttons where router may omit base path). */
export function navigateApp(path: string): void {
  if (typeof window === "undefined") return;
  window.location.assign(appPath(path));
}

export function getProductDetailsRoute(product: Product, categorySlug?: string): string {
  const categoryPath =
    product.productType === "digital_voucher"
      ? "vouchers"
      : `store/${categorySlug || product.category || "all"}`;

  return `/${categoryPath}/${product.uuid}/${product.slug || "details"}`;
}

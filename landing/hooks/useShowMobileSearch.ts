import { usePathname } from "next/navigation";

/**
 * Custom hook to determine if mobile search should be shown based on the current route
 * @returns boolean indicating whether mobile search should be shown
 */
const useShowMobileSearch = (): boolean => {
  const pathname = usePathname();

  // Pages where mobile search should be shown:
  // 1. Home page (/)
  // 2. Store page (/store)
  // 3. Category pages (e.g., /store/[category])

  // Check if current path is home page
  if (pathname === "/") {
    return true;
  }

  // Check if current path is store page
  if (pathname === "/store") {
    return true;
  }

  // Check if current path is a category page
  // For category pages, path will be /store/[category] and may have additional segments
  const pathSegments = pathname.split("/").filter(Boolean);
  if (
    pathSegments.length >= 2 &&
    pathSegments[0] === "store" &&
    pathSegments[1] !== "" &&
    pathSegments[1] !== undefined
  ) {
    return true;
  }

  // For all other pages, don't show mobile search
  return false;
};

export default useShowMobileSearch;

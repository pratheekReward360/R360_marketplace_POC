"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";
import { useEffect, useState } from "react";

export default function FooterWrapper() {
  const pathname = usePathname();
  const [isMobileView, setIsMobileView] = useState(false);

  // Effect to detect mobile view
  useEffect(() => {
    // Set initial screen size
    const checkScreenSize = () => {
      setIsMobileView(window.innerWidth < 768);
    };

    // Check initially
    checkScreenSize();

    // Add resize listener
    window.addEventListener("resize", checkScreenSize);

    // Cleanup
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  // New requirement:
  // Desktop (>=768px): show footer on ALL pages.
  // Mobile (<768px): show footer ONLY on landing ("/") page.

  const isHomePage = pathname === "/";

  const showFooter = isMobileView ? isHomePage : true;

  // If we shouldn't show footer, return null
  if (!showFooter) return null;
  return <Footer />;
}

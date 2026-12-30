"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ProcessedLandingPageData } from "@/common/cmsEntities/landingPageEntities";

const LandingPageInitialDataContext = createContext<ProcessedLandingPageData | undefined>(
  undefined
);

interface LandingPageInitialDataProviderProps {
  initialData?: ProcessedLandingPageData;
  children: ReactNode;
}

export function LandingPageInitialDataProvider({
  initialData,
  children,
}: LandingPageInitialDataProviderProps) {
  return (
    <LandingPageInitialDataContext.Provider value={initialData}>
      {children}
    </LandingPageInitialDataContext.Provider>
  );
}

export function useLandingPageInitialData(): ProcessedLandingPageData | undefined {
  return useContext(LandingPageInitialDataContext);
}

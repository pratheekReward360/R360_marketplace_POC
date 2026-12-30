"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import StatusModal, { StatusModalConfig } from "@/components/StatusModal";

interface StatusModalContextValue {
  showStatusModal: (config: StatusModalConfig) => void;
  closeStatusModal: () => void;
}

const StatusModalContext = createContext<StatusModalContextValue | null>(null);

export function useStatusModal(): StatusModalContextValue {
  const ctx = useContext(StatusModalContext);
  if (!ctx) {
    // Return a no-op version so it's safe to call outside the provider (e.g., during SSR)
    return {
      showStatusModal: () => {},
      closeStatusModal: () => {},
    };
  }
  return ctx;
}

// Global reference for imperative usage (from lib/toast.ts)
let globalShowStatusModal: ((config: StatusModalConfig) => void) | null = null;
let globalCloseStatusModal: (() => void) | null = null;

export function getGlobalStatusModal() {
  return {
    show: globalShowStatusModal,
    close: globalCloseStatusModal,
  };
}

export function StatusModalProvider({ children }: { children: React.ReactNode }) {
  const [modalConfig, setModalConfig] = useState<StatusModalConfig | null>(null);

  const showStatusModal = useCallback((config: StatusModalConfig) => {
    setModalConfig(config);
  }, []);

  const closeStatusModal = useCallback(() => {
    setModalConfig(null);
  }, []);

  // Register global references
  React.useEffect(() => {
    globalShowStatusModal = showStatusModal;
    globalCloseStatusModal = closeStatusModal;

    return () => {
      globalShowStatusModal = null;
      globalCloseStatusModal = null;
    };
  }, [showStatusModal, closeStatusModal]);

  return (
    <StatusModalContext.Provider value={{ showStatusModal, closeStatusModal }}>
      {children}
      <StatusModal config={modalConfig} onClose={closeStatusModal} />
    </StatusModalContext.Provider>
  );
}

export type {
  StatusModalConfig,
  StatusModalVariant,
  StatusModalButton,
  StatusModalDisplay,
} from "@/components/StatusModal";

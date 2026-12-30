"use client";

import { ReactElement, ReactNode, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { QueryStaleTime } from "@/lib/constants";
import { handleError } from "@/lib/errorHandler";
import { AxiosError } from "axios";

interface ReactQueryProviderProps {
  children: ReactNode;
}

function ReactQueryProvider({ children }: ReactQueryProviderProps): ReactElement {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: QueryStaleTime.FIVE_MINUTES,
            retry: (failureCount, error) => {
              // Don't retry on 4xx errors
              if (error && typeof error === "object") {
                const err = error as AxiosError;

                const status = err.response?.status;
                if (status && status >= 400 && status < 500) {
                  return false;
                }
              }
              return failureCount < 2;
            },
          },
          mutations: {
            onError: async (error) => {
              await handleError(error, {
                source: "react-query-mutation",
                queryClient: true,
              });
            },
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}

      {process.env.NODE_ENV === "development" ? <ReactQueryDevtools initialIsOpen={false} /> : null}
    </QueryClientProvider>
  );
}

export default ReactQueryProvider;

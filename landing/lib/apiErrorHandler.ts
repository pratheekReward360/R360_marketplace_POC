/**
 * API Route Error Handler
 * Utility for handling errors in Next.js API routes
 */

import { NextResponse } from "next/server";
import { handleError, ErrorType } from "./errorHandler";

/**
 * Handle API route errors and return appropriate response
 */
export async function handleApiError(
  error: unknown,
  context?: Record<string, unknown>
): Promise<NextResponse> {
  const errorInfo = await handleError(error, {
    ...context,
    source: "api-route",
  });

  // Determine status code
  let statusCode = 500;
  if (errorInfo.statusCode) {
    statusCode = errorInfo.statusCode;
  } else if (errorInfo.type === ErrorType.NOT_FOUND) {
    statusCode = 404;
  } else if (errorInfo.type === ErrorType.UNAUTHORIZED) {
    statusCode = 401;
  } else if (errorInfo.type === ErrorType.FORBIDDEN) {
    statusCode = 403;
  } else if (errorInfo.type === ErrorType.VALIDATION_ERROR) {
    statusCode = 400;
  } else if (errorInfo.type === ErrorType.NETWORK_ERROR) {
    statusCode = 503;
  }

  // Return appropriate error response
  return NextResponse.json(
    {
      error: errorInfo.message,
      type: errorInfo.type,
      ...(process.env.NODE_ENV === "development" && {
        details: error instanceof Error ? error.message : String(error),
      }),
    },
    { status: statusCode }
  );
}

/**
 * Wrapper for API route handlers with error handling
 */
export function withErrorHandler<T extends unknown[]>(
  handler: (...args: T) => Promise<NextResponse>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleApiError(error, {
        handler: handler.name,
      });
    }
  };
}

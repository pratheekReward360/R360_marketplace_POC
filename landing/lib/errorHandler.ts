/**
 * Error Handler Utilities
 * Provides utilities for handling and categorizing different types of errors
 */

import { AxiosError } from "axios";
import { errorLogger, ErrorCategory, ErrorSeverity } from "./errorLogger";

export enum ErrorType {
  NOT_FOUND = "NOT_FOUND",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  SERVER_ERROR = "SERVER_ERROR",
  NETWORK_ERROR = "NETWORK_ERROR",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  UNKNOWN_ERROR = "UNKNOWN_ERROR",
}

export interface ErrorInfo {
  type: ErrorType;
  statusCode?: number;
  message: string;
  shouldShowErrorPage: boolean;
  shouldShowNotFound: boolean;
  severity: ErrorSeverity;
  category: ErrorCategory;
  shouldShowDetailsToUser?: boolean;
}

/**
 * Determine error type from error object
 */
export function getErrorType(error: unknown): ErrorInfo {
  if (error instanceof AxiosError) {
    const status = error.response?.status;
    const statusText = error.response?.statusText || error.message;

    switch (status) {
      case 404:
        return {
          type: ErrorType.NOT_FOUND,
          statusCode: 404,
          message: statusText || "Resource not found",
          shouldShowErrorPage: false,
          shouldShowNotFound: true,
          severity: ErrorSeverity.LOW,
          category: ErrorCategory.API,
        };

      case 401:
        return {
          type: ErrorType.UNAUTHORIZED,
          statusCode: 401,
          message: statusText || "Unauthorized",
          shouldShowErrorPage: false,
          shouldShowNotFound: false,
          severity: ErrorSeverity.MEDIUM,
          category: ErrorCategory.AUTH,
        };

      case 403:
        return {
          type: ErrorType.FORBIDDEN,
          statusCode: 403,
          message: statusText || "Forbidden",
          shouldShowErrorPage: false,
          shouldShowNotFound: false,
          severity: ErrorSeverity.MEDIUM,
          category: ErrorCategory.AUTH,
        };

      case 400:
      case 422:
        return {
          type: ErrorType.VALIDATION_ERROR,
          statusCode: status,
          message: statusText || "Validation error",
          shouldShowErrorPage: false,
          shouldShowNotFound: false,
          severity: ErrorSeverity.LOW,
          category: ErrorCategory.VALIDATION,
        };

      case 500:
      case 502:
      case 503:
      case 504:
        return {
          type: ErrorType.SERVER_ERROR,
          statusCode: status,
          message: statusText || "Server error",
          shouldShowErrorPage: true,
          shouldShowNotFound: false,
          severity: ErrorSeverity.HIGH,
          category: ErrorCategory.API,
        };

      default:
        if (!error.response) {
          // Network error
          return {
            type: ErrorType.NETWORK_ERROR,
            message: "Network error - please check your connection",
            shouldShowErrorPage: false,
            shouldShowNotFound: false,
            severity: ErrorSeverity.MEDIUM,
            category: ErrorCategory.NETWORK,
          };
        }

        return {
          type: ErrorType.UNKNOWN_ERROR,
          statusCode: status,
          message: statusText || "An error occurred",
          shouldShowErrorPage: status ? status >= 500 : true,
          shouldShowNotFound: false,
          severity: ErrorSeverity.MEDIUM,
          category: ErrorCategory.API,
        };
    }
  }

  // Handle standard Error objects
  if (error instanceof Error) {
    if (error.message.includes("404") || error.message.includes("not found")) {
      return {
        type: ErrorType.NOT_FOUND,
        message: error.message,
        shouldShowErrorPage: false,
        shouldShowNotFound: true,
        severity: ErrorSeverity.LOW,
        category: ErrorCategory.RUNTIME,
      };
    }

    if (error.message.includes("network") || error.message.includes("fetch")) {
      return {
        type: ErrorType.NETWORK_ERROR,
        message: error.message,
        shouldShowErrorPage: false,
        shouldShowNotFound: false,
        severity: ErrorSeverity.MEDIUM,
        category: ErrorCategory.NETWORK,
      };
    }

    return {
      type: ErrorType.UNKNOWN_ERROR,
      message: error.message,
      shouldShowErrorPage: true,
      shouldShowNotFound: false,
      severity: ErrorSeverity.CRITICAL,
      category: ErrorCategory.RUNTIME,
    };
  }

  // Unknown error type
  return {
    type: ErrorType.UNKNOWN_ERROR,
    message: "An unexpected error occurred",
    shouldShowErrorPage: true,
    shouldShowNotFound: false,
    severity: ErrorSeverity.MEDIUM,
    category: ErrorCategory.UNKNOWN,
  };
}

/**
 * Handle error with logging and return error info
 */
export async function handleError(
  error: unknown,
  context?: Record<string, unknown>
): Promise<ErrorInfo> {
  const errorInfo = getErrorType(error);

  // Log the error
  await errorLogger.log(error, {
    severity: errorInfo.severity,
    category: errorInfo.category,
    context: {
      ...context,
      errorType: errorInfo.type,
      statusCode: errorInfo.statusCode,
    },
  });

  return {
    ...errorInfo,
    shouldShowDetailsToUser: errorLogger.getShouldShowErrorDetailsToUser(),
  };
}

/**
 * Check if error should trigger error page
 */
export function shouldShowErrorPage(error: unknown): boolean {
  const errorInfo = getErrorType(error);
  return errorInfo.shouldShowErrorPage;
}

/**
 * Check if error should trigger not found page
 */
export function shouldShowNotFound(error: unknown): boolean {
  const errorInfo = getErrorType(error);
  return errorInfo.shouldShowNotFound;
}

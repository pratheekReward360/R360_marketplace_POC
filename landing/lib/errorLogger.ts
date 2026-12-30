/**
 * Configurable Error Logger
 * Logs errors based on environment configuration
 * Supports third-party loggers
 */

export enum ErrorSeverity {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export enum ErrorCategory {
  API = "api",
  RUNTIME = "runtime",
  NETWORK = "network",
  VALIDATION = "validation",
  AUTH = "auth",
  UNKNOWN = "unknown",
}

export enum LogLevel {
  INFO = "info",
  WARN = "warn",
  ERROR = "error",
}

export interface ErrorLog {
  message: string;
  error: Error | unknown;
  severity: ErrorSeverity;
  category: ErrorCategory;
  context?: Record<string, unknown>;
  timestamp: string;
  userAgent?: string;
  url?: string;
  userId?: string;
  stack?: string;
  digest?: string;
  level?: LogLevel;
}

/**
 * Third-party logger interface
 * Implement this interface to integrate with services
 */
export interface ThirdPartyLogger {
  init?(): void | Promise<void>;
  logError(log: ErrorLog): void | Promise<void>;
  logInfo?(message: string, context?: Record<string, unknown>): void | Promise<void>;
  setUser?(userId: string, userData?: Record<string, unknown>): void | Promise<void>;
  clearUser?(): void | Promise<void>;
}

class ErrorLogger {
  private enabled: boolean;
  private logToConsole: boolean;
  private logToServer: boolean;
  private serverEndpoint?: string;
  private logLevel: LogLevel;
  private minSeverity: ErrorSeverity;
  private showErrorDetailsToUser: boolean;
  private thirdPartyLogger?: ThirdPartyLogger;
  private environment: string;

  constructor() {
    this.environment = process.env.NODE_ENV || "development";

    this.enabled = process.env.NEXT_PUBLIC_ERROR_LOGGING_ENABLED !== "false"; // Default true
    this.logToConsole = process.env.NEXT_PUBLIC_ERROR_LOGGING_CONSOLE !== "false"; // Default true
    this.logToServer = process.env.NEXT_PUBLIC_ERROR_LOGGING_SERVER === "true";
    this.serverEndpoint = process.env.NEXT_PUBLIC_ERROR_LOGGING_ENDPOINT;

    const envLogLevel = process.env.NEXT_PUBLIC_ERROR_LOGGING_LEVEL as LogLevel;
    if (envLogLevel && Object.values(LogLevel).includes(envLogLevel)) {
      this.logLevel = envLogLevel;
    } else {
      this.logLevel = this.environment === "production" ? LogLevel.ERROR : LogLevel.INFO;
    }

    const envSeverity = process.env.NEXT_PUBLIC_ERROR_LOGGING_SEVERITY as ErrorSeverity;
    if (envSeverity && Object.values(ErrorSeverity).includes(envSeverity)) {
      this.minSeverity = envSeverity;
    } else {
      this.minSeverity = this.environment === "production" ? ErrorSeverity.HIGH : ErrorSeverity.LOW;
    }

    const envShowDetails = process.env.NEXT_PUBLIC_ERROR_SHOW_DETAILS_TO_USER;
    if (envShowDetails !== undefined) {
      this.showErrorDetailsToUser = envShowDetails === "true";
    } else {
      this.showErrorDetailsToUser = this.environment === "development";
    }

    this.initializeThirdPartyLogger();
  }

  /**
   * Initialize third-party logger
   * Third-party loggers should be set using setThirdPartyLogger() method
   */
  private initializeThirdPartyLogger(): void {
    const thirdPartyLoggerType = process.env.NEXT_PUBLIC_ERROR_THIRD_PARTY_LOGGER;

    if (!thirdPartyLoggerType || thirdPartyLoggerType === "none") {
      return;
    }
  }

  /**
   * Set a custom third-party logger
   * Call this method to integrate custom loggers
   */
  setThirdPartyLogger(logger: ThirdPartyLogger): void {
    this.thirdPartyLogger = logger;
    if (logger.init) {
      try {
        logger.init();
      } catch (error) {}
    }
  }

  /**
   * Check if error should be logged based on log level and severity
   */
  private shouldLog(severity: ErrorSeverity, level: LogLevel = LogLevel.ERROR): boolean {
    if (!this.enabled) return false;

    const logLevels = {
      [LogLevel.INFO]: 1,
      [LogLevel.WARN]: 2,
      [LogLevel.ERROR]: 3,
    };

    if (logLevels[level] < logLevels[this.logLevel]) {
      return false;
    }

    const severityLevels = {
      [ErrorSeverity.LOW]: 1,
      [ErrorSeverity.MEDIUM]: 2,
      [ErrorSeverity.HIGH]: 3,
      [ErrorSeverity.CRITICAL]: 4,
    };

    return severityLevels[severity] >= severityLevels[this.minSeverity];
  }

  /**
   * Determine log level from severity
   */
  private getLogLevel(severity: ErrorSeverity): LogLevel {
    switch (severity) {
      case ErrorSeverity.CRITICAL:
      case ErrorSeverity.HIGH:
        return LogLevel.ERROR;
      case ErrorSeverity.MEDIUM:
        return LogLevel.WARN;
      default:
        return LogLevel.INFO;
    }
  }

  /**
   * Get error message from error object
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === "string") {
      return error;
    }
    if (error && typeof error === "object" && "message" in error) {
      return String(error.message);
    }
    return "Unknown error occurred";
  }

  /**
   * Get stack trace from error object
   */
  private getStackTrace(error: unknown): string | undefined {
    if (error instanceof Error) {
      return error.stack;
    }
    return undefined;
  }

  /**
   * Get user ID from storage or context
   */
  private getUserId(): string | undefined {
    if (typeof window === "undefined") return undefined;

    try {
      // Try to get user ID from localStorage or cookies
      const authCookie = document.cookie.split("; ").find((row) => row.startsWith("auth="));
      // You can extend this to parse actual user ID from auth token
      return authCookie ? "authenticated" : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Log error to console
   */
  private logToConsoleMethod(log: ErrorLog): void {
    if (!this.logToConsole) return;

    const logMessage = `[${log.severity.toUpperCase()}] [${log.category}] ${log.message}`;
    const logData = {
      ...log,
      error:
        log.error instanceof Error
          ? {
              name: log.error.name,
              message: log.error.message,
              stack: log.error.stack,
            }
          : log.error,
    };

    switch (log.level || this.getLogLevel(log.severity)) {
      case LogLevel.ERROR:
        break;
      case LogLevel.WARN:
        break;
      default:
    }
  }

  /**
   * Log error to server endpoint
   */
  private async logToServerMethod(log: ErrorLog): Promise<void> {
    if (!this.logToServer || !this.serverEndpoint) return;

    try {
      await fetch(this.serverEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(log),
      });
    } catch (err) {}
  }

  /**
   * Log to third-party service
   */
  private async logToThirdParty(log: ErrorLog): Promise<void> {
    if (!this.thirdPartyLogger) return;

    try {
      await this.thirdPartyLogger.logError(log);
    } catch (err) {}
  }

  /**
   * Main log method
   */
  async log(
    error: unknown,
    options: {
      severity?: ErrorSeverity;
      category?: ErrorCategory;
      context?: Record<string, unknown>;
      message?: string;
      digest?: string;
      level?: LogLevel;
    } = {}
  ): Promise<void> {
    const {
      severity = ErrorSeverity.MEDIUM,
      category = ErrorCategory.UNKNOWN,
      context = {},
      message,
      digest,
      level,
    } = options;

    const logLevel = level || this.getLogLevel(severity);

    if (!this.shouldLog(severity, logLevel)) return;

    const errorMessage = message || this.getErrorMessage(error);
    const stack = this.getStackTrace(error);

    const log: ErrorLog = {
      message: errorMessage,
      error,
      severity,
      category,
      context: {
        ...context,
        environment: this.environment,
        basePath: process.env.NEXT_PUBLIC_BASE_PATH,
      },
      timestamp: new Date().toISOString(),
      userAgent: typeof window !== "undefined" ? window.navigator.userAgent : undefined,
      url: typeof window !== "undefined" ? window.location.href : undefined,
      userId: this.getUserId(),
      stack,
      digest,
      level: logLevel,
    };

    this.logToConsoleMethod(log);

    if (this.logToServer) {
      this.logToServerMethod(log).catch(() => {});
    }

    if (this.thirdPartyLogger) {
      this.logToThirdParty(log).catch(() => {});
    }
  }

  /**
   * Log info message
   */
  async logInfo(message: string, context?: Record<string, unknown>): Promise<void> {
    if (!this.shouldLog(ErrorSeverity.LOW, LogLevel.INFO)) return;

    if (this.logToConsole) {
    }

    if (this.thirdPartyLogger?.logInfo) {
      try {
        await this.thirdPartyLogger.logInfo(message, context);
      } catch (err) {}
    }
  }

  /**
   * Check if error details should be shown to users
   */
  getShouldShowErrorDetailsToUser(): boolean {
    return this.showErrorDetailsToUser;
  }

  /**
   * Get current environment
   */
  getEnvironment(): string {
    return this.environment;
  }

  /**
   * Convenience methods for different error types
   */
  async logApiError(error: unknown, context?: Record<string, unknown>): Promise<void> {
    await this.log(error, {
      severity: ErrorSeverity.HIGH,
      category: ErrorCategory.API,
      context,
    });
  }

  async logRuntimeError(error: unknown, context?: Record<string, unknown>): Promise<void> {
    await this.log(error, {
      severity: ErrorSeverity.CRITICAL,
      category: ErrorCategory.RUNTIME,
      context,
    });
  }

  async logNetworkError(error: unknown, context?: Record<string, unknown>): Promise<void> {
    await this.log(error, {
      severity: ErrorSeverity.MEDIUM,
      category: ErrorCategory.NETWORK,
      context,
    });
  }

  async logAuthError(error: unknown, context?: Record<string, unknown>): Promise<void> {
    await this.log(error, {
      severity: ErrorSeverity.MEDIUM,
      category: ErrorCategory.AUTH,
      context,
    });
  }

  async logValidationError(error: unknown, context?: Record<string, unknown>): Promise<void> {
    await this.log(error, {
      severity: ErrorSeverity.LOW,
      category: ErrorCategory.VALIDATION,
      context,
    });
  }
}

// Export singleton instance
export const errorLogger = new ErrorLogger();

# Error Logging System Documentation

## Overview

The error logging system provides comprehensive, configurable error handling and logging across the application. It supports environment-based configuration, multiple logging destinations, and third-party logger integration.

## Features

- **Environment-based configuration**: Different settings for development and production
- **Multiple log levels**: Info, Warn, Error
- **Severity-based filtering**: Low, Medium, High, Critical
- **Multiple logging destinations**: Console, Server endpoint, Third-party services
- **User visibility control**: Show/hide error details based on environment
- **Third-party logger support**: Easy integration with third party

## Configuration

All configuration is done through environment variables in your `.env` file.

### Basic Configuration

```env
# Enable/disable error logging (default: true)
NEXT_PUBLIC_ERROR_LOGGING_ENABLED=true

# Log to console (default: true)
NEXT_PUBLIC_ERROR_LOGGING_CONSOLE=true

# Log to server endpoint (default: false)
NEXT_PUBLIC_ERROR_LOGGING_SERVER=false
NEXT_PUBLIC_ERROR_LOGGING_ENDPOINT=https://your-logging-endpoint.com/api/errors
```

### Log Levels

Control what gets logged based on log level:

- `info`: Log everything (info, warnings, errors) - **Recommended for development**
- `warn`: Log warnings and errors only
- `error`: Log only errors - **Recommended for production**

```env
# Auto-detects based on NODE_ENV if not set
# development = info, production = error
NEXT_PUBLIC_ERROR_LOGGING_LEVEL=info
```

### Severity Levels

Control what gets logged based on error severity:

- `low`: Log all errors (validation errors, etc.)
- `medium`: Log medium and above (network errors, auth errors)
- `high`: Log high and critical only (API errors, server errors)
- `critical`: Log only critical errors (runtime errors)

```env
# Auto-detects based on NODE_ENV if not set
# development = low, production = high
NEXT_PUBLIC_ERROR_LOGGING_SEVERITY=low
```

### User Visibility

Control whether error details are shown to users:

```env
# Auto-detects based on NODE_ENV if not set
# development = true, production = false
NEXT_PUBLIC_ERROR_SHOW_DETAILS_TO_USER=true
```

**Development**: Users see detailed error information (type, message, stack trace)
**Production**: Users see generic error messages only

## Environment-Specific Examples

### Development Environment

```env
NEXT_PUBLIC_ERROR_LOGGING_ENABLED=true
NEXT_PUBLIC_ERROR_LOGGING_CONSOLE=true
NEXT_PUBLIC_ERROR_LOGGING_LEVEL=info
NEXT_PUBLIC_ERROR_LOGGING_SEVERITY=low
NEXT_PUBLIC_ERROR_SHOW_DETAILS_TO_USER=true
NEXT_PUBLIC_ERROR_THIRD_PARTY_LOGGER=none
```

**Result**: All errors and info logged to console, detailed errors shown to users

### Production Environment

```env
NEXT_PUBLIC_ERROR_LOGGING_ENABLED=true
NEXT_PUBLIC_ERROR_LOGGING_CONSOLE=false
NEXT_PUBLIC_ERROR_LOGGING_LEVEL=error
NEXT_PUBLIC_ERROR_LOGGING_SEVERITY=high
NEXT_PUBLIC_ERROR_SHOW_DETAILS_TO_USER=false
NEXT_PUBLIC_ERROR_THIRD_PARTY_LOGGER=sentry
```

**Result**: Only high/critical errors logged to Sentry, generic messages shown to users

## Usage Examples

### Basic Error Logging

```typescript
import { errorLogger } from "@/lib/errorLogger";

try {
  // Your code
} catch (error) {
  await errorLogger.log(error, {
    severity: ErrorSeverity.HIGH,
    category: ErrorCategory.API,
    context: { endpoint: "/api/users" },
  });
}
```

### Convenience Methods

```typescript
import { errorLogger } from "@/lib/errorLogger";

// Log API errors
await errorLogger.logApiError(error, { endpoint: "/api/users" });

// Log runtime errors
await errorLogger.logRuntimeError(error, { component: "UserProfile" });

// Log network errors
await errorLogger.logNetworkError(error, { url: "https://api.example.com" });

// Log auth errors
await errorLogger.logAuthError(error, { action: "login" });

// Log validation errors
await errorLogger.logValidationError(error, { field: "email" });

// Log info messages
await errorLogger.logInfo("User logged in", { userId: "123" });
```

### Using Error Handler

```typescript
import { handleError } from "@/lib/errorHandler";

try {
  // Your code
} catch (error) {
  const errorInfo = await handleError(error, {
    component: "UserProfile",
    action: "fetchUser",
  });

  if (errorInfo.shouldShowErrorPage) {
    // Show error page
  } else if (errorInfo.shouldShowNotFound) {
    // Show not found page
  }
}
```

## Error Types and Handling

The system automatically categorizes errors:

- **404 Errors**: Shows not-found page, logged as LOW severity
- **401/403 Errors**: Handled by auth system, logged as MEDIUM severity
- **500 Errors**: Shows error page, logged as HIGH severity
- **Network Errors**: Shows generic message, logged as MEDIUM severity
- **Runtime Errors**: Shows error page, logged as CRITICAL severity

## Best Practices

1. **Development**: Enable all logging to catch issues early
2. **Production**: Only log errors, hide details from users
3. **Use third-party loggers**: For production error tracking
4. **Add context**: Always provide context when logging errors
5. **Don't log sensitive data**: Avoid logging passwords, tokens, etc.

## Troubleshooting

### Errors not being logged

1. Check `NEXT_PUBLIC_ERROR_LOGGING_ENABLED` is `true`
2. Verify log level and severity settings
3. Check console for logger initialization errors

### Too many logs in production

1. Set `NEXT_PUBLIC_ERROR_LOGGING_LEVEL=error`
2. Set `NEXT_PUBLIC_ERROR_LOGGING_SEVERITY=high`
3. Disable console logging: `NEXT_PUBLIC_ERROR_LOGGING_CONSOLE=false`

### Third-party logger not working

1. Verify logger is initialized: `errorLogger.setThirdPartyLogger(logger)`
2. Check environment variables are set correctly
3. Verify logger implementation matches `ThirdPartyLogger` interface

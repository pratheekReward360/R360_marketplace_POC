export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { loadServerConfig } = await import("@/lib/serverConfig");
  await loadServerConfig();

  const { installConsoleFileLogging, ensureMiddlewareLogFile } = await import(
    "@/lib/middlewareFileLogger"
  );
  await ensureMiddlewareLogFile().catch(() => {
    // Directory may be missing or not writable yet; console patch still installs.
  });
  installConsoleFileLogging();
}

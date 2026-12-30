/** Runs once when the server starts: products are loaded before the first visitor asks. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { orchestrator } = await import('@edge/orchestrator');
  // A failed load is in the log and is tried again when a page asks.
  void orchestrator().warm().catch(() => {});
}

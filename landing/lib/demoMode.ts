/**
 * With no LMS back end configured, the landing page runs on the demo content in
 * `common/demo/landingPageDemo.ts`. Set LMS_API_BASE_URL (see env.example) to use the real one.
 */
export function isDemoMode(): boolean {
  return !process.env.LMS_API_BASE_URL;
}

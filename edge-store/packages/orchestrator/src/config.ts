import * as z from 'zod';

const Medusa = z.object({
  /** Where Medusa runs, e.g. http://localhost:9000 */
  url: z.url({ protocol: /^https?$/ }),
  /** Decides which sales channel's products are shown. */
  publishableKey: z.string().min(1),
  /** The region prices are read for. Left out: the first region that sells in rupees. */
  regionId: z.string().min(1).optional(),
});
export type MedusaConfig = z.infer<typeof Medusa>;
export type Config = { backend: 'demo' } | { backend: 'medusa'; medusa: MedusaConfig };

const NAMES: Record<string, string> = { url: 'MEDUSA_URL', publishableKey: 'MEDUSA_PUBLISHABLE_KEY', regionId: 'MEDUSA_REGION_ID' };

/** Reads the settings once and stops with a plain message when one is missing, instead of failing on a page later. */
export function readConfig(env: Record<string, string | undefined>): Config {
  const backend = env.STORE_BACKEND || 'demo';
  if (backend === 'demo') return { backend };
  if (backend !== 'medusa') throw new Error(`STORE_BACKEND must be "demo" or "medusa", not "${backend}".`);
  const medusa = Medusa.safeParse({ url: env.MEDUSA_URL, publishableKey: env.MEDUSA_PUBLISHABLE_KEY, regionId: env.MEDUSA_REGION_ID || undefined });
  if (!medusa.success) throw new Error(`STORE_BACKEND=medusa needs a valid ${medusa.error.issues.map((i) => NAMES[String(i.path[0])]).join(', ')}.`);
  return { backend, medusa: medusa.data };
}

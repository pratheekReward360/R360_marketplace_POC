import type { SimplifiedCategory } from "@/common/cmsEntities/landingPageEntities";

/**
 * The new platforms offered on the landing page. Each is its own app, served on this same site
 * through the rewrites in next.config.ts, so it opens with a full page load, not a router push.
 * Edge Rewards 3.0 is not offered here for now; it still runs at /EdgeRewards3.0.
 */
export const POC_PLATFORMS: SimplifiedCategory[] = [
  {
    id: 9001,
    label: "EdgeStore",
    link: "/EdgeStore",
    imageUrl: "/assets/poc/edge-store.svg",
  },
];

export function getPocPlatform(link: string): SimplifiedCategory | undefined {
  return POC_PLATFORMS.find((platform) => platform.link === link);
}

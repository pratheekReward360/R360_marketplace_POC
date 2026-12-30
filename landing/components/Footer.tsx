"use client";

import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { useContent } from "@/Provider/ContentProvider";
import { useGetLandingPageData } from "@/apis/cms/cmsApis";
import { properPath } from "@/lib/pathUtils";
import { useTravelEdgeRedirection } from "@/hooks/useTravelEdgeRedirection";

interface FooterLink {
  href: string;
  label: string;
  isExternal: boolean;
  id?: number | string;
}

interface CmsFooterNavLink {
  url: string | null;
  title: string | null;
}

interface CmsFooterLogo {
  logo: string | null;
  redirectionUrl: string | null;
}

interface CmsPoweredBy {
  logo?: string | null;
  text?: string | null;
}

interface CmsFooterQuickLink {
  id?: number;
  name?: string | null;
  hyperLink?: string | null;
}

interface CmsFooterSupport {
  links?: CmsFooterNavLink[];
  copyrightTextLink?: CmsFooterNavLink[];
  quickLinks?: CmsFooterQuickLink[];
  BankLogo?: CmsFooterLogo;
  OpenEdgeRewardLogo?: CmsFooterLogo;
  bankLogo?: CmsFooterLogo;
  openEdgeRewardLogo?: CmsFooterLogo;
  poweredBy?: CmsPoweredBy;
  copyrightText?: string | null;
}

// Helper to check if a link is external
function isExternalLink(url: string | null): boolean {
  if (!url) return false;
  return url.startsWith("http://") || url.startsWith("https://");
}

const Footer: React.FC = () => {
  const { t } = useContent();
  const { data: landingPageData } = useGetLandingPageData();
  const { redirectToTravelEdge, travelEdgeOverlay } = useTravelEdgeRedirection();

  const footerSupport = landingPageData?.footerSupport as CmsFooterSupport | undefined;
  const copyrightText = footerSupport?.copyrightText ?? t("footer", "copyright");
  const bankLogoUrl =
    footerSupport?.BankLogo?.logo ||
    footerSupport?.bankLogo?.logo ||
    properPath("/assets/Bank_logo_white.svg");
  const bankLogoRedirectUrl =
    footerSupport?.BankLogo?.redirectionUrl || footerSupport?.bankLogo?.redirectionUrl || "/";
  const edgeRewardLogoUrl =
    footerSupport?.OpenEdgeRewardLogo?.logo ||
    footerSupport?.openEdgeRewardLogo?.logo ||
    properPath("/assets/openEdgeReward_white.svg");
  // Open Edge logo always links to portal home (header behavior); ignore CMS redirect if set to bank site
  const edgeRewardLogoRedirectUrl = "/";
  const poweredByText = footerSupport?.poweredBy?.text ?? t("footer", "poweredBy");
  const poweredByLogo = footerSupport?.poweredBy?.logo || properPath("/assets/reward360_logo.svg");

  const mapCmsLink = (link: CmsFooterNavLink, index: number): FooterLink => ({
    href: link.url || "/",
    label: link.title || "",
    isExternal: isExternalLink(link.url),
    id: link.url || index,
  });

  const mapCmsQuickLink = (link: CmsFooterQuickLink, index: number): FooterLink => ({
    href: link.hyperLink || "/",
    label: link.name || "",
    isExternal: isExternalLink(link.hyperLink || null),
    id: link.hyperLink || index,
  });

  const topFooterLinks = ((footerSupport?.links ?? []) as CmsFooterNavLink[])
    .filter((link): link is CmsFooterNavLink => Boolean(link?.title && link?.url))
    .map(mapCmsLink);

  const legacyTopFooterLinks = ((footerSupport?.quickLinks ?? []) as CmsFooterQuickLink[])
    .filter((link) => Boolean(link?.name && link?.hyperLink))
    .map(mapCmsQuickLink)
    .filter((link) => !link.label.toLowerCase().includes("copyright"));

  const resolvedTopFooterLinks = topFooterLinks.length > 0 ? topFooterLinks : legacyTopFooterLinks;

  const copyrightFooterLinks = ((footerSupport?.copyrightTextLink ?? []) as CmsFooterNavLink[])
    .filter((link): link is CmsFooterNavLink => Boolean(link?.title && link?.url))
    .map(mapCmsLink);

  const legacyCopyrightFooterLinks = ((footerSupport?.quickLinks ?? []) as CmsFooterQuickLink[])
    .filter((link) => Boolean(link?.name && link?.hyperLink))
    .map(mapCmsQuickLink)
    .filter(
      (link) =>
        link.label.toLowerCase().includes("privacy") ||
        link.label.toLowerCase().includes("term") ||
        link.label.toLowerCase().includes("condition")
    );

  const resolvedCopyrightFooterLinks =
    copyrightFooterLinks.length > 0 ? copyrightFooterLinks : legacyCopyrightFooterLinks;

  // Render link with proper external handling
  const renderLink = (link: FooterLink, className: string, key: string | number) => {
    // Generate ID based on link label
    const linkId = link.label
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    const linkIdAttr = `footer-${linkId}`;

    if (link.isExternal) {
      // Special handling for Travel EDGE link
      if (linkId.includes("travel-edge")) {
        return (
          <button
            key={key}
            id={linkIdAttr}
            type="button"
            className={`${className} text-left`}
            onClick={redirectToTravelEdge}
          >
            {link.label}
          </button>
        );
      }

      return (
        <a
          key={key}
          id={linkIdAttr}
          href={link.href}
          className={className}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.label}
        </a>
      );
    }
    return (
      <Link key={key} id={linkIdAttr} href={link.href} className={className}>
        {link.label}
      </Link>
    );
  };

  const renderLogo = (
    id: string,
    src: string,
    alt: string,
    width: number,
    height: number,
    href: string,
    className?: string
  ) => {
    const external = isExternalLink(href);
    const imageNode = (
      <Image id={id} src={src} alt={alt} width={width} height={height} className={className} />
    );

    if (!href) {
      return imageNode;
    }

    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {imageNode}
        </a>
      );
    }

    return <Link href={href}>{imageNode}</Link>;
  };

  return (
    <>
      {travelEdgeOverlay}
      <footer id="app-footer" className="bg-[#A11450] text-white text-sm w-full h-auto">
        {/* Top Section */}
        <div className="w-full max-w-[1440px] mx-auto px-4 md:px-[120px] pt-10 md:pt-10 pb-0">
          {/* Desktop Layout */}
          <div className="hidden md:flex flex-row items-center justify-between h-[28px]">
            {/* Left: Logos */}
            <div className="flex items-center gap-3">
              {renderLogo(
                "axis-bank-logo-footer",
                bankLogoUrl,
                t("footer", "logos.axisBankAlt"),
                112,
                30,
                bankLogoRedirectUrl
              )}
              <span className="h-6 w-px bg-white opacity-40 mx-2" />
              {renderLogo(
                "edge-rewards-image-footer",
                edgeRewardLogoUrl,
                t("footer", "logos.edgeRewardsAlt"),
                120,
                18,
                edgeRewardLogoRedirectUrl,
                "h-[18px] w-auto"
              )}
            </div>
            {/* Right: Nav Links - Loop through top footer links from CMS */}
            <nav className="flex items-center gap-6">
              {resolvedTopFooterLinks.length > 0 ? (
                resolvedTopFooterLinks.map((link, index) =>
                  renderLink(link, "hover:underline font-normal", index)
                )
              ) : (
                <></>
              )}
            </nav>
          </div>

          {/* Mobile Layout */}
          <div className="flex md:hidden flex-col items-start">
            {/* Logos */}
            <div className="flex items-center gap-3">
              {renderLogo(
                "axis-bank-logo-footer-mobile",
                bankLogoUrl,
                t("footer", "logos.axisBankAlt"),
                112,
                30,
                bankLogoRedirectUrl
              )}
              <span className="h-6 w-px bg-white opacity-40 mx-1" />
              {renderLogo(
                "edge-rewards-image-footer-mobile",
                edgeRewardLogoUrl,
                t("footer", "logos.edgeRewardsAlt"),
                120,
                18,
                edgeRewardLogoRedirectUrl,
                "h-[18px] w-auto"
              )}
            </div>

            {/* Divider after logos */}
            <div className="h-[1px] w-full bg-white/30 mt-6" />

            {/* Navigation Links - Loop through top footer links from CMS */}
            <nav className="flex flex-col items-start gap-0 mt-4 w-full">
              {resolvedTopFooterLinks.length > 0 ? (
                resolvedTopFooterLinks.map((link, index) =>
                  renderLink(
                    link,
                    "block w-full text-left hover:underline font-normal text-lg py-3",
                    `mobile-${index}`
                  )
                )
              ) : (
                <></>
              )}
            </nav>
          </div>
          {/* Divider */}
          <div className="h-[1px] bg-white/30 mt-6 md:mt-10" />

          {/* Bottom Section */}
          <div className="pt-6 md:pt-6 pb-6 md:pb-10 text-xs">
            {/* Desktop Layout */}
            <div className="hidden md:flex flex-row items-center justify-between">
              {/* Left: Copyright & Looped Links */}
              <div className="flex items-center gap-4">
                <span className="opacity-80">{copyrightText}</span>
                {/* Loop through copyright-specific CMS links for bottom section */}
                {copyrightFooterLinks.length > 0 &&
                  copyrightFooterLinks.map((link, index) =>
                    renderLink(link, "hover:underline font-semibold", `bottom-${index}`)
                  )}
              </div>
              {/* Right: Powered by */}
              <div className="flex items-center gap-2 opacity-80">
                <span>{poweredByText}</span>
                <Image
                  src={poweredByLogo}
                  alt={poweredByText}
                  width={20}
                  height={20}
                  className="h-[18px] w-auto"
                />
              </div>
            </div>

            {/* Mobile Layout */}
            <div className="flex md:hidden flex-col items-center text-center space-y-6">
              {/* Looped copyright links */}
              <div className="flex flex-wrap justify-center gap-4 text-base font-semibold">
                {copyrightFooterLinks.length > 0 &&
                  copyrightFooterLinks.map((link, index) =>
                    renderLink(link, "hover:underline", `mobile-bottom-${index}`)
                  )}
              </div>

              {/* Copyright */}
              <div className="opacity-80 text-sm">{copyrightText}</div>

              {/* Powered by */}
              <div className="flex items-center gap-2 opacity-80 text-sm">
                <span>{poweredByText}</span>
                <Image
                  src={poweredByLogo}
                  alt={poweredByText}
                  width={22}
                  height={22}
                  className="h-[20px] w-auto"
                />
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};

export default Footer;

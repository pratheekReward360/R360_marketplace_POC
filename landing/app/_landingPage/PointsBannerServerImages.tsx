import Image from "next/image";

interface PointsBannerServerImagesProps {
  desktopBannerSrc?: string;
  mobileBannerSrc?: string;
  desktopAlt?: string;
  mobileAlt?: string;
}

export default function PointsBannerServerImages({
  desktopBannerSrc,
  mobileBannerSrc,
  desktopAlt = "Points Background",
  mobileAlt = "Points Background Mobile",
}: PointsBannerServerImagesProps) {
  return (
    <>
      {desktopBannerSrc ? (
        <Image
          src={desktopBannerSrc}
          alt={desktopAlt}
          fill
          className="hidden md:block object-fit z-0 rounded-[16px]"
          priority
          fetchPriority="high"
          sizes="(min-width: 768px) 1200px"
        />
      ) : null}
      {mobileBannerSrc ? (
        <Image
          src={mobileBannerSrc}
          alt={mobileAlt}
          fill
          className="block md:hidden object-cover min-h-[16rem]"
          priority
          fetchPriority="high"
          sizes="100vw"
        />
      ) : null}
    </>
  );
}

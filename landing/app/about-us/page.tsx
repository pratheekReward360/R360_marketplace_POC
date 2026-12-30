"use client";

import Link from "next/link";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { useContent } from "@/Provider/ContentProvider";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";

export default function AboutPage() {
  const { t, content } = useContent();
  const aboutUsContent = (content as any)["about-us"];
  const htmlValue =
    typeof aboutUsContent?.html_value === "string" ? aboutUsContent.html_value : null;

  if (htmlValue) {
    return (
      <div>
        <Breadcrumb
          items={[
            { label: t("about-us", "breadcrumb.home"), href: "/" },
            { label: t("about-us", "breadcrumb.aboutUs") },
          ]}
        />
        <main className="page-main-container px-5 md:px-0">
          <div
            className="about-us-content prose prose-foreground max-w-none"
            dangerouslySetInnerHTML={{ __html: htmlValue }}
          />
        </main>
        <ScrollToTopButton />
      </div>
    );
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("about-us", "breadcrumb.home"), href: "/" },
          { label: t("about-us", "breadcrumb.aboutUs") },
        ]}
      />

      {/* Main Content */}
      <main className="page-main-container space-y-12 px-5 md:px-0">
        {/* About Section */}
        <section>
          <h1 className="text-2xl md:text-4xl font-bold py-4">
            {t("about-us", "sections.about.title", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed mb-8">
            {t("about-us", "sections.about.description", {
              brand: t("about-us", "sections.about.brand"),
              points: t("about-us", "sections.about.points"),
            })}
          </p>
        </section>

        {/* Advantage Section */}
        <section>
          <h2 className="text-2xl font-bold mb-8">
            {t("about-us", "sections.advantage.title", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </h2>

          <div className="grid md:grid-cols-3 gap-6 mb-8">
            {/* Easy Earn Options Card */}
            <div className="bg-[#3B4A6B] text-white rounded-lg p-6">
              <div className="text-5xl font-bold mb-2">
                {t("about-us", "sections.advantage.cards.easyEarn.number")}
              </div>
              <p className="text-lg font-medium">
                {t("about-us", "sections.advantage.cards.easyEarn.text")}
              </p>
            </div>

            {/* Ways to Reward Card */}
            <div className="bg-[#B85450] text-white rounded-lg p-6">
              <div className="text-5xl font-bold mb-2">
                {t("about-us", "sections.advantage.cards.waysToReward.number")}
              </div>
              <p className="text-lg font-medium">
                {t("about-us", "sections.advantage.cards.waysToReward.text")}
              </p>
            </div>

            {/* Cool Features Card */}
            <div className="bg-[#6B4B73] text-white rounded-lg p-6">
              <div className="text-5xl font-bold mb-2">
                {t("about-us", "sections.advantage.cards.coolFeatures.number")}
              </div>
              <p className="text-lg font-medium">
                {t("about-us", "sections.advantage.cards.coolFeatures.text")}
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="font-bold mb-2">
                {t("about-us", "sections.advantage.earnPoints.title")}
              </h3>
              <p className="text-muted-foreground">
                {(() => {
                  const descRaw = t("about-us", "sections.advantage.earnPoints.description");
                  const desc = typeof descRaw === "string" ? descRaw : String(descRaw ?? "");
                  const parts = desc.split("{link}");
                  return (
                    <>
                      {parts[0]}
                      <Link href="#" className="text-primary underline">
                        {t("about-us", "sections.advantage.earnPoints.linkText")}
                      </Link>
                      {parts[1]}
                    </>
                  );
                })()}
              </p>
            </div>

            <div>
              <p className="mb-2">
                {t("about-us", "sections.advantage.eligibility.title", {
                  brand: t("about-us", "sections.about.brand"),
                })}
              </p>
              <p className="text-muted-foreground">
                {t("about-us", "sections.advantage.eligibility.description")}
              </p>
              <Link href="#" className="text-primary underline">
                {t("about-us", "sections.advantage.eligibility.linkText")}
              </Link>
            </div>

            <div>
              <h3 className="font-bold mb-4">
                {t("about-us", "sections.advantage.redemption.title")}
              </h3>

              <div className="ml-4 space-y-4">
                <div>
                  <h4 className="font-semibold">
                    {t("about-us", "sections.advantage.redemption.catalogue.title")}
                  </h4>
                  {t("about-us", "sections.advantage.redemption.catalogue.points").map(
                    (point: string, idx: number) => (
                      <p key={idx} className="text-muted-foreground ml-4">
                        {point}
                      </p>
                    )
                  )}
                </div>

                <div>
                  <h4 className="font-semibold">
                    {t("about-us", "sections.advantage.redemption.partnerDeals.title")}
                  </h4>
                  <p className="text-muted-foreground ml-4">
                    {t("about-us", "sections.advantage.redemption.partnerDeals.description", {
                      points: t("about-us", "sections.advantage.redemption.partnerDeals.points"),
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section>
          <h2 className="text-3xl font-bold mb-6">{t("about-us", "sections.howItWorks.title")}</h2>
          <h3 className="text-xl font-bold mb-8">
            {t("about-us", "sections.howItWorks.subtitle", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </h3>

          <div className="space-y-4 mb-8">
            {t("about-us", "sections.howItWorks.steps").map((step: any, idx: number) => (
              <div key={idx} className="flex items-center gap-3">
                <div className="w-3 h-3 bg-primary rounded-full"></div>
                <span className="font-bold text-primary">{step.label}</span>
                <span className="text-muted-foreground">{step.description}</span>
              </div>
            ))}
          </div>

          <div>
            <h3 className="text-xl font-bold mb-4">
              {t("about-us", "sections.howItWorks.features.title")}
            </h3>

            <div className="space-y-3">
              {t("about-us", "sections.howItWorks.features.items").map((item: any, idx: number) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                  <div>
                    <span className="font-bold">{item.title}</span>
                    <span className="text-muted-foreground ml-2">{item.description}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Awards Section */}
        <section>
          <h2 className="text-xl font-bold mb-6">
            {t("about-us", "sections.awards.title", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </h2>

          <p className="text-muted-foreground mb-6">
            {t("about-us", "sections.awards.description", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </p>

          <div className="space-y-3 mb-8">
            {t("about-us", "sections.awards.items").map((item: string, idx: number) => (
              <div key={idx} className="flex items-start gap-3">
                <div className="w-2 h-2 bg-primary rounded-full mt-2 flex-shrink-0"></div>
                <span className="text-muted-foreground">{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials Section */}
        <section>
          <h2 className="text-xl font-bold mb-8">
            {t("about-us", "sections.testimonials.title", {
              brand: t("about-us", "sections.about.brand"),
            })}
          </h2>

          <div className="space-y-6">
            {t("about-us", "sections.testimonials.items").map((testimonial: any, idx: number) => (
              <div key={idx} className="bg-card p-6 rounded-lg border">
                <p className="text-muted-foreground leading-relaxed mb-4">
                  {testimonial.text.replace("{brand}", t("about-us", "sections.about.brand"))}
                </p>
                <p className="font-semibold text-right">{testimonial.author}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <ScrollToTopButton />
    </div>
  );
}

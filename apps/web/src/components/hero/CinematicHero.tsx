import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import { Button } from "@rocksoul/ui/components/ui/button";
import { useLocale } from "../../i18n/locale";

export function CinematicHero() {
  const { t } = useLocale();
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="cinematic-hero" id="top">
      <MoonWitnessAssetImage
        className="cinematic-hero-art"
        pack="cinematic-hero"
        file="svg/observatory-night.svg"
        alt=""
        aria-hidden="true"
      />
      <MoonWitnessAssetImage
        className="cinematic-grid-texture"
        pack="texture-material"
        file="svg/data-matrix.svg"
        alt=""
        aria-hidden="true"
      />
      <div className="cinematic-scrim" />

      <div className="cinematic-content">
        <p className="mw-eyebrow">{t("heroEyebrow")}</p>
        <div className="hero-title-block">
          <strong>MFTL</strong>
          <h1>{t("heroTitle")}</h1>
        </div>
        <p className="hero-lede">{t("heroDescription")}</p>
        <div className="hero-actions">
          <Button onClick={() => scrollTo("explorer")}>{t("exploreArchive")}</Button>
          <Button variant="secondary" onClick={() => scrollTo("observatory")}>{t("openResearchDesk")}</Button>
        </div>
        <div className="hero-mantra">
          <em>{t("heroMantra")}</em>
          <span>{t("footerMethod")}</span>
        </div>
      </div>

      <div className="hero-signal">
        <MoonWitnessAssetImage pack="data-viz" file="charts/node-link-correlation.svg" alt="" aria-hidden="true" />
        <span>{t("heroSignal")}</span>
      </div>
    </section>
  );
}


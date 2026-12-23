import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";
import { useLocale } from "../../i18n/locale";

export function MethodStack() {
  const { t } = useLocale();
  const titles = t("methodLayers").split("|");
  const subtitles = t("methodSubtitles").split("|");
  const signals = t("methodSignals").split("|");

  return (
    <section className="method-band section" id="method">
      <div className="method-asset">
        <MoonWitnessAssetImage pack="editorial" file="svg/lunar-observatory.svg" alt="" aria-hidden="true" />
      </div>
      <div className="method-copy">
        <p className="mw-eyebrow">{t("methodEyebrow")}</p>
        <h2>{t("methodTitle")}</h2>
        <p>{t("methodDescription")}</p>
      </div>
      <div className="method-list">
        {titles.map((title, index) => (
          <div key={title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{title}</strong>
            <small>{signals[index]} · {subtitles[index]}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

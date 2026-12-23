import React, { useEffect, useState } from "react";
import { useLocale } from "../../i18n/locale";

const NAV_KEYS = [
  ["observatory", "navResearch"],
  ["matrix-focus", "navEvidence"],
  ["benchmark", "navBenchmark"],
  ["map", "navMap"],
  ["conspiracy", "navPerspectives"],
  ["explorer", "navArchive"],
  ["method", "navMethod"],
] as const;

export function SectionNav() {
  const [active, setActive] = useState<string>("observatory");
  const { t } = useLocale();

  useEffect(() => {
    const nodes = NAV_KEYS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-110px 0px -72% 0px", threshold: [0, 0.15, 0.4, 0.7] }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="section-rail" aria-label={t("sectionNavigation")}>
      <span className="section-rail-label">{t("searchSection")} /</span>
      <div>
        {NAV_KEYS.map(([id, key]) => (
          <a key={id} href={`#${id}`} className={active === id ? "is-active" : ""}>
            {t(key)}
          </a>
        ))}
      </div>
    </nav>
  );
}


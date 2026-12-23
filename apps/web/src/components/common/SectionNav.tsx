import React, { useEffect, useState } from "react";

const NAV_ITEMS = [
  ["observatory", "Meja Riset"],
  ["matrix-focus", "Bukti Berimbang"],
  ["benchmark", "Batas Cakupan"],
  ["map", "Peta Persebaran"],
  ["conspiracy", "Kajian Perspektif"],
  ["explorer", "Koleksi Narasi"],
  ["method", "Metodologi"],
] as const;

export function SectionNav() {
  const [active, setActive] = useState<string>("observatory");

  useEffect(() => {
    const nodes = NAV_ITEMS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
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
    <nav className="section-rail" aria-label="Navigasi Observatorium Riset">
      <span className="section-rail-label">TELUSURI /</span>
      <div>
        {NAV_ITEMS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className={active === id ? "is-active" : ""}>
            {label}
          </a>
        ))}
      </div>
    </nav>
  );
}


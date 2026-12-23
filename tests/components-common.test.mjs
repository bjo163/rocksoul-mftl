import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Common and Hero component files exist and adhere to asset rules", () => {
  const root = process.cwd();
  const files = [
    "apps/web/src/components/common/MetricBars.tsx",
    "apps/web/src/components/common/ObservatoryBars.tsx",
    "apps/web/src/components/common/SectionNav.tsx",
    "apps/web/src/components/common/ResearchDivider.tsx",
    "apps/web/src/components/hero/CinematicHero.tsx",
    "apps/web/src/components/hero/HeroMetrics.tsx",
  ];

  for (const file of files) {
    const fullPath = path.join(root, file);
    assert.ok(fs.existsSync(fullPath), `${file} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.doesNotMatch(content, /<img\b/i, `${file} must not use raw <img>`);
  }

  const heroContent = fs.readFileSync(path.join(root, "apps/web/src/components/hero/CinematicHero.tsx"), "utf8");
  assert.ok(heroContent.includes("MoonWitnessAssetImage"), "CinematicHero must use MoonWitnessAssetImage");
  assert.ok(heroContent.includes("observatory-night.svg"), "CinematicHero must link observatory-night.svg");

  const navContent = fs.readFileSync(path.join(root, "apps/web/src/components/common/SectionNav.tsx"), "utf8");
  for (const anchor of ["observatory", "matrix-focus", "benchmark", "map", "conspiracy", "explorer", "method"]) {
    assert.ok(navContent.includes(anchor), `SectionNav must include target ${anchor}`);
  }
});


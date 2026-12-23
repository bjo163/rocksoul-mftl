import React from "react";
import { Button, MoonWitnessAssetImage } from "@rocksoul/ui";

export function CinematicHero() {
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
        <p className="mw-eyebrow">SUMBER OTENTIK · PEMAHAMAN BERIMBANG</p>
        <div className="hero-title-block">
          <strong>MFTL</strong>
          <h1>
            OBSERVATORIUM TELAAH
            <br />
            NARASI PERADABAN
          </h1>
        </div>
        <p className="hero-lede">
          Penelitian terstruktur yang menelusuri kisah dari sumber otentik hingga keterkaitan bukti lintas zaman,
          budaya, naskah, dan perspektif komparatif yang saling melengkapi.
        </p>
        <div className="hero-actions">
          <Button onClick={() => scrollTo("explorer")}>Jelajahi Arsip →</Button>
          <Button variant="secondary" onClick={() => scrollTo("observatory")}>
            Buka Meja Riset
          </Button>
        </div>
        <div className="hero-mantra">
          <em>Kebenaran meninggalkan jejak yang jernih.</em>
          <span>TELISIK · DOKUMENTASIKAN · BANDINGKAN · PAHAMI SECARA SEIMBANG</span>
        </div>
      </div>

      <div className="hero-signal">
        <MoonWitnessAssetImage pack="data-viz" file="charts/node-link-correlation.svg" alt="" aria-hidden="true" />
        <span>
          RUANG LINTAS ZAMAN.
          <br />
          PERTANYAAN UNIVERSAL YANG SAMA.
        </span>
      </div>
    </section>
  );
}


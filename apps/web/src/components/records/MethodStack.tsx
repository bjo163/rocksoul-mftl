import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";

const METHOD_LAYERS = [
  {
    code: "01",
    title: "DESKRIPSI KISAH",
    subtitle: "Narasi Budaya & Sastra",
    description: "Mendokumentasikan kisah, tradisi lisan, entitas, dan motif narasi secara utuh sebelum mengevaluasinya.",
    signal: "DOKUMENTASI",
  },
  {
    code: "02",
    title: "INTEGRITAS & SANAD",
    subtitle: "Kejernihan Rujukan",
    description: "Memverifikasi orisinalitas atribusi, kesinambungan konteks, serta kejelasan sumber pembawa narasi.",
    signal: "VERIFIKASI",
  },
  {
    code: "03",
    title: "KORELASI & TRANSMISI",
    subtitle: "Penyelarasan Konteks",
    description: "Menelaah evolusi transmisi naskah dan perbandingan terhadap peristiwa historis secara proporsional.",
    signal: "KOMPARASI",
  },
  {
    code: "04",
    title: "TIMBANGAN MIZAN",
    subtitle: "Pertimbangan Normatif",
    description: "Menjaga evaluasi teologis dan etika tetap transparan di hilir data, berlandaskan keadilan dan adab.",
    signal: "PENIMBANGAN",
  },
];

export function MethodStack() {
  return (
    <section className="method-band section" id="method">
      <div className="method-asset">
        <MoonWitnessAssetImage pack="editorial" file="svg/lunar-observatory.svg" alt="" aria-hidden="true" />
      </div>
      <div className="method-copy">
        <p className="mw-eyebrow">METODOLOGI RISET MFTL</p>
        <h2>
          SATU KISAH.
          <br />
          EMPAT TAHAPAN TELAAH.
        </h2>
        <p>
          Deskripsi naratif, integritas sumber, telaah transmisi, dan timbangan Mizan dijaga tetap terpisah dengan jelas.
          Bukti bergerak maju secara transparan tanpa menyimpulkan sesuatu secara terburu-buru.
        </p>
      </div>
      <div className="method-list">
        {METHOD_LAYERS.map((item) => (
          <div key={item.code}>
            <span>{item.code}</span>
            <strong>{item.title}</strong>
            <small>
              {item.signal} · {item.subtitle}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}


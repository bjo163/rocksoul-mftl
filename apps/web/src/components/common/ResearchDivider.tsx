import React from "react";
import { MoonWitnessAssetImage } from "@rocksoul/ui";

export interface ResearchDividerProps {
  label: string;
  note?: string;
}

export function ResearchDivider({ label, note }: ResearchDividerProps) {
  return (
    <div className="research-divider">
      <MoonWitnessAssetImage pack="texture-material" file="svg/red-thread.svg" alt="" aria-hidden="true" />
      <span>{label}</span>
      {note ? <small>{note}</small> : null}
    </div>
  );
}


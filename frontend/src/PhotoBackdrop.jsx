import React from "react";
import lines from "./assets/backgrounds/power-lines.png";
import team from "./assets/backgrounds/panel-team.png";
import inspection from "./assets/backgrounds/panel-inspection.png";
import wiring from "./assets/backgrounds/wiring.png";
import cabinet from "./assets/backgrounds/cabinet.png";
import "./glass.css";

const photos = [lines, team, inspection, wiring, cabinet];
export function PhotoBackdrop() {
  return <div className="photo-backdrop" aria-hidden="true">
    {photos.map((src, index) => <img key={src} src={src} alt="" draggable={false}
      style={{ animationDelay: (index * 9 - 2) + "s" }} />)}
  </div>;
}

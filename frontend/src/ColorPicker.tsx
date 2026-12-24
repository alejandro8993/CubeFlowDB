// Elegir los colores de arriba y de delante (se recuerdan para todos los casos)
import { fronts, setColors, SIDES, useColors, type Side } from "./colors";
import { useI18n } from "./i18n";
import { hex, LETTER_COLORS } from "./puzzleStyle";

export default function ColorPicker() {
  const { up, front, custom } = useColors();
  const { t } = useI18n();
  const name = (c: Side) => t(`color.${c}` as const);
  const dot = (c: Side) => <span className="color-dot" style={{ background: hex(LETTER_COLORS[c]) }} aria-hidden="true" />;
  return (
    <div className="color-picker">
      <label>
        {dot(up)} {t("colors.up")}{" "}
        <select value={up} onChange={(e) => setColors(e.target.value as Side, front)}>
          {SIDES.map((c) => <option key={c} value={c}>{name(c)}</option>)}
        </select>
      </label>
      <label>
        {dot(front)} {t("colors.front")}{" "}
        <select value={front} onChange={(e) => setColors(up, e.target.value as Side)}>
          {fronts(up).map((c) => <option key={c} value={c}>{name(c)}</option>)}
        </select>
      </label>
      {custom && <button className="link small" onClick={() => setColors("Y", "G")}>{t("colors.reset")}</button>}
    </div>
  );
}

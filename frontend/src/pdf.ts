// PDF con los algoritmos favoritos, ordenados por cubo → método → paso.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import CaseDiagram from "./CaseDiagram";
import type { I18n } from "./i18n";
import { PUZZLES } from "./puzzles";
import type { CaseSummary, FavItem } from "./types";

export type ToPng = (c: CaseSummary) => Promise<Uint8Array>;

const MM = 72 / 25.4;
const W = 210 * MM, H = 297 * MM, M = 15 * MM;
const IMG = 20 * MM;
const BLUE = rgb(0.18, 0.37, 0.82), GRAY = rgb(0.42, 0.45, 0.5), BLACK = rgb(0.08, 0.08, 0.1);

export function sortFavorites(items: FavItem[]) {
  const pi = (p: string) => { const i = PUZZLES.findIndex((x) => x.id === p); return i < 0 ? 99 : i; };
  return [...items].sort((a, b) => {
    if (pi(a.puzzle) !== pi(b.puzzle)) return pi(a.puzzle) - pi(b.puzzle);
    for (let i = 0; i < Math.max(a.order.length, b.order.length); i++) {
      const d = (a.order[i] ?? 0) - (b.order[i] ?? 0);
      if (d) return d;
    }
    return 0;
  });
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(" ")) {
    const t = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) > width && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function buildFavoritesPdf(items: FavItem[], userName: string, toPng: ToPng, { t, td, lang }: I18n) {
  const doc = await PDFDocument.create();
  doc.setTitle(t("pdf.title"));
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const need = (h: number) => { if (y - h < M + 10) { page = doc.addPage([W, H]); y = H - M; } };
  const text = (s: string, x: number, size: number, font: PDFFont, color = BLACK) =>
    page.drawText(s, { x, y: y - size, size, font, color });

  // Cabecera
  text(t("pdf.title"), M, 18, bold);
  y -= 24;
  const date = new Date().toLocaleDateString(lang === "es" ? "es-ES" : "en-GB");
  text(`${userName} · ${date} · ${t(items.length === 1 ? "algs1" : "algsN", { n: items.length })}`, M, 10, reg, GRAY);
  y -= 22;

  let puzzle = "", method = "", step = "";
  for (const it of sortFavorites(items)) {
    const algText = `${it.alg.pre ? `(${it.alg.pre}) ` : ""}${it.alg.moves}`;
    const lines = wrap(algText, mono, 10, W - 2 * M - IMG - 8);
    const rowH = Math.max(IMG, 16 + lines.length * 12) + 6;

    if (it.puzzle !== puzzle) {
      need(30 + rowH); y -= puzzle ? 10 : 0;
      text(PUZZLES.find((p) => p.id === it.puzzle)?.name ?? it.puzzle, M, 16, bold);
      y -= 20;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: BLUE });
      y -= 8;
      puzzle = it.puzzle; method = ""; step = "";
    }
    if (it.method !== method) {
      need(22 + rowH);
      text(td(it.method), M, 13, bold, BLUE); y -= 18;
      method = it.method; step = "";
    }
    if (it.set !== step && it.set !== it.method) {
      need(16 + rowH);
      text(td(it.set), M, 11, bold, GRAY); y -= 15;
      step = it.set;
    }
    need(rowH);
    const png = await doc.embedPng(await toPng(it.case));
    page.drawImage(png, { x: M, y: y - IMG, width: IMG, height: IMG });
    const x = M + IMG + 8;
    text(td(it.case.name), x, 10.5, bold);
    lines.forEach((l, i) => page.drawText(l, { x, y: y - 26 - i * 12, size: 10, font: mono, color: BLACK }));
    y -= rowH;
  }

  // Números de página
  const pages = doc.getPages();
  pages.forEach((p: PDFPage, i: number) =>
    p.drawText(`${i + 1} / ${pages.length}`, { x: W - M - 30, y: M / 2, size: 8, font: reg, color: GRAY })
  );
  return doc.save();
}

// Diagrama del caso → PNG (en el navegador, con canvas)
async function diagramPng(c: CaseSummary, errorMsg: string, px = 240): Promise<Uint8Array> {
  const svg = renderToStaticMarkup(createElement(CaseDiagram, { d: c.diagram, size: px }));
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, ko) => {
      img.onload = () => ok();
      img.onerror = () => ko(new Error(errorMsg));
      img.src = url;
    });
    const cv = document.createElement("canvas");
    cv.width = cv.height = px;
    cv.getContext("2d")!.drawImage(img, 0, 0, px, px);
    const blob = await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!), "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadFavoritesPdf(items: FavItem[], userName: string, i18n: I18n) {
  const bytes = await buildFavoritesPdf(items, userName, (c) => diagramPng(c, i18n.t("pdf.diagramError")), i18n);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = i18n.t("pdf.file");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

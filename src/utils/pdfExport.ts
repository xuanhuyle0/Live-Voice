import { jsPDF } from "jspdf";
import { DialogueSession, UiLang } from "../types";
import { getLanguageLabel } from "../data/languages";

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    const words = para.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle long CJK/Korean strings without spaces
        if (ctx.measureText(word).width > maxWidth) {
          let slice = "";
          for (const ch of word) {
            if (ctx.measureText(slice + ch).width > maxWidth) {
              lines.push(slice);
              slice = ch;
            } else {
              slice += ch;
            }
          }
          current = slice;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Exports a DialogueSession to a multi-page PDF with full Unicode support
 * (Vietnamese diacritics, Korean Hangul, CJK, Arabic, etc.) by rendering
 * crisp 2x DPI pages via Canvas2D and embedding them into jsPDF.
 */
export async function exportSessionToPdf(
  session: DialogueSession,
  uiLang: UiLang
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pageWidth = 1240; // A4 @ ~150 DPI
  const pageHeight = 1754;
  const marginX = 88;
  const marginTop = 92;
  const marginBottom = 92;
  const contentWidth = pageWidth - marginX * 2;

  const pages: HTMLCanvasElement[] = [];

  const createPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    pages.push(canvas);
    return { canvas, ctx };
  };

  let { ctx } = createPage();
  let y = marginTop;

  // Header block on Page 1
  ctx.fillStyle = "#0F172A";
  ctx.font = '700 34px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.fillText(session.title || "LiveBridge Transcript", marginX, y);
  y += 42;

  ctx.fillStyle = "#475569";
  ctx.font = '500 20px "DM Sans", "Noto Sans KR", sans-serif';
  const langSummary = `${getLanguageLabel(session.langA, uiLang)}  ↔  ${getLanguageLabel(session.langB, uiLang)}`;
  ctx.fillText(langSummary, marginX, y);
  y += 30;

  ctx.fillStyle = "#64748B";
  ctx.font = '400 18px "JetBrains Mono", monospace';
  const dateStr = new Date(session.createdAt).toLocaleString();
  ctx.fillText(`${dateStr}  ·  ${session.turns.length} turns`, marginX, y);
  y += 28;

  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(pageWidth - marginX, y);
  ctx.stroke();
  y += 42;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - marginBottom) {
      const next = createPage();
      ctx = next.ctx;
      y = marginTop;
    }
  };

  for (const turn of session.turns) {
    ctx.font = '500 20px "DM Sans", "Noto Sans KR", sans-serif';
    const srcLines = wrapTextLines(ctx, turn.sourceText || "—", contentWidth - 48);

    ctx.font = '700 24px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    const dstLines = wrapTextLines(ctx, turn.translatedText || "—", contentWidth - 48);

    const cardHeight = 68 + srcLines.length * 30 + dstLines.length * 36 + 34;
    ensureSpace(cardHeight + 24);

    // Subtle card container
    ctx.fillStyle = turn.speakerSide === "A" ? "#F8FAFC" : "#EFF6FF";
    ctx.strokeStyle = turn.speakerSide === "A" ? "#E2E8F0" : "#BFDBFE";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(marginX, y, contentWidth, cardHeight, 14);
    ctx.fill();
    ctx.stroke();

    const innerX = marginX + 24;
    let innerY = y + 36;

    // Metadata line
    ctx.fillStyle = "#475569";
    ctx.font = '600 16px "JetBrains Mono", monospace';
    const timeLabel = new Date(turn.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const meta = `${turn.speakerSide === "A" ? "A" : "B"} · ${turn.sourceLang.toUpperCase()} → ${turn.targetLang.toUpperCase()} · ${timeLabel}`;
    ctx.fillText(meta, innerX, innerY);
    innerY += 34;

    // Source text
    ctx.fillStyle = "#334155";
    ctx.font = '500 20px "DM Sans", "Noto Sans KR", sans-serif';
    for (const line of srcLines) {
      ctx.fillText(line, innerX, innerY);
      innerY += 30;
    }
    innerY += 10;

    // Translated text
    ctx.fillStyle = "#0F172A";
    ctx.font = '700 24px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
    for (const line of dstLines) {
      ctx.fillText(line, innerX, innerY);
      innerY += 36;
    }

    y += cardHeight + 22;
  }

  // Page numbers
  pages.forEach((canvas, idx) => {
    const pCtx = canvas.getContext("2d")!;
    pCtx.fillStyle = "#94A3B8";
    pCtx.font = '500 16px "JetBrains Mono", monospace';
    pCtx.fillText(
      `LiveBridge · ${idx + 1} / ${pages.length}`,
      marginX,
      pageHeight - 40
    );
  });

  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, index) => {
    if (index > 0) pdf.addPage();
    const imgData = canvas.toDataURL("image/png");
    pdf.addImage(imgData, "PNG", 0, 0, pdfW, pdfH);
  });

  const safeName = (session.title || "livebridge-transcript")
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u1EF9\uAC00-\uD7AF]+/gi, "-")
    .replace(/^-|-$/g, "");
  pdf.save(`${safeName || "transcript"}.pdf`);
}

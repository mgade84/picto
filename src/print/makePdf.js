import { isLocal, loadImage as loadStoredImage } from "../images/imageStore";
import { shareOrDownload } from "../share/shareFile";
import { sheetLayout } from "./layout";
import { FORBIDDEN } from "./forbidden";

const MM_TO_PT = 72 / 25.4;
const IMAGE_TIMEOUT_MS = 15000;

// The image's bytes: from IndexedDB for the user's own images, otherwise
// fetched with CORS (ARASAAC and Wikimedia Commons send CORS headers).
async function imageBlob(url, signal) {
    if (isLocal(url)) {
        const blob = await loadStoredImage(url);
        if (!blob) throw new Error("image missing");
        return blob;
    }
    const res = await fetch(url, { mode: "cors", signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
}

// Loads an image as a PNG data URL. Goes through a blob URL so the canvas is
// never tainted, and through a canvas so any format the browser can show,
// including SVG from old data, works.
async function loadImage(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), IMAGE_TIMEOUT_MS);
    try {
        const blobUrl = URL.createObjectURL(await imageBlob(url, controller.signal));
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error("decode failed"));
                el.src = blobUrl;
            });
            const scale = Math.min(1, 600 / Math.max(img.naturalWidth || 600, img.naturalHeight || 600));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round((img.naturalWidth || 600) * scale);
            canvas.height = Math.round((img.naturalHeight || 600) * scale);
            canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
            return { data: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
        } finally {
            URL.revokeObjectURL(blobUrl);
        }
    } finally {
        clearTimeout(timer);
    }
}

// Shortens `text` with "..." until it fits `width` mm at the current font.
function fit(doc, text, width) {
    if (doc.getTextWidth(text) <= width) return text;
    let s = text;
    while (s.length > 1 && doc.getTextWidth(`${s}...`) > width) s = s.slice(0, -1);
    return `${s.trimEnd()}...`;
}

// The red "not allowed" sign over a picture of `side` mm centred at cx, cy:
// the same shape as ForbiddenSign on screen. Restores the black border pen.
function drawForbidden(doc, cx, cy, side, border) {
    const r = FORBIDDEN.radius * side;
    const d = r / Math.SQRT2;
    doc.setDrawColor(FORBIDDEN.color);
    doc.setLineWidth(FORBIDDEN.width * side);
    doc.circle(cx, cy, r, "S");
    doc.line(cx - d, cy - d, cx + d, cy + d);
    doc.setDrawColor(0);
    doc.setLineWidth(border);
}

/**
 * Builds the sequence as an A4 PDF, page for page like the print preview.
 * jsPDF is loaded on demand. Images that fail to load leave an empty frame
 * with the label rather than failing the whole PDF.
 */
export async function makePdf(sequence, options) {
    const { orientation } = options;
    const { jsPDF } = await import("jspdf");
    const pictograms = sequence.pictograms;
    const layout = sheetLayout(pictograms.length, options);
    const images = await Promise.all(pictograms.map(p => loadImage(p.img).catch(() => null)));

    const doc = new jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
    doc.setProperties({ title: sequence.name, creator: "Picto" });
    doc.setFont("helvetica", "normal");
    const { cellWidth: w, cellHeight: h, border, radius, labelHeight } = layout;
    // A square cell: inside border and padding, the square picture (narrower
    // than the cell, centred) and the label right below it.
    const inset = border + layout.padding;
    const side = layout.picture;
    const left = (w - side) / 2;
    const labelWidth = w - 2 * inset;
    doc.setLineWidth(border);

    layout.pages.forEach((cells, pageIndex) => {
        if (pageIndex > 0) doc.addPage("a4", orientation);

        if (layout.title) {
            doc.setFontSize(9 * MM_TO_PT);
            doc.text(fit(doc, sequence.name, layout.page.width - 24), layout.title.x, layout.title.y, {
                align: "center",
                baseline: "middle",
            });
        }
        if (layout.pageNumber) {
            doc.setFontSize(3.5 * MM_TO_PT);
            doc.text(`${pageIndex + 1}/${layout.pages.length}`, layout.pageNumber.x, layout.pageNumber.y, {
                align: "right",
                baseline: "middle",
            });
        }

        doc.setFontSize(layout.labelSize * MM_TO_PT);
        for (const { index, x, y } of cells) {
            const p = pictograms[index];
            // The stroke is centred on the path, so inset it by half its width
            // to keep it inside the cell, like the CSS border.
            doc.roundedRect(x + border / 2, y + border / 2, w - border, h - border, radius - border / 2, radius - border / 2, "S");
            const img = images[index];
            if (img) {
                const s = Math.min(side / img.width, side / img.height);
                const iw = img.width * s;
                const ih = img.height * s;
                doc.addImage(
                    img.data,
                    "PNG",
                    x + left + (side - iw) / 2,
                    y + inset + (side - ih) / 2,
                    iw,
                    ih,
                    undefined,
                    "FAST"
                );
            }
            if (p.forbidden) drawForbidden(doc, x + w / 2, y + inset + side / 2, side, border);
            doc.text(fit(doc, p.text, labelWidth), x + w / 2, y + inset + side + labelHeight / 2, {
                align: "center",
                baseline: "middle",
            });
        }
    });
    return doc;
}

export function pdfFileName(name) {
    const safe = name.replace(/[\\/:*?"<>|]+/g, "").trim() || "picto";
    return `${safe}.pdf`;
}

/** Makes the PDF and hands it over: share sheet on phones, download elsewhere. */
export async function savePdf(sequence, options) {
    const doc = await makePdf(sequence, options);
    return shareOrDownload(doc.output("blob"), pdfFileName(sequence.name), sequence.name);
}

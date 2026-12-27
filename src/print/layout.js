// Print layout in millimetres, shared by the on-screen sheets and the PDF so
// they always match.
//
// A sequence is laid out in *lines*: rows read left to right (direction
// "horizontal") or columns read top to bottom ("vertical"). `perLine` is how
// many pictograms go in a line. Without wrapping each page holds one line;
// with it, lines fill the page side by side, then continue on the next page.
// Sizes are automatic (the pictograms fill the page) or manual (an exact
// cell size and gaps between columns and rows).

export const A4 = { width: 210, height: 297 };
export const PAGE_MARGIN = 12;
export const TITLE_HEIGHT = 16;
// Cells are square. Everything inside and between them scales with the
// pictogram: these are fractions of the cell's side (like the cards on screen).
export const CELL = {
    gap: 0.08, // between cells
    padding: 0.03, // inside the border
    border: 0.012,
    radius: 0.04,
    label: 0.11, // font size
};
const LABEL_LINE = 1.2; // line height, in font sizes
// Inside the border and padding, a square picture and the label line below it
// share the cell's height; the picture is narrower than the cell by the
// label's line, which becomes extra padding at the sides.
export const MAX_CELL = 110;
export const MAX_PER_LINE = 12;

export function pageSize(orientation) {
    return orientation === "landscape"
        ? { width: A4.height, height: A4.width }
        : { width: A4.width, height: A4.height };
}

function innerArea(page, showTitle) {
    const top = PAGE_MARGIN + (showTitle ? TITLE_HEIGHT : 0);
    return { top, width: page.width - 2 * PAGE_MARGIN, height: page.height - top - PAGE_MARGIN };
}

/**
 * Auto mode's cell width for `perLine` pictograms in a line: the line fills
 * the page in its direction, but a cell never outgrows the page the other
 * way (one line must fit) nor MAX_CELL. The gap is a fraction of the width.
 */
function autoCellWidth(perLine, inner, direction) {
    return direction === "horizontal"
        ? Math.min(inner.width / (perLine + CELL.gap * (perLine - 1)), MAX_CELL, inner.height)
        : Math.min(inner.height / (perLine + CELL.gap * (perLine - 1)), MAX_CELL, inner.width);
}

/** How the cells fill pages, for a given cell side and gaps (in mm). */
function grid(n, perLine, cellWidth, gapX, gapY, inner, direction, wrap) {
    const cellHeight = cellWidth;
    const horizontal = direction === "horizontal";
    // Lines stack across the direction: rows downwards, columns rightwards.
    const room = horizontal ? inner.height : inner.width;
    const lineSize = horizontal ? cellHeight : cellWidth;
    const across = horizontal ? gapY : gapX;
    const linesPerPage = wrap ? Math.max(1, Math.floor((room + across + 1e-9) / (lineSize + across))) : 1;
    const perPage = perLine * linesPerPage;
    return {
        perLine,
        cellWidth,
        cellHeight,
        gapX,
        gapY,
        linesPerPage,
        perPage,
        pageCount: Math.max(1, Math.ceil(n / perPage)),
    };
}

function autoGrid(n, perLine, inner, direction, wrap) {
    const w = autoCellWidth(perLine, inner, direction);
    return grid(n, perLine, w, w * CELL.gap, w * CELL.gap, inner, direction, wrap);
}

// Manual sizes allowed, in mm: the cell's side (the square card, border and
// label included) and the gaps between columns and rows.
export const MANUAL = {
    size: { min: 10, max: 200, default: 50 },
    gap: { min: 0, max: 50, default: 5 },
};

/**
 * Manual mode: the largest cell that fits on the page (one cell must fit),
 * the cell side for `size`, and how many cells fit in a line with the gaps.
 */
export function manualFit(size, gapX, gapY, inner, direction) {
    const largest = Math.min(inner.width, inner.height);
    const w = Math.min(size, largest);
    const fits =
        direction === "horizontal"
            ? Math.floor((inner.width + gapX + 1e-9) / (w + gapX))
            : Math.floor((inner.height + gapY + 1e-9) / (w + gapY));
    return { cellWidth: w, largest, fits: Math.max(1, fits) };
}

export function maxPerLine(n) {
    return Math.max(1, Math.min(n, MAX_PER_LINE));
}

const defaults = {
    orientation: "landscape",
    showTitle: true,
    direction: "horizontal",
    wrap: false,
    perLine: null,
    mode: "auto",
    size: MANUAL.size.default,
    gapX: MANUAL.gap.default,
    gapY: MANUAL.gap.default,
};

/**
 * The number per line that gives the largest pictograms while keeping the
 * whole sequence on as few pages as possible (one, unless it's very long).
 */
export function autoPerLine(n, options = {}) {
    const { orientation, showTitle, direction, wrap } = { ...defaults, ...options };
    const inner = innerArea(pageSize(orientation), showTitle);
    let best = null;
    for (let perLine = 1; perLine <= maxPerLine(n); perLine++) {
        const g = autoGrid(n, perLine, inner, direction, wrap);
        if (
            !best ||
            g.pageCount < best.pageCount ||
            (g.pageCount === best.pageCount && g.cellWidth > best.cellWidth + 1e-9)
        ) {
            best = g;
        }
    }
    return best.perLine;
}

/**
 * The full layout for `n` pictograms. Options: orientation ("landscape" |
 * "portrait"), showTitle, direction ("horizontal" | "vertical"), wrap,
 * perLine (null = as many as suit), and mode: "auto" sizes the pictograms to
 * fill the page, "manual" uses `size` (the square cell's side) and the gaps `gapX`
 * (between columns) and `gapY` (between rows), all in mm. Returns the page
 * size, cell size, gaps, the sizes inside a cell (border, padding, radius,
 * label), the title and page-number positions (or null), and `pages`: a list
 * of pages, each a list of { index, x, y } cell positions. The block of cells
 * is centred on the page; with several pages every page uses the same
 * origin, so lines line up from page to page.
 */
export function sheetLayout(n, options = {}) {
    const { orientation, showTitle, direction, wrap, perLine: chosen, mode, size, gapX, gapY } = { ...defaults, ...options };
    const page = pageSize(orientation);
    const inner = innerArea(page, showTitle);
    const manual = mode === "manual";
    let g, auto, maxLine, largest;
    if (manual) {
        // As many as fit in a line, unless fewer are chosen.
        const fit = manualFit(size, gapX, gapY, inner, direction);
        largest = fit.largest;
        maxLine = Math.max(1, Math.min(fit.fits, n));
        auto = maxLine;
        const perLine = Math.min(Math.max(1, chosen ?? auto), maxLine);
        g = grid(n, perLine, fit.cellWidth, gapX, gapY, inner, direction, wrap);
    } else {
        maxLine = maxPerLine(n);
        auto = autoPerLine(n, { orientation, showTitle, direction, wrap });
        const perLine = Math.min(Math.max(1, chosen ?? auto), maxLine);
        g = autoGrid(n, perLine, inner, direction, wrap);
    }
    const perLine = g.perLine;
    const horizontal = direction === "horizontal";

    // How many cells along a line and how many lines the block spans.
    const along = g.pageCount === 1 ? Math.min(perLine, Math.max(1, n)) : perLine;
    const lines = g.pageCount === 1 ? Math.max(1, Math.ceil(n / perLine)) : g.linesPerPage;
    const cols = horizontal ? along : lines;
    const rows = horizontal ? lines : along;
    const blockWidth = cols * g.cellWidth + g.gapX * (cols - 1);
    const blockHeight = rows * g.cellHeight + g.gapY * (rows - 1);
    const x0 = PAGE_MARGIN + (inner.width - blockWidth) / 2;
    const y0 = inner.top + (inner.height - blockHeight) / 2;

    const pages = Array.from({ length: g.pageCount }, (_, p) => {
        const count = Math.max(0, Math.min(g.perPage, n - p * g.perPage));
        return Array.from({ length: count }, (_, j) => {
            const pos = j % perLine; // position along the line
            const line = Math.floor(j / perLine);
            const col = horizontal ? pos : line;
            const row = horizontal ? line : pos;
            return {
                index: p * g.perPage + j,
                x: x0 + col * (g.cellWidth + g.gapX),
                y: y0 + row * (g.cellHeight + g.gapY),
            };
        });
    });

    return {
        page,
        direction,
        perLine,
        autoPerLine: auto,
        // The most pictograms a line can hold (the stepper's limit).
        maxPerLine: maxLine,
        mode: manual ? "manual" : "auto",
        // Manual mode: the largest cell that fits the page, and
        // whether the chosen size was shrunk to it.
        largestCell: manual ? largest : null,
        shrunk: manual && size > largest + 1e-9,
        cellWidth: g.cellWidth,
        cellHeight: g.cellHeight,
        linesPerPage: g.linesPerPage,
        pages,
        gapX: g.gapX,
        gapY: g.gapY,
        // Inside a cell, in mm: border, padding (top and bottom; the sides
        // get `sidePadding` so the picture stays square above the label),
        // the picture's side, corner radius, label font size and line height.
        border: g.cellWidth * CELL.border,
        padding: g.cellWidth * CELL.padding,
        sidePadding: g.cellWidth * (CELL.padding + (CELL.label * LABEL_LINE) / 2),
        picture: g.cellWidth * (1 - 2 * CELL.border - 2 * CELL.padding - CELL.label * LABEL_LINE),
        radius: g.cellWidth * CELL.radius,
        labelSize: g.cellWidth * CELL.label,
        labelHeight: g.cellWidth * CELL.label * LABEL_LINE,
        title: showTitle ? { x: page.width / 2, y: PAGE_MARGIN + TITLE_HEIGHT / 2 - 1 } : null,
        // Page number ("1/2") in the bottom margin, only with several pages.
        pageNumber: g.pageCount > 1 ? { x: page.width - PAGE_MARGIN, y: page.height - PAGE_MARGIN / 2 } : null,
    };
}

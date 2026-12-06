import { usePreferences } from "../context/preferencesContext";
import useViewportWidth from "../hooks/useViewportWidth";

// The space kept on each side of a card, also at 100% zoom, so a full-width
// card still has a small gutter.
export const SIDE_MARGIN = 8;
// The narrowest a full card gets (10% of a small phone is about 36 px).
const MIN_CARD = 32;
// The card the sizes below were designed for. Everything inside a card and
// the space between cards are in proportion to it, so they follow the zoom.
const REFERENCE = 200;
// Tap targets stay at least this big while the card has room for them.
const TAP = 44;

/**
 * Every size of a card, worked out from its width. `label` is the label's
 * tap target: it overlaps the picture and the card's bottom edge
 * (`labelTop`/`labelBottom` are negative margins), so the text sits close to
 * both, and anything added to reach 44 px is split over the two overlaps,
 * leaving the text and the card's height where they would be without it.
 */
export function cardSize(width) {
    const s = width / REFERENCE;
    const line = 44 * s;
    const label = Math.max(line, Math.min(TAP, width / 2));
    const extra = (label - line) / 2;
    return {
        width,
        scale: s,
        picture: Math.round(width * 0.9),
        padding: 6 * s,
        border: Math.max(1, 2 * s),
        currentBorder: Math.max(2, 4 * s),
        radius: 4 * s,
        // Between cards, top and bottom; the sides keep SIDE_MARGIN.
        gap: Math.max(2, 8 * s),
        font: Math.max(8, width * 0.088),
        label,
        labelTop: -10 * s - extra,
        labelBottom: -6 * s - extra,
        menu: Math.max(TAP * s, Math.min(TAP, width / 3)),
        menuIcon: Math.max(8, 22 * s),
    };
}

/**
 * Sizes of a full card and a done card. A full card is the zoom setting's
 * share of the screen's width less the side margins; a done card is half of it.
 */
export function useCardSizes() {
    const { zoom } = usePreferences();
    const width = Math.max(MIN_CARD, Math.floor(((useViewportWidth() - 2 * SIDE_MARGIN) * zoom) / 100));
    return { full: cardSize(width), done: cardSize(width / 2) };
}

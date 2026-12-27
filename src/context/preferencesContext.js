import { createContext, useContext } from "react";
import { MANUAL } from "../print/layout";

// localStorage key for display preferences.
export const PREFERENCES_KEY = "preferences";
export const BIN_SIDES = ["left", "right"];
export const PRINT_ORIENTATIONS = ["landscape", "portrait"];
export const PRINT_DIRECTIONS = ["horizontal", "vertical"];
// Print sizes: automatic (fill the page) or manual (exact sizes below).
export const PRINT_MODES = ["auto", "manual"];
// Default first: 50% is about the old fixed 200 px card on a phone.
export const ZOOM_LEVELS = [50, 10, 20, 30, 40, 60, 70, 80, 90, 100];

// Allowed values per preference; the first one is the default.
export const PREFERENCE_OPTIONS = {
    binSide: BIN_SIDES,
    // Tapping a picture in a sequence marks it done.
    markDone: [true, false],
    // Card width in a sequence, in % of the screen's width (100 = full width
    // apart from a small margin).
    zoom: ZOOM_LEVELS,
    printOrientation: PRINT_ORIENTATIONS,
    printTitle: [true, false],
    printWrap: [false, true],
    // Which way the sequence reads: rows left to right, or columns top to bottom.
    printDirection: PRINT_DIRECTIONS,
    // Pictograms per row (horizontal) or column (vertical); null = automatic.
    // Pictograms per row/column; null = automatic. Manual sizes can fit many.
    printPerLine: [null, ...Array.from({ length: 100 }, (_, i) => i + 1)],
    printMode: PRINT_MODES,
};

// Whole millimetres within a range, for the manual print sizes: the card's
// height (label included), and the gaps between columns (X) and rows (Y).
export const PREFERENCE_RANGES = {
    printSize: MANUAL.size,
    printGapX: MANUAL.gap,
    printGapY: MANUAL.gap,
};

export const DEFAULT_PREFERENCES = {
    ...Object.fromEntries(Object.entries(PREFERENCE_OPTIONS).map(([name, options]) => [name, options[0]])),
    ...Object.fromEntries(Object.entries(PREFERENCE_RANGES).map(([name, range]) => [name, range.default])),
};

/** Whether `value` is allowed for the range preference `name`. */
export function inRange(name, value) {
    const { min, max } = PREFERENCE_RANGES[name];
    return Number.isInteger(value) && value >= min && value <= max;
}

export const PreferencesContext = createContext({
    ...DEFAULT_PREFERENCES,
    setPreference: () => {},
});

/** Display preferences plus setPreference(name, value). */
export function usePreferences() {
    return useContext(PreferencesContext);
}

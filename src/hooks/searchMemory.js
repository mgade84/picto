// What the Add dialog remembers for the rest of the session (not stored on
// the device): the tab and the search term, plus recent search results, so
// reopening the dialog or switching back to a tab shows them again without
// searching ARASAAC or Commons a second time.

// source null: not chosen yet this session (the dialog picks a sensible tab).
const DEFAULT_ADDER = { source: null, text: "", query: "" };
const MAX_RESULTS = 40; // cached searches, oldest dropped first

let adder = { ...DEFAULT_ADDER };
const results = new Map();

/** The Add dialog's last tab and search term ({ source, text, query }). */
export function getAdderMemory() {
    return adder;
}

export function rememberAdder(patch) {
    adder = { ...adder, ...patch };
}

/** A finished search's result for `key`, or undefined. */
export function cachedResult(key) {
    return results.get(key);
}

export function cacheResult(key, value) {
    results.delete(key);
    results.set(key, value);
    if (results.size > MAX_RESULTS) results.delete(results.keys().next().value);
}

/** Forgets everything (after deleting all data, and between tests). */
export function forgetSearches() {
    adder = { ...DEFAULT_ADDER };
    results.clear();
}

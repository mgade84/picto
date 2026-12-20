import { createContext, useContext } from "react";
import { isLocal } from "../images/imageStore";
import { isWebImage } from "../transfer/format";

// localStorage key for starred pictograms and recently added ones:
// { favorites: [item], recent: [item] }, newest first, where an item is
// { img, text, credit?, thumb? }. A picture is a favourite once, whatever
// its label: items are told apart by `img`.
export const FAVORITES_KEY = "favorites";
export const MAX_FAVORITES = 200;
export const MAX_RECENT = 24;

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

/** A stored or imported item made safe, or null if its picture isn't usable. */
export function cleanItem(item) {
    if (!item || typeof item !== "object") return null;
    const img = str(item.img, 2000);
    if (!isLocal(img) && !isWebImage(img)) return null;
    const clean = { img, text: str(item.text, 200) };
    if (isWebImage(item.thumb)) clean.thumb = item.thumb;
    if (item.credit && typeof item.credit === "object") {
        clean.credit = {
            author: str(item.credit.author, 200),
            license: str(item.credit.license, 200),
            url: str(item.credit.url, 500),
        };
    }
    return clean;
}

export function cleanList(list, max) {
    const seen = new Set();
    const out = [];
    for (const item of Array.isArray(list) ? list : []) {
        const clean = cleanItem(item);
        if (!clean || seen.has(clean.img)) continue;
        seen.add(clean.img);
        out.push(clean);
        if (out.length >= max) break;
    }
    return out;
}

/** Own images ("local:...") that favourites and recent items still use. */
export function storedFavoriteRefs() {
    try {
        const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY)) ?? {};
        return [...(stored.favorites ?? []), ...(stored.recent ?? [])].map(i => i?.img).filter(isLocal);
    } catch {
        return [];
    }
}

export const FavoritesContext = createContext({
    favorites: [],
    recent: [],
    isFavorite: () => false,
    toggleFavorite: () => {},
    recordUse: () => {},
    removeRecent: () => {},
    importFavorites: () => {},
});

/**
 * { favorites, recent, isFavorite(img), toggleFavorite(item),
 *   recordUse(items), removeRecent(img), importFavorites(items, { replace }) }.
 */
export function useFavorites() {
    return useContext(FavoritesContext);
}

import { useMemo } from "react";
import useLocalStorage from "../hooks/useLocalStorage";
import { FAVORITES_KEY, FavoritesContext, MAX_FAVORITES, MAX_RECENT, cleanItem, cleanList } from "./favoritesContext";

function validate(stored) {
    return {
        favorites: cleanList(stored?.favorites, MAX_FAVORITES),
        recent: cleanList(stored?.recent, MAX_RECENT),
    };
}

// Puts `items` first, dropping older copies of the same pictures.
function putFirst(list, items, max) {
    const imgs = new Set(items.map(i => i.img));
    return [...items, ...list.filter(i => !imgs.has(i.img))].slice(0, max);
}

export default function FavoritesProvider({ children }) {
    const [stored, setStored] = useLocalStorage(FAVORITES_KEY, { favorites: [], recent: [] });

    const value = useMemo(() => {
        const { favorites, recent } = validate(stored);
        const starred = new Set(favorites.map(f => f.img));
        const update = fn => setStored(prev => fn(validate(prev)));
        return {
            favorites,
            recent,
            isFavorite: img => starred.has(img),
            toggleFavorite: item => {
                const clean = cleanItem(item);
                if (!clean) return;
                update(s =>
                    s.favorites.some(f => f.img === clean.img)
                        ? { ...s, favorites: s.favorites.filter(f => f.img !== clean.img) }
                        : { ...s, favorites: putFirst(s.favorites, [clean], MAX_FAVORITES) }
                );
            },
            // Pictograms just added to a sequence, for "Recently used".
            recordUse: items => {
                const clean = cleanList(items, MAX_RECENT);
                if (clean.length) update(s => ({ ...s, recent: putFirst(s.recent, clean, MAX_RECENT) }));
            },
            // Takes a picture off "Recently used" (it stays a favourite if it is one).
            removeRecent: img => update(s => ({ ...s, recent: s.recent.filter(i => i.img !== img) })),
            // From a backup: added in front, or instead of the current ones.
            importFavorites: (items, { replace = false } = {}) => {
                const clean = cleanList(items, MAX_FAVORITES);
                update(s => ({ ...s, favorites: replace ? clean : putFirst(s.favorites, clean, MAX_FAVORITES) }));
            },
        };
    }, [stored, setStored]);

    return <FavoritesContext value={value}>{children}</FavoritesContext>;
}

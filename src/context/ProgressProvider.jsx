import { useMemo } from "react";
import useLocalStorage from "../hooks/useLocalStorage";
import { useCollections } from "./collectionsContext";
import { PROGRESS_KEY, ProgressContext } from "./progressContext";

// Only lists of ids are trusted from storage; anything else is ignored.
function validate(stored) {
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {};
    return Object.fromEntries(
        Object.entries(stored)
            .filter(([, ids]) => Array.isArray(ids))
            .map(([seq, ids]) => [seq, ids.filter(id => typeof id === "string")])
    );
}

export default function ProgressProvider({ children }) {
    const [stored, setStored] = useLocalStorage(PROGRESS_KEY, {});
    const { collections } = useCollections();

    const value = useMemo(() => {
        const existing = seq => new Set((collections.find(c => c.id === seq)?.pictograms ?? []).map(p => p.id));
        // Done ids of a sequence, leaving out pictograms deleted since.
        const doneIds = (progress, seq) => {
            const ids = existing(seq);
            return (progress[seq] ?? []).filter(id => ids.has(id));
        };
        // Applies fn to the sequence's done ids, from the latest stored value.
        const update = (seq, fn) =>
            setStored(prev => {
                const next = validate(prev);
                const ids = fn(doneIds(next, seq));
                if (ids.length > 0) next[seq] = ids;
                else delete next[seq];
                return next;
            });
        const progress = validate(stored);
        return {
            isDone: (seq, id) => doneIds(progress, seq).includes(id),
            hasProgress: seq => doneIds(progress, seq).length > 0,
            toggleDone: (seq, id) => update(seq, ids => (ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id])),
            restart: seq => update(seq, () => []),
        };
    }, [stored, setStored, collections]);

    return <ProgressContext value={value}>{children}</ProgressContext>;
}

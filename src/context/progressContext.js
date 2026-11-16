import { createContext, useContext } from "react";

// localStorage key for which pictograms are done, per sequence:
// { [sequenceId]: [pictogramId, ...] }. Kept apart from the sequences on
// purpose: progress is about today, so it isn't part of backups, shared
// sequences or prints, and it's never reset automatically.
export const PROGRESS_KEY = "progress";

export const ProgressContext = createContext({
    isDone: () => false,
    toggleDone: () => {},
    restart: () => {},
    hasProgress: () => false,
});

/**
 * { isDone(sequenceId, pictogramId), toggleDone(sequenceId, pictogramId),
 *   restart(sequenceId), hasProgress(sequenceId) }. Marking done works
 * whether or not editing is locked.
 */
export function useProgress() {
    return useContext(ProgressContext);
}

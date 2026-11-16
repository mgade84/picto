import { createContext, useContext } from "react";

export const ResetContext = createContext({
    resetAll: async () => {},
    notice: false,
    dismissNotice: () => {},
});

/**
 * { resetAll, notice, dismissNotice }. resetAll() deletes everything Picto
 * keeps on the device (all of localStorage and the own images) and restarts
 * the app with defaults; `notice` stays true until dismissed, for the
 * "all data deleted" message.
 */
export function useReset() {
    return useContext(ResetContext);
}

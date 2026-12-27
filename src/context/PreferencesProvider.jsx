import { useMemo } from "react";
import useLocalStorage from "../hooks/useLocalStorage";
import {
    DEFAULT_PREFERENCES,
    PREFERENCE_OPTIONS,
    PREFERENCE_RANGES,
    PREFERENCES_KEY,
    PreferencesContext,
    inRange,
} from "./preferencesContext";

// Keeps only known preferences with allowed values; the rest fall back to
// their defaults rather than trusting whatever is in storage.
function validate(stored) {
    const pick = (name, ok) => (ok ? stored[name] : DEFAULT_PREFERENCES[name]);
    return {
        ...Object.fromEntries(
            Object.entries(PREFERENCE_OPTIONS).map(([name, options]) => [name, pick(name, options.includes(stored?.[name]))])
        ),
        ...Object.fromEntries(
            Object.keys(PREFERENCE_RANGES).map(name => [name, pick(name, inRange(name, stored?.[name]))])
        ),
    };
}

export default function PreferencesProvider({ children }) {
    const [stored, setStored] = useLocalStorage(PREFERENCES_KEY, DEFAULT_PREFERENCES);

    const value = useMemo(
        () => ({
            ...validate(stored),
            setPreference: (name, v) => setStored(prev => ({ ...validate(prev), [name]: v })),
        }),
        [stored, setStored]
    );
    return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

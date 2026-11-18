import { useState } from "react";
import { Alert, Box, Button, CircularProgress, TextField, Typography } from "@mui/material";
import { useT } from "../i18n/languageContext";
import { isWebImage } from "../transfer/format";

// A label suggested from the address's file name: ".../brush-teeth.png" →
// "brush teeth". Only used while the user hasn't typed a label.
function labelFromUrl(address) {
    try {
        const name = decodeURIComponent(new URL(address).pathname.split("/").pop() ?? "");
        return name
            .replace(/\.[a-z0-9]{2,5}$/i, "")
            .replace(/[-_+]+/g, " ")
            .trim()
            .slice(0, 40);
    } catch {
        return "";
    }
}

/**
 * Add a pictogram from a picture's web address (https only). The address is
 * stored as the pictogram's `img` and the picture is shown from that website
 * every time, so nothing is downloaded or kept on the device.
 */
export default function UrlImageForm({ onAdd }) {
    const t = useT();
    const [address, setAddress] = useState("");
    const [label, setLabel] = useState(null); // null: not typed, use the suggestion
    // The picture's state for `src`: "loading", "loaded" or "failed".
    const [status, setStatus] = useState({ src: "", state: "loading" });

    const trimmed = address.trim();
    const valid = isWebImage(trimmed);
    const state = status.src === trimmed ? status.state : "loading";
    const shownLabel = label ?? labelFromUrl(trimmed);
    const problem = trimmed && !valid ? "url.https" : valid && state === "failed" ? "url.notPicture" : null;

    const handleAdd = e => {
        e.preventDefault();
        onAdd({ img: trimmed, text: shownLabel.trim() });
    };

    return (
        <Box component="form" onSubmit={handleAdd} sx={{ px: 2, pb: 2, display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
                {t("url.hint")}
            </Typography>
            <TextField
                label={t("url.label")}
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="https://"
                type="url"
                autoFocus
                fullWidth
                slotProps={{ htmlInput: { inputMode: "url", autoCapitalize: "off", autoCorrect: "off", spellCheck: false } }}
            />
            {problem && <Alert severity="warning">{t(problem)}</Alert>}
            {valid && (
                <Box
                    sx={{
                        width: "100%",
                        maxWidth: 240,
                        aspectRatio: "1",
                        alignSelf: "center",
                        position: "relative",
                        border: "2px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                        display: state === "failed" ? "none" : "block",
                    }}
                >
                    {state === "loading" && (
                        <CircularProgress aria-label={t("url.loading")} sx={{ position: "absolute", inset: 0, m: "auto" }} />
                    )}
                    <Box
                        component="img"
                        key={trimmed}
                        src={trimmed}
                        alt={t("own.preview")}
                        referrerPolicy="no-referrer"
                        onLoad={() => setStatus({ src: trimmed, state: "loaded" })}
                        onError={() => setStatus({ src: trimmed, state: "failed" })}
                        sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
                    />
                </Box>
            )}
            {valid && state === "loaded" && (
                <>
                    <TextField
                        label={t("pictogram.label")}
                        value={shownLabel}
                        onChange={e => setLabel(e.target.value)}
                        required
                        fullWidth
                    />
                    <Button type="submit" variant="contained" disabled={!shownLabel.trim()} sx={{ alignSelf: "flex-end" }}>
                        {t("own.add")}
                    </Button>
                </>
            )}
        </Box>
    );
}

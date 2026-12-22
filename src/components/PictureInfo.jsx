import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Typography } from "@mui/material";
import { useLanguage, useT } from "../i18n/languageContext";
import { formatBytes } from "../i18n/formatBytes";
import { isLocal, loadImage } from "../images/imageStore";
import { ARASAAC_PICTOGRAM as ARASAAC, pictureSource } from "../images/pictureSource";
import useImageSrc from "../images/useImageSrc";

// Size of an own image on this device, loaded when the dialog opens.
function useStoredSize(img) {
    const [size, setSize] = useState(null);
    useEffect(() => {
        if (!isLocal(img)) return;
        let current = true;
        loadImage(img)
            .then(blob => current && blob && setSize(blob.size))
            .catch(() => {});
        return () => {
            current = false;
        };
    }, [img]);
    return size;
}

function Row({ label, children }) {
    return (
        <Box sx={{ display: "contents" }}>
            <Typography component="dt" variant="body2" color="text.secondary">
                {label}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>
                {children}
            </Typography>
        </Box>
    );
}

function Details({ pictogram }) {
    const t = useT();
    const { language } = useLanguage();
    const { img, credit } = pictogram;
    const source = pictureSource(img);
    const bytes = useStoredSize(img);
    const [pixels, setPixels] = useState(null);
    const src = useImageSrc(img);

    return (
        <>
            {/* As wide as the dialog: out to its edges, past the content's
                padding. Square, but never so tall that the details below
                are pushed off a short (landscape) screen. */}
            <Box
                component="img"
                src={src ?? undefined}
                alt={pictogram.text}
                data-testid="picture-info-image"
                onLoad={e => setPixels([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
                sx={{
                    display: "block",
                    width: "calc(100% + 48px)",
                    mx: "-24px",
                    aspectRatio: "1",
                    maxHeight: "60vh",
                    objectFit: "contain",
                    bgcolor: "#fff",
                    mb: 2,
                }}
            />
            <Box component="dl" data-testid="picture-info" sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 1, m: 0 }}>
                <Row label={t("info.label")}>{pictogram.text}</Row>
                <Row label={t("info.source")}>{t(`info.source.${source}`)}</Row>
                {source === "arasaac" && (
                    <>
                        <Row label={t("info.number")}>{img.match(ARASAAC)[1]}</Row>
                        <Row label={t("info.author")}>Sergio Palao</Row>
                        <Row label={t("info.license")}>
                            <Link href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">
                                CC BY-NC-SA 4.0
                            </Link>
                        </Row>
                    </>
                )}
                {source === "commons" && credit && (
                    <>
                        <Row label={t("info.author")}>{credit.author}</Row>
                        {credit.license && <Row label={t("info.license")}>{credit.license}</Row>}
                        {credit.url && (
                            <Row label={t("info.page")}>
                                <Link href={credit.url} target="_blank" rel="noopener">
                                    commons.wikimedia.org
                                </Link>
                            </Row>
                        )}
                    </>
                )}
                {source === "web" && (
                    <>
                        <Row label={t("info.website")}>{new URL(img).hostname}</Row>
                        <Row label={t("info.address")}>{img}</Row>
                    </>
                )}
                {pixels && pixels[0] > 0 && <Row label={t("info.pixels")}>{`${pixels[0]} × ${pixels[1]}`}</Row>}
                {bytes != null && <Row label={t("info.size")}>{formatBytes(bytes, language)}</Row>}
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                {t(`info.note.${source}`)}
            </Typography>
        </>
    );
}

/** What's known about a pictogram's picture: source, licence, size. */
export default function PictureInfo({ pictogram, open, onClose }) {
    const t = useT();
    return (
        // Close to the screen's edges on a phone (16 px instead of MUI's 32),
        // so the picture can be as big as possible; at most 600 px wide.
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="sm"
            slotProps={{ paper: { sx: { m: 2, width: "calc(100% - 32px)" } } }}
        >
            <DialogTitle>{t("info.title")}</DialogTitle>
            <DialogContent sx={{ overflowX: "hidden" }}>{pictogram && <Details pictogram={pictogram} />}</DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t("add.close")}</Button>
            </DialogActions>
        </Dialog>
    );
}

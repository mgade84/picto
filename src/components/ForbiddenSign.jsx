import { Box } from "@mui/material";
import { useT } from "../i18n/languageContext";

import { FORBIDDEN } from "../print/forbidden";

// The red "not allowed" sign over a pictogram: a circle with a diagonal bar
// from top left to bottom right. In SVG, so it scales with any card or print
// cell; makePdf draws the same shape from the same FORBIDDEN proportions.

export default function ForbiddenSign({ sx }) {
    const t = useT();
    const r = FORBIDDEN.radius * 100;
    const d = r / Math.SQRT2;
    return (
        <Box
            component="svg"
            viewBox="0 0 100 100"
            role="img"
            aria-label={t("pictogram.forbidden")}
            data-testid="forbidden-sign"
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", ...sx }}
        >
            <g fill="none" stroke={FORBIDDEN.color} strokeWidth={FORBIDDEN.width * 100} strokeLinecap="butt">
                <circle cx="50" cy="50" r={r} />
                <line x1={50 - d} y1={50 - d} x2={50 + d} y2={50 + d} />
            </g>
        </Box>
    );
}

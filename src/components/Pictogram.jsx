import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Box, ButtonBase, CardMedia, InputBase, Paper, Typography } from "@mui/material";
import { useT } from "../i18n/languageContext";
import useImageSrc from "../images/useImageSrc";
import { FavoriteStar } from "./IconSelector";

// Keeps pointer and key events inside the label from reaching the card,
// whose drag-and-drop listeners would otherwise start a drag (e.g. on Space).
const isolate = {
    onPointerDown: e => e.stopPropagation(),
    onMouseDown: e => e.stopPropagation(),
    onTouchStart: e => e.stopPropagation(),
};

// Inline editor for the card's label. Enter or leaving the field saves,
// Escape cancels; an empty label is ignored.
function LabelEditor({ text, onSave, onCancel }) {
    const t = useT();
    const [value, setValue] = useState(text);

    const save = () => {
        const trimmed = value.trim();
        if (trimmed && trimmed !== text) onSave(trimmed);
        else onCancel();
    };

    return (
        <InputBase
            autoFocus
            fullWidth
            value={value}
            onChange={e => setValue(e.target.value)}
            onFocus={e => e.target.select()}
            onBlur={save}
            onKeyDown={e => {
                e.stopPropagation();
                if (e.key === "Enter") save();
                if (e.key === "Escape") onCancel();
            }}
            {...isolate}
            inputProps={{ "aria-label": t("pictogram.label"), style: { textAlign: "center" } }}
            sx={{ borderBottom: 2, borderColor: "primary.main", fontSize: "1.1rem", minHeight: 44 }}
        />
    );
}

function Label({ text, onRelabel, fontSize }) {
    const t = useT();
    const [editing, setEditing] = useState(false);

    if (editing) {
        return (
            <LabelEditor
                text={text}
                onSave={newText => {
                    onRelabel(newText);
                    setEditing(false);
                }}
                onCancel={() => setEditing(false)}
            />
        );
    }
    return (
        <ButtonBase
            aria-label={t("pictogram.edit", { label: text })}
            onClick={() => setEditing(true)}
            onKeyDown={e => e.stopPropagation()}
            sx={{ width: "100%", minHeight: 44, borderRadius: 1, "&:hover": { bgcolor: "action.hover" } }}
        >
            <Typography noWrap sx={{ fontSize, color: "inherit" }}>
                {text}
            </Typography>
        </ButtonBase>
    );
}

// A done card is faded and half the size, so the ones still to do stand out.
const FULL = { width: 200, picture: 180, font: "1.1rem" };
const DONE = { width: 100, picture: 90, font: "0.8rem" };

/**
 * A pictogram card. Extra props (drag listeners, ref, style) go to the card
 * itself. Without `onRelabel` the label is static (used for the drag overlay
 * and locked sequences). With `onToggleDone`, tapping the picture marks the
 * card done or not; `current` highlights the next card to do.
 */
export default function Pictogram({ data, onRelabel, onToggleDone, done, current, favorite, onToggleFavorite, dragging, overlay, sx, ...cardProps }) {
    const t = useT();
    const { img, text } = data;
    const src = useImageSrc(img);
    const size = done ? DONE : FULL;

    return (
        <Paper
            elevation={overlay ? 12 : 5}
            {...cardProps}
            sx={{
                position: "relative",
                width: size.width,
                m: "8px",
                // Little padding, so the picture gets the room.
                p: done ? "3px 3px 0" : "6px 6px 0",
                border: current ? "4px solid" : "2px solid",
                borderColor: done ? "grey.400" : current ? "primary.main" : "text.primary",
                color: done ? "text.secondary" : "text.primary",
                transition: "width 200ms, padding 200ms",
                cursor: overlay ? "grabbing" : "grab",
                opacity: dragging ? 0.3 : 1,
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
                touchAction: "manipulation",
                transform: overlay ? "rotate(2deg)" : undefined,
                "&:focus-visible": { outline: 3, outlineColor: "primary.main", outlineOffset: 2 },
                ...sx,
            }}
        >
            <Box sx={{ position: "relative" }}>
                <CardMedia
                    component="img"
                    image={src}
                    alt={text}
                    draggable={false}
                    sx={{
                        height: size.picture,
                        objectFit: "contain",
                        pointerEvents: "none",
                        opacity: done ? 0.35 : 1,
                        transition: "height 200ms, opacity 200ms",
                    }}
                />
                {done && (
                    <CheckCircleIcon
                        aria-hidden
                        data-testid="done-mark"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            m: "auto",
                            fontSize: size.picture * 0.6,
                            color: "success.main",
                            bgcolor: "#fff",
                            borderRadius: "50%",
                            pointerEvents: "none",
                        }}
                    />
                )}
                {onToggleDone && (
                    // Over the picture rather than around it, so the picture keeps
                    // its own name. A tap toggles; a long press still drags the card.
                    <ButtonBase
                        aria-label={t("progress.toggle", { label: text })}
                        aria-pressed={Boolean(done)}
                        onClick={onToggleDone}
                        // Space/Enter toggle here instead of starting a keyboard drag.
                        onKeyDown={e => e.stopPropagation()}
                        sx={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: 1,
                            "&.Mui-focusVisible": { outline: 3, outlineColor: "primary.main" },
                        }}
                    />
                )}
            </Box>
            {onToggleFavorite && !done && (
                // Its own button over the picture's corner; pressing it never
                // starts a drag or marks the card done.
                <FavoriteStar
                    label={text}
                    on={Boolean(favorite)}
                    onClick={onToggleFavorite}
                    {...isolate}
                    onKeyDown={e => e.stopPropagation()}
                    sx={{ position: "absolute", top: 0, right: 0, zIndex: 1 }}
                />
            )}
            {/* The label's tap target stays 44 px tall but overlaps the picture's
                edge and the card's bottom border, so the text sits close to both. */}
            <Box sx={{ position: "relative", textAlign: "center", mt: "-10px", mb: "-6px" }}>
                {onRelabel ? (
                    <Label text={text} onRelabel={onRelabel} fontSize={size.font} />
                ) : (
                    <Typography noWrap sx={{ fontSize: size.font, lineHeight: "44px", color: "inherit" }}>
                        {text}
                    </Typography>
                )}
            </Box>
        </Paper>
    );
}

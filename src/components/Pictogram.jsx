import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Box, ButtonBase, CardMedia, ListItemIcon, ListItemText, Menu, MenuItem, InputBase, Paper, Typography } from "@mui/material";
import { useT } from "../i18n/languageContext";
import useImageSrc from "../images/useImageSrc";
import MenuButton from "./MenuButton";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import BlockIcon from "@mui/icons-material/Block";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ForbiddenSign from "./ForbiddenSign";
import PictureInfo from "./PictureInfo";
import { SIDE_MARGIN, useCardSizes } from "./cardSize";

// Keeps pointer and key events inside the label from reaching the card,
// whose drag-and-drop listeners would otherwise start a drag (e.g. on Space).
const isolate = {
    onPointerDown: e => e.stopPropagation(),
    onMouseDown: e => e.stopPropagation(),
    onTouchStart: e => e.stopPropagation(),
};

// Inline editor for the card's label. Enter or leaving the field saves,
// Escape cancels; an empty label is ignored.
function LabelEditor({ text, onSave, onCancel, size }) {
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
            sx={{ display: "flex", borderBottom: 2, borderColor: "primary.main", fontSize: size.font, minHeight: size.label }}
        />
    );
}

function Label({ text, onRelabel, size }) {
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
                size={size}
            />
        );
    }
    return (
        <ButtonBase
            aria-label={t("pictogram.edit", { label: text })}
            onClick={() => setEditing(true)}
            onKeyDown={e => e.stopPropagation()}
            // Block-level, so the line around it (24 px of body text) doesn't make
            // small cards taller than their label.
            sx={{ display: "flex", width: "100%", height: size.label, borderRadius: `${size.radius}px`, "&:hover": { bgcolor: "action.hover" } }}
        >
            <Typography noWrap sx={{ fontSize: size.font, color: "inherit" }}>
                {text}
            </Typography>
        </ButtonBase>
    );
}

/**
 * A pictogram card. Extra props (drag listeners, ref, style) go to the card
 * itself. Without `onRelabel` the label is static (used for the drag overlay
 * and locked sequences). With `onToggleDone`, tapping the picture marks the
 * card done or not; `current` highlights the next card to do.
 */
export default function Pictogram({
    data,
    onRelabel,
    onToggleDone,
    done,
    current,
    favorite,
    onToggleFavorite,
    onToggleForbidden,
    dragging,
    overlay,
    sx,
    ...cardProps
}) {
    const t = useT();
    const { img, text, forbidden } = data;
    // The card's ⋮ menu and the picture info dialog. Both render next to the
    // card, not inside it, so their clicks and keys never reach the card's
    // drag-and-drop or Delete handling.
    const [menuAnchor, setMenuAnchor] = useState(null);
    const [info, setInfo] = useState(false);
    const hasMenu = Boolean(onToggleFavorite || onToggleForbidden) && !done;
    const closeMenu = () => setMenuAnchor(null);
    const pick = fn => () => {
        closeMenu();
        fn();
    };
    const src = useImageSrc(img);
    const sizes = useCardSizes();
    const size = done ? sizes.done : sizes.full;

    return (
        <>
            <Paper
                elevation={overlay ? 12 : 5}
                {...cardProps}
                sx={{
                    position: "relative",
                    // Square (border-box, from CssBaseline), like the printed
                    // cards: the picture takes what the label leaves.
                    width: size.width,
                    height: size.width,
                    display: "flex",
                    flexDirection: "column",
                    // Spacing and everything inside follow the card's size (zoom).
                    m: `${size.gap}px ${SIDE_MARGIN}px`,
                    // Little padding, so the picture gets the room.
                    p: `${size.padding}px ${size.padding}px 0`,
                    border: `${current ? size.currentBorder : size.border}px solid`,
                    borderRadius: `${size.radius}px`,
                    borderColor: done ? "grey.400" : current ? "primary.main" : "text.primary",
                    color: done ? "text.secondary" : "text.primary",
                    transition: "width 200ms, height 200ms, padding 200ms, margin 200ms",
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
                <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
                    <CardMedia
                        component="img"
                        image={src}
                        alt={text}
                        draggable={false}
                        sx={{
                            height: "100%",
                            objectFit: "contain",
                            pointerEvents: "none",
                            opacity: done ? 0.35 : 1,
                            transition: "opacity 200ms",
                        }}
                    />
                    {forbidden && <ForbiddenSign sx={{ opacity: done ? 0.5 : 1 }} />}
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
                {hasMenu && (
                    // Its own button over the picture's corner; pressing it never
                    // starts a drag or marks the card done.
                    <MenuButton
                        label={t("card.menu", { label: text })}
                        size={size.menu}
                        iconSize={size.menuIcon}
                        open={Boolean(menuAnchor)}
                        onClick={e => setMenuAnchor(e.currentTarget)}
                        {...isolate}
                        onKeyDown={e => e.stopPropagation()}
                    />
                )}
                {/* The label's tap target stays 44 px tall but overlaps the picture's
                    edge and the card's bottom border, so the text sits close to both. */}
                <Box
                    sx={{
                        position: "relative",
                        flexShrink: 0,
                        textAlign: "center",
                        mt: `${size.labelTop}px`,
                        mb: `${size.labelBottom}px`,
                    }}
                >
                    {onRelabel ? (
                        <Label text={text} onRelabel={onRelabel} size={size} />
                    ) : (
                        <Typography noWrap sx={{ fontSize: size.font, lineHeight: `${size.label}px`, color: "inherit" }}>
                            {text}
                        </Typography>
                    )}
                </Box>
            </Paper>
            {hasMenu && (
                <Menu
                    anchorEl={menuAnchor}
                    open={Boolean(menuAnchor)}
                    onClose={closeMenu}
                    anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                    transformOrigin={{ vertical: "top", horizontal: "right" }}
                >
                    {onToggleFavorite && (
                        <MenuItem onClick={pick(onToggleFavorite)}>
                            <ListItemIcon>{favorite ? <StarIcon /> : <StarBorderIcon />}</ListItemIcon>
                            <ListItemText>{t(favorite ? "card.favoriteRemove" : "card.favoriteAdd")}</ListItemText>
                        </MenuItem>
                    )}
                    {onToggleForbidden && (
                        <MenuItem onClick={pick(onToggleForbidden)}>
                            <ListItemIcon>
                                <BlockIcon sx={{ color: forbidden ? undefined : "#d32f2f" }} />
                            </ListItemIcon>
                            <ListItemText>{t(forbidden ? "card.forbiddenRemove" : "card.forbiddenAdd")}</ListItemText>
                        </MenuItem>
                    )}
                    <MenuItem onClick={pick(() => setInfo(true))}>
                        <ListItemIcon>
                            <InfoOutlinedIcon />
                        </ListItemIcon>
                        <ListItemText>{t("card.info")}</ListItemText>
                    </MenuItem>
                </Menu>
            )}
            {hasMenu && <PictureInfo pictogram={data} open={info} onClose={() => setInfo(false)} />}
        </>
    );
}

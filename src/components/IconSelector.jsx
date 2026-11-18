import { Box, Button, IconButton } from "@mui/material";
import StarIcon from "@mui/icons-material/Star";
import { useFavorites } from "../context/favoritesContext";
import { useT } from "../i18n/languageContext";
import useImageSrc from "../images/useImageSrc";

export function TileImage({ img }) {
    return (
        <Box
            component="img"
            src={useImageSrc(img) ?? undefined}
            alt=""
            loading="lazy"
            sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
        />
    );
}

// The star in a tile's or card's corner: its own 44 px button, with the star
// itself tucked into the top-right corner of it. White with a thin black
// outline, or black with a thin white outline when it's a favourite.
export function FavoriteStar({ label, on, onClick, sx, ...rest }) {
    const t = useT();
    return (
        <IconButton
            aria-label={t("fav.toggle", { label })}
            aria-pressed={on}
            onClick={onClick}
            {...rest}
            sx={{
                width: 44,
                height: 44,
                p: "2px",
                borderRadius: 1,
                justifyContent: "flex-end",
                alignItems: "flex-start",
                "& svg": { fontSize: 20, color: on ? "#000" : "#fff" },
                // A thin outline in the opposite colour, so either star shows on any picture.
                "& svg path": { stroke: on ? "#fff" : "#000", strokeWidth: 1.2, strokeLinejoin: "round" },
                ...sx,
            }}
        >
            <StarIcon />
        </IconButton>
    );
}

// Square tiles that fill the width (3 across on a small phone), with little
// padding so the picture gets the room. Thumbnails are 300-330 px, so they
// stay sharp at this size. Tapping a tile selects or deselects it; selected
// tiles show their place in the order they'll be added. The star in the
// corner marks the picture as a favourite.
export default function IconSelector({ icons, selected, onToggle, testId = "search-results" }) {
    const t = useT();
    const { isFavorite, toggleFavorite } = useFavorites();
    const order = new Map(selected.map((icon, i) => [icon.id, i + 1]));
    return (
        <Box
            data-testid={testId}
            sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 0.75 }}
        >
            {icons.map(icon => {
                const place = order.get(icon.id);
                const label = icon.title ?? icon.text;
                const favorite = isFavorite(icon.img);
                return (
                    <Box key={icon.id} sx={{ position: "relative" }}>
                        <Button
                            variant="outlined"
                            onClick={() => onToggle(icon)}
                            title={label}
                            aria-label={t("add.icon", { text: label })}
                            aria-pressed={Boolean(place)}
                            sx={{
                                p: 0.5,
                                minWidth: 0,
                                width: "100%",
                                aspectRatio: "1",
                                borderColor: place ? "primary.main" : "divider",
                                borderWidth: place ? 3 : 1,
                                bgcolor: place ? "action.selected" : undefined,
                                "&:hover": { borderWidth: place ? 3 : 1 },
                            }}
                        >
                            <TileImage img={icon.thumb ?? icon.img} />
                            {place && (
                                <Box
                                    aria-hidden
                                    data-testid="selection-badge"
                                    sx={{
                                        position: "absolute",
                                        top: 4,
                                        left: 4,
                                        minWidth: 26,
                                        height: 26,
                                        px: 0.5,
                                        borderRadius: 13,
                                        bgcolor: "primary.main",
                                        color: "primary.contrastText",
                                        fontWeight: 700,
                                        fontSize: "0.9rem",
                                        lineHeight: "26px",
                                        textAlign: "center",
                                    }}
                                >
                                    {place}
                                </Box>
                            )}
                        </Button>
                        <FavoriteStar
                            label={label}
                            on={favorite}
                            onClick={() =>
                                toggleFavorite({ img: icon.img, text: icon.text, thumb: icon.thumb, credit: icon.credit })
                            }
                            sx={{ position: "absolute", top: 0, right: 0 }}
                        />
                    </Box>
                );
            })}
        </Box>
    );
}

import { Box, Button } from "@mui/material";
import { useT } from "../i18n/languageContext";

// Square tiles that fill the width (3 across on a small phone), with little
// padding so the picture gets the room. Thumbnails are 300-330 px, so they
// stay sharp at this size. Tapping a tile selects or deselects it; selected
// tiles show their place in the order they'll be added.
export default function IconSelector({ icons, selected, onToggle }) {
    const t = useT();
    const order = new Map(selected.map((icon, i) => [icon.id, i + 1]));
    return (
        <Box
            data-testid="search-results"
            sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 0.75 }}
        >
            {icons.map(icon => {
                const place = order.get(icon.id);
                return (
                    <Button
                        key={icon.id}
                        variant="outlined"
                        onClick={() => onToggle(icon)}
                        title={icon.title ?? icon.text}
                        aria-label={t("add.icon", { text: icon.title ?? icon.text })}
                        aria-pressed={Boolean(place)}
                        sx={{
                            position: "relative",
                            p: 0.5,
                            minWidth: 0,
                            aspectRatio: "1",
                            borderColor: place ? "primary.main" : "divider",
                            borderWidth: place ? 3 : 1,
                            bgcolor: place ? "action.selected" : undefined,
                            "&:hover": { borderWidth: place ? 3 : 1 },
                        }}
                    >
                        <Box
                            component="img"
                            src={icon.thumb}
                            alt=""
                            loading="lazy"
                            sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
                        />
                        {place && (
                            <Box
                                aria-hidden
                                data-testid="selection-badge"
                                sx={{
                                    position: "absolute",
                                    top: 4,
                                    right: 4,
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
                );
            })}
        </Box>
    );
}

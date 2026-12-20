import { useState } from "react";
import { Box, Button, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import HistoryToggleOffIcon from "@mui/icons-material/HistoryToggleOff";
import MenuButton from "./MenuButton";
import PictureInfo from "./PictureInfo";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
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

// Square tiles that fill the width (3 across on a small phone), with little
// padding so the picture gets the room. Thumbnails are 300-330 px, so they
// stay sharp at this size. Tapping a tile selects or deselects it; selected
// tiles show their place in the order they'll be added. The ⋮ in the corner
// opens a menu (favourite, picture info, and with `onRemoveRecent` "Remove
// from recently used"), and a small star shows favourites.
export default function IconSelector({ icons, selected, onToggle, onRemoveRecent, testId = "search-results" }) {
    const t = useT();
    const { isFavorite, toggleFavorite } = useFavorites();
    const order = new Map(selected.map((icon, i) => [icon.id, i + 1]));
    // One menu and one info dialog for the grid: { icon, anchor } of the tile.
    const [menu, setMenu] = useState(null);
    // The info dialog keeps its icon while it fades out.
    const [info, setInfo] = useState({ icon: null, open: false });
    const menuIcon = menu?.icon;
    const menuFavorite = menuIcon ? isFavorite(menuIcon.img) : false;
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
                        {favorite && (
                            <StarIcon
                                aria-hidden
                                data-testid="favorite-mark"
                                sx={{
                                    position: "absolute",
                                    right: 4,
                                    bottom: 4,
                                    fontSize: 18,
                                    color: "#000",
                                    pointerEvents: "none",
                                    "& path": { stroke: "#fff", strokeWidth: 1.2 },
                                }}
                            />
                        )}
                        <MenuButton
                            label={t("card.menu", { label })}
                            open={menuIcon?.id === icon.id}
                            onClick={e => setMenu({ icon, anchor: e.currentTarget })}
                        />
                    </Box>
                );
            })}
            <Menu
                anchorEl={menu?.anchor}
                open={Boolean(menu)}
                onClose={() => setMenu(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
                <MenuItem
                    onClick={() => {
                        const { img, text, thumb, credit } = menuIcon;
                        toggleFavorite({ img, text, thumb, credit });
                        setMenu(null);
                    }}
                >
                    <ListItemIcon>{menuFavorite ? <StarIcon /> : <StarBorderIcon />}</ListItemIcon>
                    <ListItemText>{t(menuFavorite ? "card.favoriteRemove" : "card.favoriteAdd")}</ListItemText>
                </MenuItem>
                {onRemoveRecent && (
                    <MenuItem
                        onClick={() => {
                            onRemoveRecent(menuIcon);
                            setMenu(null);
                        }}
                    >
                        <ListItemIcon>
                            <HistoryToggleOffIcon />
                        </ListItemIcon>
                        <ListItemText>{t("card.recentRemove")}</ListItemText>
                    </MenuItem>
                )}
                <MenuItem
                    onClick={() => {
                        setInfo({ icon: menuIcon, open: true });
                        setMenu(null);
                    }}
                >
                    <ListItemIcon>
                        <InfoOutlinedIcon />
                    </ListItemIcon>
                    <ListItemText>{t("card.info")}</ListItemText>
                </MenuItem>
            </Menu>
            <PictureInfo pictogram={info.icon} open={info.open} onClose={() => setInfo(i => ({ ...i, open: false }))} />
        </Box>
    );
}

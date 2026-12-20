import { useEffect, useRef, useState } from "react";
import { getAdderMemory, rememberAdder } from "../hooks/searchMemory";
import {
    Box,
    Button,
    ButtonBase,
    CircularProgress,
    Dialog,
    DialogTitle,
    IconButton,
    InputBase,
    Paper,
    Tab,
    Tabs,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import useArasaacSearch from "../hooks/useArasaacSearch";
import useCommonsSearch from "../images/useCommonsSearch";
import OwnImageForm from "./OwnImageForm";
import UrlImageForm from "./UrlImageForm";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import StarIcon from "@mui/icons-material/Star";
import { useFavorites } from "../context/favoritesContext";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import LinkIcon from "@mui/icons-material/Link";
import { useLanguage, useT } from "../i18n/languageContext";
import { SEARCH_LOCALES } from "../i18n/strings";
import IconSelector, { TileImage } from "./IconSelector";

// The search box. Its text belongs to the dialog, so it survives switching tabs.
function SearchForm({ value, onChange, onSearch }) {
    const t = useT();

    const handleSubmit = e => {
        e.preventDefault();
        onSearch(value);
    };

    return (
        // Stays at the top while the results scroll under it, on a solid band
        // so nothing shows around it.
        <Box sx={{ position: "sticky", top: 0, zIndex: 2, bgcolor: "background.paper", px: 1, py: 0.75 }}>
            <Paper
                component="form"
                role="search"
                onSubmit={handleSubmit}
                sx={{ p: "2px 4px", display: "flex", alignItems: "center" }}
            >
                <InputBase
                    autoFocus
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    sx={{ ml: 1, flex: 1 }}
                    placeholder={t("add.placeholder")}
                    inputProps={{ "aria-label": t("add.searchLabel") }}
                />
                <IconButton type="submit" sx={{ p: "10px" }} aria-label={t("add.search")}>
                    <SearchIcon />
                </IconButton>
            </Paper>
        </Box>
    );
}

function Results({ loading, error, icons, query, selected, onToggle, caption }) {
    const t = useT();
    if (loading) return <CircularProgress sx={{ m: 2 }} aria-label={t("add.searching")} />;
    if (error) return <Typography color="error">{t("add.failed", { error })}</Typography>;
    if (icons?.length === 0) return <Typography>{t("add.none", { query })}</Typography>;
    if (!icons) return null;
    return (
        <>
            {caption && (
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
                    {caption}
                </Typography>
            )}
            <IconSelector icons={icons} selected={selected} onToggle={onToggle} />
        </>
    );
}

// These live inside the Dialog, which unmounts its children when closed, so
// queries reset every time the dialog is reopened.
function PictogramSearch({ search, selected, onToggle }) {
    const t = useT();
    const { language } = useLanguage();
    const locales = SEARCH_LOCALES[language];
    const { query } = search;
    const { loading, icons, locale, error } = useArasaacSearch(query, locales);
    const hint = t("add.hint");

    return (
        <>
            <SearchForm {...search.form} />
            {hint && !icons && (
                <Typography variant="body2" color="text.secondary" sx={{ mx: 1.5, mt: 1 }}>
                    {hint}
                </Typography>
            )}
            <Box sx={{ px: 1, pt: 0.5, pb: 1, textAlign: "center" }}>
                <Results
                    {...{ loading, error, icons, query, selected, onToggle }}
                    caption={locales.length > 1 && locale && t("add.resultsIn", { language: t(`language.${locale}`) })}
                />
            </Box>
        </>
    );
}

function PhotoSearch({ search, selected, onToggle }) {
    const t = useT();
    const { query } = search;
    const { loading, icons, error } = useCommonsSearch(query);

    return (
        <>
            <SearchForm {...search.form} />
            {!icons && (
                <Typography variant="body2" color="text.secondary" sx={{ mx: 1.5, mt: 1 }}>
                    {t("add.photosHint")}
                </Typography>
            )}
            <Box sx={{ px: 1, pt: 0.5, pb: 1, textAlign: "center" }}>
                <Results {...{ loading, error, icons, query, selected, onToggle }} />
            </Box>
        </>
    );
}

// Favourites (starred) and the pictograms added most recently, as
// selectable tiles like search results. Their ids are their pictures, so a
// picture in both lists is one selection.
const asIcon = item => ({ ...item, id: `img:${item.img}`, title: item.text });

function FavoritesTab({ selected, onToggle }) {
    const t = useT();
    const { favorites, recent, removeRecent } = useFavorites();
    const heading = { variant: "subtitle2", component: "h3", sx: { mx: 0.5, mt: 1, mb: 0.5, fontWeight: 600 } };
    return (
        <Box sx={{ px: 1, pb: 1 }}>
            <Typography {...heading}>{t("fav.title")}</Typography>
            {favorites.length ? (
                <IconSelector icons={favorites.map(asIcon)} selected={selected} onToggle={onToggle} testId="favorites" />
            ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mx: 0.5 }}>
                    {t("fav.empty")}
                </Typography>
            )}
            {recent.length > 0 && (
                <>
                    <Typography {...heading} sx={{ ...heading.sx, mt: 2 }}>
                        {t("fav.recent")}
                    </Typography>
                    <IconSelector
                        icons={recent.map(asIcon)}
                        selected={selected}
                        onToggle={onToggle}
                        onRemoveRecent={icon => removeRecent(icon.img)}
                        testId="recent"
                    />
                </>
            )}
        </Box>
    );
}

// The dialog's tabs and their icons.
const SOURCES = [
    ["favorites", StarIcon],
    ["pictograms", EmojiPeopleIcon],
    ["photos", PhotoLibraryIcon],
    ["own", PhotoCameraIcon],
    ["url", LinkIcon],
];
// Tabs that add one picture straight away instead of selecting results.
const DIRECT = ["own", "url"];

// Everything selected so far, in the order it will be added, whatever the
// current search shows: the selection is kept through new searches and
// between tabs. Tapping a thumbnail deselects it.
function SelectionTray({ selected, onToggle }) {
    const t = useT();
    const row = useRef(null);
    // Newly selected pictograms appear at the end: keep them in view.
    useEffect(() => {
        const el = row.current;
        if (el) el.scrollLeft = el.scrollWidth;
    }, [selected.length]);
    return (
        <Box
            ref={row}
            role="list"
            aria-label={t("add.selection")}
            data-testid="selection-tray"
            sx={{ display: "flex", gap: 0.75, overflowX: "auto", pb: 1, mb: 0.5 }}
        >
            {selected.map((icon, i) => {
                const label = icon.title ?? icon.text;
                return (
                    <Box role="listitem" key={icon.id} sx={{ flexShrink: 0 }}>
                        <ButtonBase
                            aria-label={t("add.deselect", { label })}
                            title={label}
                            onClick={() => onToggle(icon)}
                            sx={{
                                position: "relative",
                                width: 48,
                                height: 48,
                                p: "3px",
                                border: 2,
                                borderColor: "primary.main",
                                borderRadius: 1,
                                bgcolor: "background.paper",
                            }}
                        >
                            <TileImage img={icon.thumb ?? icon.img} />
                            <Box
                                aria-hidden
                                sx={{
                                    position: "absolute",
                                    right: -2,
                                    bottom: -2,
                                    minWidth: 18,
                                    height: 18,
                                    px: 0.25,
                                    borderRadius: 9,
                                    bgcolor: "primary.main",
                                    color: "primary.contrastText",
                                    fontSize: "0.7rem",
                                    fontWeight: 700,
                                    lineHeight: "18px",
                                    textAlign: "center",
                                }}
                            >
                                {i + 1}
                            </Box>
                        </ButtonBase>
                    </Box>
                );
            })}
        </Box>
    );
}

// The dialog's contents. The Dialog unmounts them when closed, so the
// selection starts empty every time it opens; the tab and the search term
// come back from the session's memory (and the results from its cache).
function AdderContent({ onAdd, onClose }) {
    const t = useT();
    // Chosen search results, in the order they'll be added. Kept across new
    // searches and between the Pictograms and Photos tabs.
    const [selected, setSelected] = useState([]);
    // One search term for the Pictograms and Photos tabs: what's typed, and
    // what was last searched for. Both survive switching tabs, and switching
    // searches the new tab for what's in the box.
    const { favorites } = useFavorites();
    // The tab used last this session; the first time, Favourites if there
    // are any, otherwise pictogram search.
    const [source, setSource] = useState(() => getAdderMemory().source ?? (favorites.length ? "favorites" : "pictograms"));
    const [text, setText] = useState(() => getAdderMemory().text);
    const [query, setQuery] = useState(() => getAdderMemory().query);
    useEffect(() => rememberAdder({ source, text, query }), [source, text, query]);
    const search = { query, form: { value: text, onChange: setText, onSearch: setQuery } };
    const switchTab = tab => {
        setSource(tab);
        setQuery(text);
    };

    const toggle = icon =>
        setSelected(list => (list.some(i => i.id === icon.id) ? list.filter(i => i.id !== icon.id) : [...list, icon]));

    const addAll = extra => {
        onAdd([...selected, ...extra]);
        onClose();
    };

    return (
        <>
            <DialogTitle sx={{ pr: 6, flexShrink: 0 }}>
                {t("add.title")}
                <IconButton aria-label={t("add.close")} onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <Tabs
                value={source}
                onChange={(e, v) => switchTab(v)}
                variant="fullWidth"
                // Never squeezed by long content: only the area below scrolls.
                sx={{ borderBottom: 1, borderColor: "divider", flexShrink: 0 }}
            >
                {SOURCES.map(([s, Icon]) => (
                    <Tab
                        key={s}
                        value={s}
                        icon={<Icon />}
                        label={t(`add.tab.${s}`)}
                        // Four tabs share a phone's width: small label under the icon.
                        sx={{ minWidth: 0, px: 0.5, fontSize: "0.75rem", lineHeight: 1.2, textTransform: "none" }}
                    />
                ))}
            </Tabs>
            <Box data-testid="adder-scroll" sx={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}>
                {source === "favorites" && <FavoritesTab selected={selected} onToggle={toggle} />}
                {source === "pictograms" && <PictogramSearch search={search} selected={selected} onToggle={toggle} />}
                {source === "photos" && <PhotoSearch search={search} selected={selected} onToggle={toggle} />}
                {/* Own images and links are added straight away, after anything already selected. */}
                {source === "own" && <OwnImageForm onAdd={icon => addAll([icon])} />}
                {source === "url" && <UrlImageForm onAdd={icon => addAll([icon])} />}
            </Box>
            {selected.length > 0 && !DIRECT.includes(source) && (
                <Box
                    sx={{
                        flexShrink: 0,
                        px: 1.5,
                        py: 1,
                        bgcolor: "background.paper",
                        borderTop: 1,
                        borderColor: "divider",
                        zIndex: 1,
                    }}
                >
                    <SelectionTray selected={selected} onToggle={toggle} />
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                        <Button onClick={() => setSelected([])}>{t("add.clearSelection")}</Button>
                        <Button variant="contained" startIcon={<AddIcon />} onClick={() => addAll([])}>
                            {t("add.addSelected", { n: selected.length })}
                        </Button>
                    </Box>
                </Box>
            )}
        </>
    );
}

/**
 * The "Add a pictogram" dialog. `onAdd` gets the chosen icons, in order, in
 * one call. Opened by the + button (see SortablePictograms).
 */
export default function PictoAdder({ open, onClose, onAdd }) {
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));

    return (
        <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
            <AdderContent onAdd={onAdd} onClose={onClose} />
        </Dialog>
    );
}

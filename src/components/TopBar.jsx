import { useState } from "react";
import { Link, useMatch } from "react-router";
import { AppBar, IconButton, Toolbar, Tooltip, Typography } from "@mui/material";
import ShareIcon from "@mui/icons-material/Share";
import PrintIcon from "@mui/icons-material/Print";
import MenuIcon from "@mui/icons-material/Menu";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import { useDrawerUpdate } from "../context/drawerContext";
import { useEditLock } from "../context/editLockContext";
import { useT } from "../i18n/languageContext";
import { AppName, Pages, printPath } from "../SiteMap";
import { useCollections } from "../context/collectionsContext";
import ShareDialog from "./ShareDialog";

function LockButton() {
    const t = useT();
    const { locked, toggle } = useEditLock();

    // A toggle button: a constant name plus aria-pressed, so screen readers
    // announce "Lock editing, pressed/not pressed".
    return (
        <Tooltip title={t(locked ? "lock.tooltipLocked" : "lock.tooltipUnlocked")}>
            <IconButton
                edge="end"
                color="inherit"
                aria-label={t("lock.label")}
                aria-pressed={locked}
                onClick={toggle}
            >
                {locked ? <LockIcon /> : <LockOpenIcon />}
            </IconButton>
        </Tooltip>
    );
}

// On a sequence's page: print or share it. Neither changes anything, so
// they're there when editing is locked too.
function SequenceActions() {
    const t = useT();
    const match = useMatch(Pages.sequence);
    const { collections } = useCollections();
    const [open, setOpen] = useState(false);
    const sequence = match && collections.find(c => c.id === match.params.id);
    if (!sequence) return null;
    return (
        <>
            <IconButton
                color="inherit"
                component={Link}
                to={printPath(sequence.id)}
                aria-label={t("list.print", { name: sequence.name })}
            >
                <PrintIcon />
            </IconButton>
            <IconButton color="inherit" aria-label={t("share.button")} onClick={() => setOpen(true)}>
                <ShareIcon />
            </IconButton>
            <ShareDialog sequence={sequence} open={open} onClose={() => setOpen(false)} />
        </>
    );
}

export default function TopBar() {
    const t = useT();
    const setOpenDrawer = useDrawerUpdate();

    return (
        <AppBar position="sticky">
            <Toolbar>
                <IconButton
                    edge="start"
                    color="inherit"
                    aria-label={t("menu.open")}
                    sx={{ mr: 2 }}
                    onClick={() => setOpenDrawer(true)}
                >
                    <MenuIcon />
                </IconButton>
                <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
                    {AppName}
                </Typography>
                <SequenceActions />
                <LockButton />
            </Toolbar>
        </AppBar>
    );
}

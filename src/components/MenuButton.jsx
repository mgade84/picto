import { IconButton } from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";

/**
 * The ⋮ button in the top-right corner of cards and search results: a 44 px
 * tap target (on cards it follows the card's size) with the dots tucked into its corner, white with a thin black
 * outline so they show on any picture. Extra props (event handlers) go to
 * the button.
 */
export default function MenuButton({ label, open, size = 44, iconSize = 22, sx, ...rest }) {
    return (
        <IconButton
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={open}
            {...rest}
            sx={{
                position: "absolute",
                top: 0,
                right: 0,
                zIndex: 1,
                width: size,
                height: size,
                p: "2px",
                borderRadius: 1,
                justifyContent: "flex-end",
                alignItems: "flex-start",
                "& svg": { fontSize: iconSize, color: "#fff" },
                "& svg path": { stroke: "#000", strokeWidth: 1.2 },
                ...sx,
            }}
        >
            <MoreVertIcon />
        </IconButton>
    );
}

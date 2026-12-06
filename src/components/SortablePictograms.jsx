import { useEffect, useRef, useState } from "react";
import { Box, Fab } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    closestCenter,
    pointerWithin,
    useDraggable,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Pictogram from "./Pictogram";
import { SIDE_MARGIN, useCardSizes } from "./cardSize";
import TrashBin, { BIN_ID } from "./TrashBin";
import { useT } from "../i18n/languageContext";

// The floating + button can be dragged into the list to add pictograms there.
export const NEW_ID = "new-pictogram";
// The gap opened where the new pictograms will go: as wide as a card and
// half as tall as it is wide, with a card's spacing (so it follows the zoom).
function placeholderSize(card) {
    const height = Math.round(card.width / 2);
    return { height, space: height + 2 * card.gap };
}
// While dragging +, the page scrolls when the pointer is this close to the
// top or bottom of the window (the + button is fixed, so dnd-kit's own
// auto-scrolling doesn't apply).
const SCROLL_EDGE = 90;
const SCROLL_STEP = 14;

function pointerOf(event) {
    const p = event?.touches?.[0] ?? event?.changedTouches?.[0] ?? event;
    return { x: p?.clientX ?? 0, y: p?.clientY ?? 0 };
}

// The bin wins when the pointer is inside it; otherwise reorder against the
// nearest card. Keyboard drags have no pointer, so they only ever reorder.
// Dragging + needs no drop target: the gap shows where it goes.
function collisionDetection(args) {
    if (args.active.id === NEW_ID) return [];
    const bin = args.droppableContainers.filter(c => c.id === BIN_ID);
    const cards = args.droppableContainers.filter(c => c.id !== BIN_ID);
    const overBin = pointerWithin({ ...args, droppableContainers: bin });
    return overBin.length > 0 ? overBin : closestCenter({ ...args, droppableContainers: cards });
}

function SortablePictogram({ data, onRelabel, onDelete, onToggleDone, done, current, favorite, onToggleFavorite, onToggleForbidden, nodeRef }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: data.id });

    return (
        <Pictogram
            ref={node => {
                setNodeRef(node);
                nodeRef(node);
            }}
            data={data}
            onRelabel={onRelabel}
            onToggleDone={onToggleDone}
            done={done}
            current={current}
            favorite={favorite}
            onToggleFavorite={onToggleFavorite}
            onToggleForbidden={onToggleForbidden}
            dragging={isDragging}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            {...attributes}
            {...listeners}
            aria-label={data.text}
            onKeyDown={e => {
                // Delete/Backspace on the focused card deletes it (keyboard
                // alternative to dragging onto the bin).
                if (e.target === e.currentTarget && (e.key === "Delete" || e.key === "Backspace")) {
                    e.preventDefault();
                    onDelete();
                    return;
                }
                listeners.onKeyDown?.(e);
            }}
        />
    );
}

// Where the new pictograms will go while + is dragged.
function Placeholder({ card }) {
    const { height } = placeholderSize(card);
    return (
        <Box
            data-testid="insert-placeholder"
            aria-hidden
            sx={{
                width: card.width,
                height,
                m: `${card.gap}px ${SIDE_MARGIN}px`,
                flexShrink: 0,
                border: `${Math.max(1.5, 3 * card.scale)}px dashed`,
                borderColor: "primary.main",
                borderRadius: `${8 * card.scale}px`,
                bgcolor: "action.hover",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "primary.main",
                "& svg": { fontSize: Math.min(48, height * 0.6) },
            }}
        >
            <AddIcon />
        </Box>
    );
}

// The floating + button: a tap (or Enter) adds at the end; a long press
// (touch) or a drag (mouse) picks it up to add in between.
function AddButton({ hidden, onClick, fabRef }) {
    const t = useT();
    const { setNodeRef, listeners, isDragging } = useDraggable({ id: NEW_ID });
    // Mouse and touch only, no keyboard dragging: Enter and Space just open
    // the dialog.
    const pointerListeners = { onMouseDown: listeners?.onMouseDown, onTouchStart: listeners?.onTouchStart };
    return (
        <Fab
            ref={node => {
                setNodeRef(node);
                fabRef.current = node;
            }}
            color="primary"
            aria-label={t("add.button")}
            {...pointerListeners}
            onClick={onClick}
            sx={{
                position: "fixed",
                right: 16,
                bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
                visibility: hidden ? "hidden" : "visible",
                opacity: isDragging ? 0.3 : 1,
                WebkitTouchCallout: "none",
                userSelect: "none",
            }}
        >
            <AddIcon />
        </Fab>
    );
}

/**
 * Drag-and-drop list of pictogram cards: drag to reorder, drop on the bin
 * (shown while dragging) to delete. Mouse drags start after 8px of movement,
 * touch drags after a 250ms press so the page can still be scrolled.
 * Also renders the floating + button: `onAdd(index)` asks for pictograms to
 * be added at `index`, or at the end when it's null.
 */
export default function SortablePictograms({ pictograms, onReorder, onDelete, onRelabel, onToggleDone, isDone, currentId, onAdd, isFavorite, onToggleFavorite, onToggleForbidden }) {
    const t = useT();
    const [active, setActive] = useState(null); // { id, keyboard }
    const [overBin, setOverBin] = useState(false);
    // While + is dragged: where the gap is (index among the cards), or null.
    const [insertAt, setInsertAt] = useState(null);
    const drag = useRef({ start: null, pointer: null, fab: null, frame: 0, insertAt: null, leftFab: false });
    const cardNodes = useRef(new Map());
    const { full: card } = useCardSizes();
    const gapSpace = placeholderSize(card).space;
    const suppressClick = useRef(false);
    const fabRef = useRef(null);

    // Index the new pictograms would get for the pointer's height: the number
    // of cards whose middle is above it. Cards below the gap are measured as
    // if it weren't there.
    const indexAt = y => {
        let index = 0;
        pictograms.forEach((p, i) => {
            const rect = cardNodes.current.get(p.id)?.getBoundingClientRect();
            if (!rect) return;
            const shift = drag.current.insertAt != null && i >= drag.current.insertAt ? gapSpace : 0;
            if (rect.top - shift + rect.height / 2 < y) index = i + 1;
        });
        return index;
    };
    const updateInsertAt = () => {
        const index = indexAt(drag.current.pointer.y);
        if (index !== drag.current.insertAt) {
            drag.current.insertAt = index;
            setInsertAt(index);
        }
    };
    // Scrolls near the window's edges and keeps the gap under the pointer.
    // It only starts once the pointer has left the + button, which sits at
    // the bottom edge.
    const tick = () => {
        const d = drag.current;
        const { y } = d.pointer;
        if (y < window.innerHeight - 2 * SCROLL_EDGE) d.leftFab = true;
        if (d.leftFab) {
            if (y < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
            else if (y > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
        }
        updateInsertAt();
        d.frame = requestAnimationFrame(tick);
    };
    const stopTicking = () => {
        cancelAnimationFrame(drag.current.frame);
        drag.current.insertAt = null;
        setInsertAt(null);
    };
    useEffect(() => {
        const d = drag.current;
        return () => cancelAnimationFrame(d.frame);
    }, []);

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const label = id => pictograms.find(p => p.id === id)?.text ?? "";
    const position = id => ({
        pos: pictograms.findIndex(p => p.id === id) + 1,
        total: pictograms.length,
    });
    const announcements = {
        onDragStart: ({ active }) =>
            active.id === NEW_ID
                ? t("dnd.newStart")
                : t("dnd.start", { label: label(active.id), ...position(active.id) }),
        onDragOver: ({ active, over }) =>
            active.id === NEW_ID
                ? undefined
                : over?.id === BIN_ID
                ? t("dnd.overBin", { label: label(active.id) })
                : over
                  ? t("dnd.over", { label: label(active.id), ...position(over.id) })
                  : undefined,
        onDragEnd: ({ active, over }) =>
            active.id === NEW_ID
                ? undefined
                : over?.id === BIN_ID
                ? t("dnd.endBin", { label: label(active.id) })
                : over
                  ? t("dnd.end", { label: label(active.id), ...position(over.id) })
                  : undefined,
        onDragCancel: ({ active }) =>
            active.id === NEW_ID ? t("dnd.newCancel") : t("dnd.cancel", { label: label(active.id) }),
    };

    const reset = () => {
        setActive(null);
        setOverBin(false);
        stopTicking();
    };

    const handleDragStart = ({ active, activatorEvent }) => {
        setActive({ id: active.id, keyboard: activatorEvent instanceof KeyboardEvent });
        if (active.id !== NEW_ID) return;
        const start = pointerOf(activatorEvent);
        Object.assign(drag.current, {
            start,
            pointer: start,
            fab: fabRef.current?.getBoundingClientRect() ?? null,
            insertAt: null,
            leftFab: false,
        });
        updateInsertAt();
        drag.current.frame = requestAnimationFrame(tick);
    };

    const handleDragMove = ({ active, delta }) => {
        if (active.id !== NEW_ID) return;
        const { start } = drag.current;
        drag.current.pointer = { x: start.x + delta.x, y: start.y + delta.y };
    };

    const handleDragEnd = ({ active, over }) => {
        if (active.id === NEW_ID) {
            const { pointer, fab } = drag.current;
            const index = drag.current.insertAt;
            // Dropped back on the button: nothing happens.
            const onFab =
                fab && pointer.x >= fab.left && pointer.x <= fab.right && pointer.y >= fab.top && pointer.y <= fab.bottom;
            reset();
            // The release can also count as a click on the button; ignore it.
            suppressClick.current = true;
            setTimeout(() => (suppressClick.current = false), 400);
            if (!onFab) onAdd(index);
            return;
        }
        reset();
        if (over?.id === BIN_ID) onDelete(active.id);
        else if (over && over.id !== active.id) onReorder(active.id, over.id);
    };

    const activePictogram = pictograms.find(p => p.id === active?.id);

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={collisionDetection}
            accessibility={{
                announcements,
                screenReaderInstructions: { draggable: t("dnd.instructions") },
            }}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragOver={({ over }) => setOverBin(over?.id === BIN_ID)}
            onDragEnd={handleDragEnd}
            onDragCancel={reset}
        >
            <SortableContext items={pictograms.map(p => p.id)} strategy={verticalListSortingStrategy}>
                {pictograms.flatMap((p, i) => [
                    ...(i === insertAt ? [<Placeholder key="insert-placeholder" card={card} />] : []),
                    <SortablePictogram
                        key={p.id}
                        data={p}
                        onRelabel={text => onRelabel(p.id, text)}
                        onDelete={() => onDelete(p.id)}
                        onToggleDone={onToggleDone && (() => onToggleDone(p.id))}
                        done={isDone(p.id)}
                        current={p.id === currentId}
                        favorite={isFavorite(p.img)}
                        onToggleFavorite={() => onToggleFavorite(p)}
                        onToggleForbidden={() => onToggleForbidden(p)}
                        nodeRef={node =>
                            node ? cardNodes.current.set(p.id, node) : cardNodes.current.delete(p.id)
                        }
                    />,
                ])}
                {insertAt != null && insertAt >= pictograms.length && <Placeholder key="insert-placeholder" card={card} />}
            </SortableContext>
            <TrashBin
                visible={Boolean(active) && !active.keyboard && active.id !== NEW_ID}
                disabled={active?.keyboard || active?.id === NEW_ID}
            />
            <AddButton
                // Out of the way of the bin while a card is dragged.
                hidden={Boolean(active) && active.id !== NEW_ID}
                onClick={() => !suppressClick.current && onAdd(null)}
                fabRef={fabRef}
            />
            {/* No drop animation into the bin: the card should just vanish. */}
            <DragOverlay dropAnimation={overBin || active?.id === NEW_ID ? null : undefined}>
                {active?.id === NEW_ID && (
                    <Fab color="primary" component="div" aria-hidden sx={{ transform: "scale(1.15)", boxShadow: 12, cursor: "grabbing" }}>
                        <AddIcon />
                    </Fab>
                )}
                {activePictogram && (
                    <Pictogram
                        data={activePictogram}
                        done={isDone(activePictogram.id)}
                        overlay
                        sx={{ m: 0, opacity: overBin ? 0.6 : 1, transform: overBin ? "scale(0.6)" : "rotate(2deg)", transition: "transform 120ms, opacity 120ms" }}
                    />
                )}
            </DragOverlay>
        </DndContext>
    );
}

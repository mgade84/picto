import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "./App";
import { LEGACY_KEY, STORAGE_KEY } from "./context/collectionsContext";
import { LANGUAGE_KEY } from "./i18n/languageContext";
import { LOCK_KEY } from "./context/editLockContext";
import { PREFERENCES_KEY } from "./context/preferencesContext";
import { isLocal, loadImage, saveImage } from "./images/imageStore";
import { decodeSequence, encodeSequence } from "./transfer/link";
import { buildExport, parseImport } from "./transfer/format";

// jsdom can't decode or draw images; the real processing is covered by e2e.
vi.mock("./images/processImage", () => ({
    processImage: vi.fn(async (file, { crop }) => new Blob([`processed:${crop ? "crop" : "whole"}`], { type: "image/jpeg" })),
}));

const DOG = { _id: 7202, keywords: [{ keyword: "dog" }] };
const CAT = { _id: 2517, keywords: [{ keyword: "cat" }] };

function mockFetch(handler) {
    return vi.spyOn(globalThis, "fetch").mockImplementation(async url => {
        const { status = 200, body } = handler(String(url));
        return new Response(JSON.stringify(body), { status });
    });
}

// Most tests pin English; pass { language: null } to get the real default.
function renderApp(path = "/", { language = "en" } = {}) {
    if (language) localStorage.setItem(LANGUAGE_KEY, JSON.stringify(language));
    return render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    );
}

function stored() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)).collections;
}

function seed(collections) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ collections }));
}

const picto = (id, text) => ({ id, img: `${id}.png`, text });

const MORNING = {
    id: "m",
    name: "Morning",
    pictograms: [picto("a", "wake up"), picto("b", "eat"), picto("c", "school")],
};
const EVENING = { id: "e", name: "Evening", pictograms: [picto("d", "bath")] };

// MUI marks the page aria-hidden until a dialog has finished closing.
function dialogClosed() {
    return waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

function sequenceList() {
    return screen.getByRole("list", { name: "Sequences" });
}

describe("collections list", () => {
    it("lists sequences with their pictogram counts and opens one", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp();

        const rows = within(sequenceList()).getAllByRole("link", { name: /pictogram/ });
        expect(rows.map(r => r.textContent)).toEqual(["Morning3 pictograms", "Evening1 pictogram"]);

        await user.click(within(sequenceList()).getByRole("link", { name: /^Evening/ }));

        expect(await screen.findByRole("heading", { name: "Evening" })).toBeInTheDocument();
        expect(screen.getByRole("img", { name: "bath" })).toBeInTheDocument();

        await user.click(screen.getByRole("link", { name: "Back to collections" }));
        expect(await screen.findByRole("list", { name: "Sequences" })).toBeInTheDocument();
    });

    it("creates a new sequence and opens it", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp();

        await user.click(screen.getByRole("button", { name: "New sequence" }));
        const name = screen.getByRole("textbox", { name: "Name" });
        expect(name).toHaveValue("Sequence 2");
        await user.clear(name);
        await user.type(name, "Bedtime{Enter}");

        expect(await screen.findByRole("heading", { name: "Bedtime" })).toBeInTheDocument();
        expect(stored().map(c => c.name)).toEqual(["Morning", "Bedtime"]);
    });

    it("renames a sequence", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp();

        await user.click(screen.getByRole("button", { name: "Rename Evening" }));
        const name = screen.getByRole("textbox", { name: "Name" });
        expect(name).toHaveValue("Evening");
        await user.clear(name);
        expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
        await user.type(name, "  Bedtime  ");
        await user.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => expect(stored().map(c => c.name)).toEqual(["Morning", "Bedtime"]));
        await dialogClosed();
        expect(within(sequenceList()).getByRole("link", { name: /^Bedtime/ })).toBeInTheDocument();
    });

    it("deletes a sequence after confirmation", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp();

        await user.click(screen.getByRole("button", { name: "Delete Morning" }));
        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveTextContent("“Morning” and its 3 pictograms will be deleted.");

        // Cancelling keeps it.
        await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
        await dialogClosed();
        expect(stored()).toHaveLength(2);

        await user.click(screen.getByRole("button", { name: "Delete Morning" }));
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));

        await waitFor(() => expect(stored().map(c => c.name)).toEqual(["Evening"]));
        await dialogClosed();
        expect(within(sequenceList()).queryByRole("link", { name: /^Morning/ })).not.toBeInTheDocument();
    });

    it("shows an empty state when there are no sequences", () => {
        renderApp();
        expect(screen.getByText(/No sequences yet/)).toBeInTheDocument();
    });

    it("migrates a single schedule saved by older versions", () => {
        // Shape stored by v0.1 (Flaticon) and v0.2.
        localStorage.setItem(
            LEGACY_KEY,
            JSON.stringify({ pictograms: [picto("a", "wake up"), picto("b", "eat")] })
        );
        renderApp();

        expect(within(sequenceList()).getByRole("link", { name: /^My sequence/ })).toHaveTextContent("2 pictograms");
        expect(stored()).toEqual([
            expect.objectContaining({ name: "My sequence", pictograms: [picto("a", "wake up"), picto("b", "eat")] }),
        ]);
    });
});

describe("sequence", () => {
    it("searches ARASAAC and adds the chosen pictogram", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const fetch = mockFetch(() => ({ body: [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");

        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "pets");
        await user.click(screen.getByRole("button", { name: "Search" }));

        expect(fetch).toHaveBeenCalledWith(
            "https://api.arasaac.org/v1/pictograms/en/search/pets",
            expect.anything()
        );

        await user.click(await screen.findByRole("button", { name: "Select cat" }));
        await user.click(screen.getByRole("button", { name: "Add 1 pictogram" }));

        expect(await screen.findByRole("img", { name: "cat" })).toHaveAttribute(
            "src",
            "https://static.arasaac.org/pictograms/2517/2517_500.png"
        );
        expect(stored()[0].pictograms).toEqual([
            expect.objectContaining({ text: "cat", img: expect.stringContaining("2517_500.png") }),
        ]);
    });

    it("adds several search results at once, in the order they were chosen", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const FISH = { _id: 2560, keywords: [{ keyword: "fish" }] };
        mockFetch(url => ({ body: String(url).includes("/fish") ? [FISH] : [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        const search = async word => {
            const box = screen.getByRole("textbox", { name: "Search pictograms" });
            await user.clear(box);
            await user.type(box, `${word}{Enter}`);
        };

        await search("pets");
        const cat = await screen.findByRole("button", { name: "Select cat" });
        const dog = screen.getByRole("button", { name: "Select dog" });
        expect(screen.queryByRole("button", { name: /^Add \d/ })).not.toBeInTheDocument();
        await user.click(cat);
        await user.click(dog);
        expect(cat).toHaveAttribute("aria-pressed", "true");
        expect(within(cat).getByTestId("selection-badge")).toHaveTextContent("1");
        expect(within(dog).getByTestId("selection-badge")).toHaveTextContent("2");
        // Tapping again deselects; the others move up.
        await user.click(cat);
        expect(cat).toHaveAttribute("aria-pressed", "false");
        expect(within(dog).getByTestId("selection-badge")).toHaveTextContent("1");
        await user.click(cat);

        // The selection survives a new search.
        await search("fish");
        await user.click(await screen.findByRole("button", { name: "Select fish" }));
        await user.click(screen.getByRole("button", { name: "Add 3 pictograms" }));

        await dialogClosed();
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["dog", "cat", "fish"]);
        expect(new Set(stored()[0].pictograms.map(p => p.id)).size).toBe(3);
    });

    it("shows everything selected in the bar, also after a new search, and deselects from there", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const FISH = { _id: 2560, keywords: [{ keyword: "fish" }] };
        mockFetch(url => ({ body: String(url).includes("/fish") ? [FISH] : [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        const box = screen.getByRole("textbox", { name: "Search pictograms" });
        await user.type(box, "pets{Enter}");
        await user.click(await screen.findByRole("button", { name: "Select cat" }));
        await user.click(screen.getByRole("button", { name: "Select dog" }));

        await user.clear(box);
        await user.type(box, "fish{Enter}");
        await user.click(await screen.findByRole("button", { name: "Select fish" }));
        // The earlier picks aren't in the results any more, but they're in the bar.
        expect(screen.queryByRole("button", { name: "Select cat" })).not.toBeInTheDocument();
        const tray = screen.getByRole("list", { name: "Selected pictograms" });
        const names = () => within(tray).getAllByRole("button").map(b => b.getAttribute("aria-label"));
        expect(names()).toEqual(["Deselect cat", "Deselect dog", "Deselect fish"]);
        expect(within(tray).getAllByRole("listitem").map(li => li.textContent)).toEqual(["1", "2", "3"]);

        await user.click(within(tray).getByRole("button", { name: "Deselect cat" }));
        expect(names()).toEqual(["Deselect dog", "Deselect fish"]);
        await user.click(screen.getByRole("button", { name: "Add 2 pictograms" }));
        await dialogClosed();
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["dog", "fish"]);
    });

    it("clears the selection, and starts empty when the dialog is opened again", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        mockFetch(() => ({ body: [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "pets{Enter}");
        await user.click(await screen.findByRole("button", { name: "Select cat" }));
        await user.click(screen.getByRole("button", { name: "Clear" }));
        expect(screen.queryByRole("button", { name: "Add 1 pictogram" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Select cat" })).toHaveAttribute("aria-pressed", "false");

        await user.click(screen.getByRole("button", { name: "Select dog" }));
        await user.click(screen.getByRole("button", { name: "Close" }));
        await dialogClosed();
        expect(stored()[0].pictograms).toEqual([]);
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        expect(screen.queryByRole("button", { name: /^Add \d/ })).not.toBeInTheDocument();
    });

    it("keeps the search term when switching tabs, and searches the new tab for it", async () => {
        seed([EVENING]);
        const fetch = mockFetch(url => ({ body: String(url).includes("commons.wikimedia.org") ? {} : [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        const box = () => screen.getByRole("textbox", { name: "Search pictograms" });
        await user.type(box(), "pets{Enter}");
        expect(await screen.findByRole("button", { name: "Select cat" })).toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Photos" }));
        expect(box()).toHaveValue("pets");
        await waitFor(() =>
            expect(fetch.mock.calls.some(([url]) => new URL(String(url)).searchParams.get("gsrsearch")?.startsWith("pets "))).toBe(true)
        );

        await user.click(screen.getByRole("tab", { name: "Link" }));
        await user.click(screen.getByRole("tab", { name: "Pictograms" }));
        expect(box()).toHaveValue("pets");
        expect(await screen.findByRole("button", { name: "Select cat" })).toBeInTheDocument();
    });

    it("remembers the tab, search term and results after adding, without searching again", async () => {
        seed([{ ...EVENING, pictograms: [] }, { id: "m", name: "Morning", pictograms: [] }]);
        const fetch = mockFetch(url => ({ body: String(url).includes("commons.wikimedia.org") ? {} : [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "pets{Enter}");
        await user.click(await screen.findByRole("button", { name: "Select cat" }));
        await user.click(screen.getByRole("button", { name: "Add 1 pictogram" }));
        await dialogClosed();
        const searches = fetch.mock.calls.length;

        // Reopened: same term and results, nothing selected, no new search.
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        expect(screen.getByRole("textbox", { name: "Search pictograms" })).toHaveValue("pets");
        expect(screen.getByRole("button", { name: "Select cat" })).toHaveAttribute("aria-pressed", "false");
        expect(fetch.mock.calls.length).toBe(searches);

        // Switching tabs back and forth doesn't search twice either.
        await user.click(screen.getByRole("tab", { name: "Photos" }));
        await waitFor(() => expect(fetch.mock.calls.length).toBe(searches + 1));
        await user.click(screen.getByRole("tab", { name: "Pictograms" }));
        await user.click(screen.getByRole("tab", { name: "Photos" }));
        expect(fetch.mock.calls.length).toBe(searches + 1);
        await user.click(screen.getByRole("button", { name: "Close" }));
        await dialogClosed();
        cleanup();

        // Also in another sequence, on the tab used last.
        renderApp("/sequence/m");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        expect(screen.getByRole("tab", { name: "Photos" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("textbox", { name: "Search pictograms" })).toHaveValue("pets");
        expect(fetch.mock.calls.length).toBe(searches + 1);
    });

    it("tells the user when nothing matches", async () => {
        seed([EVENING]);
        mockFetch(() => ({ status: 404, body: [] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");

        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "zzz{Enter}");

        expect(await screen.findByText(/No pictograms found for “zzz”/)).toBeInTheDocument();
    });

    it("deletes the focused card with the Delete key and can undo it", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        const texts = () => stored()[0].pictograms.map(p => p.text);

        // Cards are drag handles; the old per-card buttons are gone.
        expect(screen.queryByRole("button", { name: /Delete eat|Move/ })).not.toBeInTheDocument();
        expect(screen.getByText(/Drag to reorder/)).toBeInTheDocument();

        screen.getByRole("button", { name: "eat" }).focus();
        await user.keyboard("{Delete}");

        expect(texts()).toEqual(["wake up", "school"]);
        expect(screen.queryByRole("img", { name: "eat" })).not.toBeInTheDocument();
        expect(stored()[1]).toEqual(EVENING);

        expect(await screen.findByText("“eat” deleted")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Undo" }));
        expect(texts()).toEqual(["wake up", "eat", "school"]);
    });

    it("does not delete when Delete is pressed while editing a label", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");

        await user.click(screen.getByRole("button", { name: "Edit label of eat" }));
        await user.keyboard("{Delete}{Backspace}{Escape}");
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["wake up", "eat", "school"]);
    });

    it("handles a link to a sequence that no longer exists", () => {
        renderApp("/sequence/gone");
        expect(screen.getByText(/doesn’t exist any more/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Back to my collections" })).toHaveAttribute("href", "/");
    });
});

describe("zoom", () => {
    // jsdom's window is 1024 px wide and the cards keep 8 px on each side.
    const cardWidth = () => parseFloat(getComputedStyle(screen.getByRole("img", { name: "eat" }).closest(".MuiPaper-root")).width);

    it("sizes the cards as a share of the screen's width, set in Settings", async () => {
        seed([MORNING]);
        renderApp("/sequence/m");
        expect(cardWidth()).toBe(504); // 50% by default
        cleanup();

        renderApp("/settings");
        const slider = screen.getByRole("slider", { name: /^Zoom/ });
        expect(slider).toHaveAttribute("aria-valuetext", "50%");
        fireEvent.change(slider, { target: { value: 100 } });
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)).zoom).toBe(100);
        expect(screen.getByText("Zoom: 100%")).toBeInTheDocument();
        cleanup();

        renderApp("/sequence/m");
        expect(cardWidth()).toBe(1008); // the full width, less the margins
    });

    it("ignores a stored zoom it doesn't know", () => {
        seed([MORNING]);
        localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ zoom: 5000 }));
        renderApp("/sequence/m");
        expect(cardWidth()).toBe(504);
    });
});

describe("app shell", () => {
    it("deletes all data from the settings page: sequences, own images, progress and settings", async () => {
        seed([MORNING, EVENING]);
        const own = await saveImage(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }));
        localStorage.setItem("progress", JSON.stringify({ m: ["a"] }));
        localStorage.setItem("preferences", JSON.stringify({ binSide: "right", markDone: false }));
        localStorage.setItem("pictograms", JSON.stringify([{ img: "x.png", text: "legacy" }]));
        const user = userEvent.setup();
        renderApp("/settings");

        await user.click(screen.getByRole("button", { name: "Delete all data" }));
        const dialog = screen.getByRole("dialog", { name: "Delete all data?" });
        expect(dialog).toHaveTextContent("All 2 sequences, your own images, done marks and settings");
        await user.click(within(dialog).getByRole("button", { name: "Delete everything" }));

        // The app starts over with defaults, so in Danish.
        expect(await screen.findByText("Alle data på enheden er slettet.")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Indstillinger" })).toBeInTheDocument();
        expect(stored()).toEqual([]);
        expect(await loadImage(own)).toBeUndefined();
        expect(JSON.parse(localStorage.getItem("progress"))).toEqual({});
        expect(JSON.parse(localStorage.getItem("preferences"))).toMatchObject({ binSide: "left", markDone: true });
        expect(localStorage.getItem("pictograms")).toBeNull(); // not migrated back in
        expect(screen.getByRole("switch", { name: "Markér piktogrammer som klaret" })).toBeChecked();

        await user.click(screen.getByRole("button", { name: "Luk" }));
        expect(screen.queryByText("Alle data på enheden er slettet.")).not.toBeInTheDocument();
    });

    it("keeps everything when deleting all data is cancelled", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/settings");
        await user.click(screen.getByRole("button", { name: "Delete all data" }));
        expect(screen.getByRole("dialog")).toHaveTextContent("Your sequence, your own images");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
        await dialogClosed();
        expect(stored()).toHaveLength(1);
    });

    it("navigates via the drawer", async () => {
        const user = userEvent.setup();
        renderApp("/settings");

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        await user.click(await screen.findByRole("link", { name: "About" }));
        expect(await screen.findByRole("heading", { name: "About Picto" })).toBeInTheDocument();
        expect(screen.getByText(/Version \d+\.\d+\.\d+/)).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Open menu" }));
        await user.click(await screen.findByRole("link", { name: "My Picto collections" }));
        expect(await screen.findByRole("heading", { name: "My Picto collections" })).toBeInTheDocument();
    });
});

describe("labels", () => {
    it("edits a pictogram's label by pressing it", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");

        await user.click(screen.getByRole("button", { name: "Edit label of eat" }));
        const field = screen.getByRole("textbox", { name: "Label" });
        expect(field).toHaveValue("eat");
        await user.clear(field);
        await user.type(field, "breakfast{Enter}");

        expect(screen.getByRole("img", { name: "breakfast" })).toBeInTheDocument();
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["wake up", "breakfast", "school"]);

        // Escape cancels and an empty label is ignored.
        await user.click(screen.getByRole("button", { name: "Edit label of school" }));
        await user.type(screen.getByRole("textbox", { name: "Label" }), "xyz{Escape}");
        await user.click(screen.getByRole("button", { name: "Edit label of school" }));
        await user.clear(screen.getByRole("textbox", { name: "Label" }));
        await user.keyboard("{Enter}");
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["wake up", "breakfast", "school"]);
    });
});

describe("language", () => {
    it("defaults to Danish", () => {
        renderApp("/", { language: null });
        expect(screen.getByRole("heading", { name: "Mine Picto-samlinger" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Ny sekvens" })).toBeInTheDocument();
        expect(document.documentElement.lang).toBe("da");
    });

    it("switches language from settings and remembers it", async () => {
        const user = userEvent.setup();
        const { unmount } = renderApp("/settings", { language: null });

        expect(screen.getByRole("heading", { name: "Indstillinger" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "Dansk" })).toBeChecked();

        await user.click(screen.getByRole("radio", { name: "English" }));
        expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
        expect(document.documentElement.lang).toBe("en");
        expect(JSON.parse(localStorage.getItem(LANGUAGE_KEY))).toBe("en");

        unmount();
        renderApp("/", { language: null });
        expect(screen.getByRole("heading", { name: "My Picto collections" })).toBeInTheDocument();
    });

    it("names new and migrated sequences in Danish", async () => {
        localStorage.setItem(LEGACY_KEY, JSON.stringify({ pictograms: [picto("a", "spise")] }));
        const user = userEvent.setup();
        renderApp("/", { language: null });

        const list = screen.getByRole("list", { name: "Sekvenser" });
        expect(within(list).getByRole("link", { name: /^Min sekvens/ })).toHaveTextContent("1 piktogram");
        await user.click(screen.getByRole("button", { name: "Ny sekvens" }));
        expect(screen.getByRole("textbox", { name: "Navn" })).toHaveValue("Sekvens 2");
    });

    it("searches Norwegian first in Danish, falling back to English", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const fetch = mockFetch(url =>
            url.includes("/nb/") ? { status: 404, body: [] } : { body: [CAT] }
        );
        const user = userEvent.setup();
        renderApp("/sequence/e", { language: null });

        await user.click(screen.getByRole("button", { name: "Tilføj piktogram" }));
        expect(screen.getByText(/ARASAAC har endnu ingen danske søgeord/)).toBeInTheDocument();
        await user.type(screen.getByRole("textbox", { name: "Søg efter piktogrammer" }), "cat{Enter}");

        expect(await screen.findByText("Resultater på engelsk")).toBeInTheDocument();
        expect(fetch.mock.calls.map(c => String(c[0]))).toEqual([
            "https://api.arasaac.org/v1/pictograms/nb/search/cat",
            "https://api.arasaac.org/v1/pictograms/en/search/cat",
        ]);
        expect(screen.getByRole("button", { name: "Vælg cat" })).toBeInTheDocument();
    });

    it("uses Norwegian results when there are any", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const fetch = mockFetch(() => ({ body: [{ _id: 7202, keywords: [{ keyword: "hund" }] }] }));
        const user = userEvent.setup();
        renderApp("/sequence/e", { language: null });

        await user.click(screen.getByRole("button", { name: "Tilføj piktogram" }));
        await user.type(screen.getByRole("textbox", { name: "Søg efter piktogrammer" }), "hund{Enter}");

        expect(await screen.findByText("Resultater på norsk")).toBeInTheDocument();
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});

describe("edit lock", () => {
    const lockButton = () => screen.getByRole("button", { name: "Lock editing" });

    it("makes the collections list read-only, but sequences can still be opened", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp();

        expect(lockButton()).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByRole("button", { name: "Rename Morning" })).toBeInTheDocument();

        await user.click(lockButton());
        expect(lockButton()).toHaveAttribute("aria-pressed", "true");
        expect(screen.queryByRole("button", { name: /Rename|Delete/ })).not.toBeInTheDocument();
        // Printing changes nothing, so it's still offered.
        expect(screen.getByRole("link", { name: "Print Morning" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "New sequence" })).not.toBeInTheDocument();

        await user.click(within(sequenceList()).getByRole("link", { name: /^Evening/ }));
        expect(await screen.findByRole("heading", { name: "Evening" })).toBeInTheDocument();
    });

    it("makes a sequence read-only", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");

        await user.click(lockButton());

        // Cards are no longer drag handles or deletable, labels aren't editable,
        // and there's no way to add pictograms.
        expect(screen.getByRole("img", { name: "eat" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "eat" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Edit label/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Add pictogram" })).not.toBeInTheDocument();
        expect(screen.queryByText(/Drag to reorder/)).not.toBeInTheDocument();

        await user.click(lockButton());
        expect(screen.getByRole("button", { name: "Edit label of eat" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Add pictogram" })).toBeInTheDocument();
    });

    it("stays locked after a reload", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        const { unmount } = renderApp();
        await user.click(lockButton());
        expect(JSON.parse(localStorage.getItem(LOCK_KEY))).toBe(true);

        unmount();
        renderApp("/sequence/m");
        expect(lockButton()).toHaveAttribute("aria-pressed", "true");
        expect(screen.queryByRole("button", { name: "Add pictogram" })).not.toBeInTheDocument();
    });

    it("is labelled in Danish", () => {
        renderApp("/", { language: null });
        expect(screen.getByRole("button", { name: "Lås redigering" })).toBeInTheDocument();
    });
});

describe("marking done", () => {
    const doneButton = label => screen.getByRole("button", { name: `Done: ${label}` });
    const progress = () => JSON.parse(localStorage.getItem("progress") ?? "{}");

    it("marks a pictogram done by tapping its picture, and undoes it", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        expect(screen.queryByRole("button", { name: "Start over" })).not.toBeInTheDocument();

        await user.click(doneButton("wake up"));
        expect(doneButton("wake up")).toHaveAttribute("aria-pressed", "true");
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "false");
        expect(screen.getAllByTestId("done-mark")).toHaveLength(1);
        expect(progress()).toEqual({ m: ["a"] });
        // Progress isn't part of the sequence (so not of backups or shares).
        expect(stored()[0].pictograms[0]).not.toHaveProperty("done");

        await user.click(doneButton("wake up"));
        expect(doneButton("wake up")).toHaveAttribute("aria-pressed", "false");
        expect(progress()).toEqual({});
    });

    it("keeps progress after a reload until Start over", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        await user.click(doneButton("wake up"));
        await user.click(doneButton("eat"));
        cleanup();

        renderApp("/sequence/m");
        expect(doneButton("wake up")).toHaveAttribute("aria-pressed", "true");
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "true");
        await user.click(screen.getByRole("button", { name: "Start over" }));
        expect(doneButton("wake up")).toHaveAttribute("aria-pressed", "false");
        expect(screen.queryByTestId("done-mark")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Start over" })).not.toBeInTheDocument();
    });

    it("works while editing is locked", async () => {
        seed([MORNING]);
        localStorage.setItem("editLocked", "true");
        const user = userEvent.setup();
        renderApp("/sequence/m");
        await user.click(doneButton("eat"));
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "true");
        await user.click(screen.getByRole("button", { name: "Start over" }));
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "false");
    });

    it("toggles with the keyboard without starting a drag", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        doneButton("school").focus();
        await user.keyboard(" ");
        expect(doneButton("school")).toHaveAttribute("aria-pressed", "true");
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["wake up", "eat", "school"]);
    });

    it("can be switched off in Settings, keeping progress for when it's back on", async () => {
        seed([MORNING]);
        localStorage.setItem("progress", JSON.stringify({ m: ["b"] }));
        const user = userEvent.setup();
        renderApp("/settings");
        const setting = screen.getByRole("switch", { name: "Mark pictograms as done" });
        expect(setting).toBeChecked(); // on by default
        await user.click(setting);
        expect(JSON.parse(localStorage.getItem("preferences")).markDone).toBe(false);
        cleanup();

        renderApp("/sequence/m");
        expect(screen.queryByRole("button", { name: /^Done:/ })).not.toBeInTheDocument();
        expect(screen.queryByTestId("done-mark")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Start over" })).not.toBeInTheDocument();
        expect(screen.getByText(/^Drag to reorder\. Drag onto the bin/)).toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem("progress"))).toEqual({ m: ["b"] });
        cleanup();

        localStorage.setItem("editLocked", "true");
        renderApp("/sequence/m");
        expect(screen.queryByRole("button", { name: /^Done:/ })).not.toBeInTheDocument();
        cleanup();

        localStorage.removeItem("editLocked");
        renderApp("/settings");
        await user.click(screen.getByRole("switch", { name: "Mark pictograms as done" }));
        cleanup();
        renderApp("/sequence/m");
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "true");
    });

    it("ignores pictograms that were deleted, and other sequences", async () => {
        seed([MORNING, EVENING]);
        localStorage.setItem("progress", JSON.stringify({ m: ["gone", "b"], e: ["d"], x: "junk" }));
        renderApp("/sequence/m");
        expect(doneButton("eat")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getAllByTestId("done-mark")).toHaveLength(1);
        const user = userEvent.setup();
        await user.click(screen.getByRole("button", { name: "Start over" }));
        expect(progress()).toEqual({ e: ["d"] });
    });
});

describe("bin position", () => {
    const binEl = () => document.querySelector("[data-side]");

    it("defaults to the left and can be moved to the right in settings", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        const { unmount } = renderApp("/settings");

        expect(screen.getByRole("radiogroup", { name: "Bin position" })).toHaveAccessibleDescription(
            "Where the bin appears while you drag a pictogram."
        );
        expect(screen.getByRole("radio", { name: "Left" })).toBeChecked();

        await user.click(screen.getByRole("radio", { name: "Right" }));
        expect(screen.getByRole("radio", { name: "Right" })).toBeChecked();
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY))).toMatchObject({ binSide: "right" });

        unmount();
        renderApp("/sequence/m");
        expect(binEl()).toHaveAttribute("data-side", "right");
    });

    it("places the bin on the left by default", () => {
        seed([MORNING]);
        renderApp("/sequence/m");
        expect(binEl()).toHaveAttribute("data-side", "left");
    });

    it("ignores an invalid stored value", () => {
        seed([MORNING]);
        localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ binSide: "middle" }));
        renderApp("/sequence/m");
        expect(binEl()).toHaveAttribute("data-side", "left");
    });

    it("is labelled in Danish", () => {
        renderApp("/settings", { language: null });
        expect(screen.getByRole("radiogroup", { name: "Skraldespandens placering" })).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "Venstre" })).toBeChecked();
        expect(screen.getByRole("radio", { name: "Højre" })).not.toBeChecked();
    });
});

describe("printing", () => {
    const preview = () => screen.getByRole("region", { name: "Print preview" });
    const many = n => Array.from({ length: n }, (_, i) => picto(`x${i}`, `step ${i + 1}`));

    it("opens a print preview from the collections list", async () => {
        seed([MORNING, EVENING]);
        const user = userEvent.setup();
        renderApp();

        await user.click(screen.getByRole("link", { name: "Print Morning" }));

        expect(await screen.findByRole("region", { name: "Print preview" })).toHaveAttribute("data-orientation", "landscape");
        expect(screen.getByRole("img", { name: "Page 1 of 1" })).toBeInTheDocument();
        expect(screen.getAllByTestId("print-cell").map(c => c.textContent)).toEqual(["wake up", "eat", "school"]);
        expect(screen.getByRole("heading", { level: 1, name: "Morning" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Save PDF" })).toBeEnabled();
        // Same "←" back link as the sequence view.
        expect(screen.getByRole("link", { name: "Back to collections" })).toHaveAttribute("href", "/");
        expect(screen.getByRole("heading", { level: 2, name: "Morning" })).toBeInTheDocument();
        // One page: no page navigation.
        expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
    });

    it("switches orientation and title, remembers them, and prints", async () => {
        seed([MORNING]);
        const print = vi.spyOn(window, "print").mockImplementation(() => {});
        const user = userEvent.setup();
        const { unmount } = renderApp("/sequence/m/print");

        await user.click(screen.getByRole("button", { name: "Portrait" }));
        expect(preview()).toHaveAttribute("data-orientation", "portrait");
        await user.click(screen.getByRole("checkbox", { name: "Show title" }));
        expect(screen.queryByRole("heading", { level: 1, name: "Morning" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Print" }));
        expect(print).toHaveBeenCalledTimes(1);

        unmount();
        renderApp("/sequence/m/print");
        expect(preview()).toHaveAttribute("data-orientation", "portrait");
        expect(screen.getByRole("checkbox", { name: "Show title" })).not.toBeChecked();
    });

    it("sets how many pictograms go across with +/-, spreading over pages, and remembers it", async () => {
        seed([{ id: "long", name: "Long", pictograms: many(10) }]);
        const user = userEvent.setup();
        const { unmount } = renderApp("/sequence/long/print");
        const value = () => Number(screen.getByTestId("per-line-value").textContent);

        // Auto: everything on one page.
        expect(screen.getByRole("button", { name: "Automatic number" })).toHaveAttribute("aria-pressed", "true");
        expect(preview()).toHaveAttribute("data-pages", "1");
        const auto = value();

        // Fewer across: bigger pictograms, so they continue on more pages.
        for (let v = auto; v > 2; v--) await user.click(screen.getByRole("button", { name: "Fewer per row" }));
        expect(value()).toBe(2);
        expect(Number(preview().dataset.pages)).toBeGreaterThan(1);
        expect(screen.getByRole("button", { name: "Automatic number" })).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByText(/^Page 1 of \d+$/)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
        // Every pictogram is on some page, once.
        expect(screen.getAllByTestId("print-cell")).toHaveLength(10);
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY))).toMatchObject({ printPerLine: 2 });

        await user.click(screen.getByRole("button", { name: "Next page" }));
        expect(screen.getByText(/^Page 2 of \d+$/)).toBeInTheDocument();

        unmount();
        renderApp("/sequence/long/print");
        expect(value()).toBe(2);

        await userEvent.setup().click(screen.getByRole("button", { name: "Automatic number" }));
        expect(value()).toBe(auto);
        expect(preview()).toHaveAttribute("data-pages", "1");
    });

    it("wraps the sequence onto rows when asked, off by default, and remembers it", async () => {
        seed([{ id: "long", name: "Long", pictograms: many(10) }]);
        const user = userEvent.setup();
        const { unmount } = renderApp("/sequence/long/print");
        // Portrait, where two rows of 2 fit on a page.
        await user.click(screen.getByRole("button", { name: "Portrait" }));

        const wrapBox = screen.getByRole("checkbox", { name: "Wrap the sequence" });
        expect(wrapBox).not.toBeChecked();
        // Unwrapped: 2 across means 5 pages of one row each.
        await user.click(screen.getByRole("button", { name: "Fewer per row" }));
        while (Number(screen.getByTestId("per-line-value").textContent) > 2) {
            await user.click(screen.getByRole("button", { name: "Fewer per row" }));
        }
        expect(preview()).toHaveAttribute("data-pages", "5");

        // Wrapped: rows fill each page, so fewer pages.
        await user.click(wrapBox);
        expect(Number(preview().dataset.pages)).toBeLessThan(5);
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY))).toMatchObject({ printWrap: true, printPerLine: 2 });

        unmount();
        renderApp("/sequence/long/print");
        expect(screen.getByRole("checkbox", { name: "Wrap the sequence" })).toBeChecked();
    });

    it("lays the sequence out vertically when asked, relabelling +/- and remembering it", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        const { unmount } = renderApp("/sequence/m/print");
        const lefts = () => new Set(screen.getAllByTestId("print-cell").map(c => getComputedStyle(c).left)).size;

        expect(screen.getByRole("button", { name: "Horizontal" })).toHaveAttribute("aria-pressed", "true");
        expect(lefts()).toBe(3); // one row
        expect(screen.getByRole("group", { name: "Pictograms per row" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Vertical" }));
        expect(lefts()).toBe(1); // one column
        expect(screen.getByRole("group", { name: "Pictograms per column" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Fewer per column" })).toBeInTheDocument();
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY))).toMatchObject({ printDirection: "vertical" });

        unmount();
        renderApp("/sequence/m/print");
        expect(screen.getByRole("button", { name: "Vertical" })).toHaveAttribute("aria-pressed", "true");
    });

    it("limits +/- to between 1 and the number of pictograms", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m/print");
        expect(screen.getByTestId("per-line-value")).toHaveTextContent("3");
        expect(screen.getByRole("button", { name: "More per row" })).toBeDisabled();
        await user.click(screen.getByRole("button", { name: "Fewer per row" }));
        await user.click(screen.getByRole("button", { name: "Fewer per row" }));
        expect(screen.getByTestId("per-line-value")).toHaveTextContent("1");
        expect(screen.getByRole("button", { name: "Fewer per row" })).toBeDisabled();
    });

    it("prints at an exact size in manual mode, with its own spacing across and down", async () => {
        seed([{ ...EVENING, id: "long", pictograms: many(8) }]);
        const user = userEvent.setup();
        const { unmount } = renderApp("/sequence/long/print");
        const cells = () => screen.getAllByTestId("print-cell");
        const mm = (cell, prop) => (parseFloat(getComputedStyle(cell)[prop]) * 25.4) / 96; // jsdom gives px

        expect(screen.getByRole("button", { name: "Auto size" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.queryByRole("textbox", { name: "Size" })).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Manual size" }));
        await user.click(screen.getByRole("checkbox", { name: "Wrap the sequence" }));

        // Defaults: 5 cm square, 0.5 cm apart.
        const size = screen.getByRole("textbox", { name: "Size" });
        expect(size).toHaveValue("5");
        expect(mm(cells()[0], "height")).toBeCloseTo(50);
        expect(mm(cells()[0], "width")).toBeCloseTo(50);

        // Commas or points, applied as you type.
        await user.clear(size);
        await user.type(size, "5,6");
        await user.clear(screen.getByRole("textbox", { name: "Horizontal spacing" }));
        await user.type(screen.getByRole("textbox", { name: "Horizontal spacing" }), "1.2");
        await user.clear(screen.getByRole("textbox", { name: "Vertical spacing" }));
        await user.type(screen.getByRole("textbox", { name: "Vertical spacing" }), "0");
        expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY))).toMatchObject({
            printMode: "manual",
            printSize: 56,
            printGapX: 12,
            printGapY: 0,
        });
        const [a, b] = cells();
        expect(mm(a, "height")).toBeCloseTo(56);
        expect(mm(a, "width")).toBeCloseTo(56);
        expect(mm(b, "left") - (mm(a, "left") + 56)).toBeCloseTo(12);
        const below = cells().find(c => mm(c, "top") > mm(a, "top"));
        expect(mm(below, "top") - (mm(a, "top") + 56)).toBeCloseTo(0);
        // Landscape: (273 + 12) / (56 + 12) = 4 per row.
        expect(screen.getByTestId("per-line-value")).toHaveTextContent("4");

        // Out of range: says so, keeps the last valid entry (the "3" typed on
        // the way to "30"), and shows it again on leaving the field.
        await user.clear(size);
        await user.type(size, "30");
        expect(screen.getByText("From 1 to 20 cm")).toBeInTheDocument();
        expect(mm(cells()[0], "height")).toBeCloseTo(30);
        await user.tab();
        expect(size).toHaveValue("3");
        expect(screen.queryByText("From 1 to 20 cm")).not.toBeInTheDocument();

        // Too big for the page: shrunk to fit, and the page says so.
        await user.clear(size);
        await user.type(size, "20");
        expect(screen.getByText(/too big for the page/)).toBeInTheDocument();
        expect(mm(cells()[0], "height")).toBeCloseTo(170); // the room under the title

        unmount();
        renderApp("/sequence/long/print");
        expect(screen.getByRole("button", { name: "Manual size" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("textbox", { name: "Size" })).toHaveValue("20");
        expect(screen.getByRole("textbox", { name: "Vertical spacing" })).toHaveValue("0");
    });

    it("can't print an empty sequence", () => {
        seed([{ ...EVENING, pictograms: [] }]);
        renderApp("/sequence/e/print");
        expect(screen.getByRole("button", { name: "Print" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Save PDF" })).toBeDisabled();
        expect(screen.getByText(/This sequence is empty/)).toBeInTheDocument();
    });

    it("is in Danish", () => {
        seed([MORNING]);
        renderApp("/sequence/m/print", { language: null });
        expect(screen.getByRole("button", { name: "Liggende" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", { name: "Stående" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Udskriv" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Gem PDF" })).toBeInTheDocument();
        expect(screen.getByRole("group", { name: "Piktogrammer pr. række" })).toBeInTheDocument();
        expect(screen.getByRole("checkbox", { name: "Ombryd sekvensen" })).not.toBeChecked();
        expect(screen.getByRole("group", { name: "Sekvensens retning" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Vandret" })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", { name: "Lodret" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Færre pr. række" })).toBeInTheDocument();
        expect(screen.getByRole("img", { name: "Side 1 af 1" })).toBeInTheDocument();
    });
});


describe("favorites", () => {
    const favs = () => JSON.parse(localStorage.getItem("favorites") ?? "{}");
    const openAdder = async user => {
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
    };

    it("stars a search result, shows it under Favorites and unstars it there", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        mockFetch(() => ({ body: [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await openAdder(user);
        // No favourites yet: the dialog opens on pictogram search.
        expect(screen.getByRole("tab", { name: "Pictograms" })).toHaveAttribute("aria-selected", "true");
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "pets{Enter}");
        expect(await screen.findByRole("button", { name: "Select cat" })).toBeInTheDocument();
        expect(screen.queryByTestId("favorite-mark")).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Options for cat" }));
        await user.click(screen.getByRole("menuitem", { name: "Add to favorites" }));
        // Marked with a small star; starring doesn't select, and the Add dialog stays open.
        await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
        expect(screen.getAllByTestId("favorite-mark")).toHaveLength(1);
        expect(screen.getByRole("button", { name: "Select cat" })).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByRole("dialog", { name: "Add a pictogram" })).toBeInTheDocument();
        expect(favs().favorites).toEqual([expect.objectContaining({ img: expect.stringContaining("2517_500.png"), text: "cat" })]);

        await user.click(screen.getByRole("tab", { name: "Favorites" }));
        const grid = screen.getByTestId("favorites");
        await user.click(within(grid).getByRole("button", { name: "Options for cat" }));
        await user.click(screen.getByRole("menuitem", { name: "Remove from favorites" }));
        expect(screen.queryByTestId("favorites")).not.toBeInTheDocument();
        expect(screen.getByText(/No favorites yet/)).toBeInTheDocument();
        expect(favs().favorites).toEqual([]);
    });

    it("shows picture info for a search result", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        mockFetch(() => ({ body: [DOG, CAT] }));
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await openAdder(user);
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "pets{Enter}");
        await user.click(await screen.findByRole("button", { name: "Options for dog" }));
        await user.click(screen.getByRole("menuitem", { name: "Picture info" }));
        const info = await screen.findByRole("dialog", { name: "About the picture" });
        expect(within(info).getByTestId("picture-info")).toHaveTextContent(/ARASAAC pictogram.*Number7202/);
        await user.click(within(info).getByRole("button", { name: "Close" }));
        // Back in the Add dialog, nothing selected.
        await waitFor(() => expect(screen.queryByRole("dialog", { name: "About the picture" })).not.toBeInTheDocument());
        expect(screen.getByRole("button", { name: "Select dog" })).toHaveAttribute("aria-pressed", "false");
    });

    it("stars a card with its own label, and adds favourites from the tab, which then opens first", async () => {
        const ara = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
        seed([
            { ...MORNING, pictograms: MORNING.pictograms.map((p, i) => ({ ...p, img: ara(i + 1) })) },
            { ...EVENING, pictograms: [] },
        ]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        for (const label of ["eat", "school"]) {
            await user.click(screen.getByRole("button", { name: `Options for ${label}` }));
            await user.click(screen.getByRole("menuitem", { name: "Add to favorites" }));
        }
        expect(favs().favorites.map(f => f.text)).toEqual(["school", "eat"]);
        // The menu now offers to remove it again.
        await user.click(screen.getByRole("button", { name: "Options for eat" }));
        expect(screen.getByRole("menuitem", { name: "Remove from favorites" })).toBeInTheDocument();
        await user.keyboard("{Escape}");
        cleanup();

        renderApp("/sequence/e");
        await openAdder(user);
        expect(screen.getByRole("tab", { name: "Favorites" })).toHaveAttribute("aria-selected", "true");
        const grid = screen.getByTestId("favorites");
        await user.click(within(grid).getByRole("button", { name: "Select eat" }));
        await user.click(within(grid).getByRole("button", { name: "Select school" }));
        await user.click(screen.getByRole("button", { name: "Add 2 pictograms" }));
        await dialogClosed();
        expect(stored()[1].pictograms.map(p => [p.text, p.img])).toEqual([
            ["eat", ara(2)],
            ["school", ara(3)],
        ]);

        // Both now count as recently used.
        await openAdder(user);
        const recent = screen.getByTestId("recent");
        expect(within(recent).getAllByRole("button", { name: /^Select / }).map(b => b.getAttribute("aria-label"))).toEqual([
            "Select eat",
            "Select school",
        ]);

        // The ⋮ menu takes one off "Recently used"; it stays a favourite.
        await user.click(within(recent).getByRole("button", { name: "Options for eat" }));
        await user.click(screen.getByRole("menuitem", { name: "Remove from recently used" }));
        expect(within(screen.getByTestId("recent")).getAllByRole("button", { name: /^Select / })).toHaveLength(1);
        expect(favs().recent.map(f => f.text)).toEqual(["school"]);
        expect(favs().favorites.map(f => f.text)).toEqual(["school", "eat"]);
        // Favourites and search results have no such item.
        await user.click(within(screen.getByTestId("favorites")).getByRole("button", { name: "Options for eat" }));
        expect(screen.queryByRole("menuitem", { name: "Remove from recently used" })).not.toBeInTheDocument();
        expect(screen.getByRole("menuitem", { name: "Remove from favorites" })).toBeInTheDocument();
    });

    it("shows no card menu while locked, or on done cards", async () => {
        seed([MORNING]);
        localStorage.setItem("progress", JSON.stringify({ m: ["a"] }));
        renderApp("/sequence/m");
        expect(screen.queryByRole("button", { name: "Options for wake up" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Options for eat" })).toBeInTheDocument();
        // Cards have no star of their own any more: it's in the menu.
        expect(screen.queryByRole("button", { name: /^Favorite:/ })).not.toBeInTheDocument();
        cleanup();
        localStorage.setItem("editLocked", "true");
        renderApp("/sequence/m");
        expect(screen.queryByRole("button", { name: /^Options for/ })).not.toBeInTheDocument();
    });

    it("keeps a starred own image when no sequence uses it any more", async () => {
        const own = await saveImage(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }));
        const unused = await saveImage(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe1])], { type: "image/jpeg" }));
        seed([EVENING]);
        localStorage.setItem("favorites", JSON.stringify({ favorites: [{ img: own, text: "kitchen" }], recent: [] }));
        renderApp("/");
        await waitFor(async () => expect(await loadImage(unused)).toBeUndefined());
        expect(await loadImage(own)).toBeDefined();
    });

    it("ignores unusable stored favourites", () => {
        seed([EVENING]);
        localStorage.setItem(
            "favorites",
            JSON.stringify({ favorites: [{ img: "javascript:alert(1)", text: "x" }, { img: "https://p.example/a.png", text: "ok" }, "junk"], recent: 5 })
        );
        renderApp("/sequence/e");
        expect(screen.getByRole("button", { name: "Add pictogram" })).toBeInTheDocument();
    });
});

describe("card menu", () => {
    const ara = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
    const openMenu = async (user, label) => {
        await user.click(screen.getByRole("button", { name: `Options for ${label}` }));
        return screen.getByRole("menu");
    };

    it("marks a pictogram as forbidden with a red sign, and removes it again", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        expect(screen.queryByRole("img", { name: "Forbidden" })).not.toBeInTheDocument();
        await user.click(within(await openMenu(user, "eat")).getByRole("menuitem", { name: "Mark as forbidden" }));
        expect(screen.getAllByRole("img", { name: "Forbidden" })).toHaveLength(1);
        expect(stored()[0].pictograms[1]).toMatchObject({ text: "eat", forbidden: true });
        // Still shown when editing is locked.
        localStorage.setItem("editLocked", "true");
        cleanup();
        renderApp("/sequence/m");
        expect(screen.getAllByRole("img", { name: "Forbidden" })).toHaveLength(1);
        localStorage.removeItem("editLocked");
        cleanup();
        renderApp("/sequence/m");
        await user.click(within(await openMenu(user, "eat")).getByRole("menuitem", { name: "Remove forbidden" }));
        expect(screen.queryByRole("img", { name: "Forbidden" })).not.toBeInTheDocument();
        expect(stored()[0].pictograms[1]).not.toHaveProperty("forbidden");
    });

    it("keys in the menu never drag or delete the card", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        await openMenu(user, "eat");
        await user.keyboard("{ArrowDown}{Delete}{Backspace} ");
        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
        expect(stored()[0].pictograms.map(p => p.text)).toEqual(["wake up", "eat", "school"]);
    });

    it("shows where a picture comes from", async () => {
        const own = await saveImage(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2])], { type: "image/jpeg" }));
        seed([
            {
                id: "m",
                name: "Mix",
                pictograms: [
                    { id: "a", img: ara(2517), text: "cat" },
                    {
                        id: "b",
                        img: "https://upload.wikimedia.org/thumb/a/ab/Dog.jpg/960px-Dog.jpg",
                        text: "dog",
                        credit: { author: "Jane Doe", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Dog.jpg" },
                    },
                    { id: "c", img: own, text: "kitchen" },
                    { id: "d", img: "https://pictures.example.com/bus.png", text: "bus" },
                ],
            },
        ]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        const info = async label => {
            await user.click(within(await openMenu(user, label)).getByRole("menuitem", { name: "Picture info" }));
            const dialog = await screen.findByRole("dialog", { name: "About the picture" });
            const text = within(dialog).getByTestId("picture-info").textContent;
            await user.click(within(dialog).getByRole("button", { name: "Close" }));
            await dialogClosed();
            return { text, dialog };
        };

        expect((await info("cat")).text).toMatch(/SourceARASAAC pictogramNumber2517AuthorSergio PalaoLicenseCC BY-NC-SA 4.0/);
        expect((await info("dog")).text).toMatch(/SourceWikimedia CommonsAuthorJane DoeLicenseCC BY 4.0File pagecommons.wikimedia.org/);
        expect((await info("kitchen")).text).toMatch(/SourceOwn image.*Stored size<\s1\skB/);
        expect((await info("bus")).text).toMatch(/SourceAnother websiteWebsitepictures.example.comAddresshttps:\/\/pictures.example.com\/bus.png/);
    });

    it("keeps forbidden in backups, shared files and links", async () => {
        const seq = { name: "S", pictograms: [{ img: ara(1), text: "candy", forbidden: true }, { img: ara(2), text: "apple" }] };
        const file = parseImport(JSON.stringify(await buildExport([seq], { kind: "sequence" })));
        expect(file.collections[0].pictograms).toEqual([
            { img: ara(1), text: "candy", forbidden: true },
            { img: ara(2), text: "apple" },
        ]);
        const link = decodeSequence(`#${encodeSequence(seq)}`);
        expect(link.pictograms).toEqual([
            { img: ara(1), text: "candy", forbidden: true },
            { img: ara(2), text: "apple" },
        ]);
    });

    it("shows the forbidden sign in the print preview", () => {
        seed([{ id: "m", name: "Morning", pictograms: [{ id: "a", img: ara(1), text: "candy", forbidden: true }, { id: "b", img: ara(2), text: "apple" }] }]);
        renderApp("/sequence/m/print");
        const cells = screen.getAllByTestId("print-cell");
        expect(within(cells[0]).getByRole("img", { name: "Forbidden" })).toBeInTheDocument();
        expect(within(cells[1]).queryByRole("img", { name: "Forbidden" })).not.toBeInTheDocument();
    });
});

describe("pictures from a web address", () => {
    const ara = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
    const openLinkTab = async user => {
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.click(screen.getByRole("tab", { name: "Link" }));
        return screen.getByRole("textbox", { name: "Picture address" });
    };

    it("adds a picture by its address, with a label suggested from the file name", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const user = userEvent.setup();
        renderApp("/sequence/e");
        const field = await openLinkTab(user);
        const url = "https://pictures.example.com/images/brush-teeth.png";
        await user.type(field, url);

        // Nothing to add until the picture has loaded.
        expect(screen.queryByRole("button", { name: "Add", exact: true })).not.toBeInTheDocument();
        const preview = screen.getByRole("img", { name: "Preview" });
        expect(preview).toHaveAttribute("src", url);
        expect(preview).toHaveAttribute("referrerpolicy", "no-referrer");
        fireEvent.load(preview);

        expect(screen.getByRole("textbox", { name: "Label" })).toHaveValue("brush teeth");
        await user.click(screen.getByRole("button", { name: "Add", exact: true }));
        await dialogClosed();
        expect(stored()[0].pictograms).toEqual([expect.objectContaining({ img: url, text: "brush teeth" })]);
        expect(screen.getByRole("img", { name: "brush teeth" })).toHaveAttribute("src", url);
    });

    it("explains addresses that aren't https or aren't a picture", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const user = userEvent.setup();
        renderApp("/sequence/e");
        const field = await openLinkTab(user);
        await user.type(field, "http://pictures.example.com/cat.png");
        expect(screen.getByText("Only addresses that start with https:// work.")).toBeInTheDocument();

        await user.clear(field);
        await user.type(field, "https://pictures.example.com/page.html");
        fireEvent.error(screen.getByRole("img", { name: "Preview", hidden: true }));
        expect(screen.getByText(/There's no picture at this address/)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Add", exact: true })).not.toBeInTheDocument();
    });

    it("shows icons on all five tabs", async () => {
        seed([EVENING]);
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        const tabs = screen.getAllByRole("tab");
        expect(tabs.map(t => t.textContent)).toEqual(["Favorites", "Pictograms", "Photos", "Own image", "Link"]);
        for (const tab of tabs) expect(tab.querySelector("svg")).not.toBeNull();
    });

    it("doesn't load other websites' pictures in a shared link's preview, and says so", async () => {
        const link = encodeSequence({
            name: "Web",
            pictograms: [
                { img: ara(5), text: "ara" },
                { img: "https://pictures.example.com/cat.png", text: "cat" },
            ],
        });
        renderApp(`/import#${link}`);
        const preview = screen.getByTestId("link-preview");
        const srcs = [...preview.querySelectorAll("img")].map(i => i.getAttribute("src"));
        expect(srcs).toEqual([ara(5)]);
        expect(screen.getByText(/1 picture is shown from websites other than ARASAAC/)).toBeInTheDocument();
    });
});

describe("own images", () => {
    const openOwnTab = async user => {
        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.click(screen.getByRole("tab", { name: "Own image" }));
    };

    it("adds a photo from the camera or library, stored on the device", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await openOwnTab(user);

        expect(screen.getByText("The image is stored on this device only.")).toBeInTheDocument();
        const input = screen.getByTestId("own-image-input");
        expect(input).toHaveAttribute("accept", "image/*");
        // No `capture`: phones then offer both the camera and the library.
        expect(input).not.toHaveAttribute("capture");

        await user.upload(input, new File(["raw"], "photo.jpg", { type: "image/jpeg" }));
        // Cropping is on by default, with a frame to drag and a zoom slider.
        expect(screen.getByRole("switch", { name: "Crop to a square" })).toBeChecked();
        expect(screen.getByRole("group", { name: "Choose the crop" })).toBeInTheDocument();
        expect(screen.getByText(/Pinch or use the slider to zoom/)).toBeInTheDocument();
        const zoom = screen.getByRole("slider", { name: "Zoom" });
        expect(zoom).toHaveValue("1");
        zoom.focus();
        await user.keyboard("{ArrowRight}{ArrowRight}");
        expect(Number(zoom.value)).toBeGreaterThan(1);

        const add = screen.getByRole("button", { name: "Add" });
        expect(add).toBeDisabled(); // needs a label
        await user.type(screen.getByRole("textbox", { name: "Label" }), "my room");
        await user.click(add);

        await waitFor(() => expect(stored()[0].pictograms).toHaveLength(1));
        const [p] = stored()[0].pictograms;
        expect(p.text).toBe("my room");
        expect(isLocal(p.img)).toBe(true);
        // The image itself is in IndexedDB, not localStorage.
        expect(await (await loadImage(p.img)).text()).toBe("processed:crop");
        await waitFor(() => expect(screen.getByRole("img", { name: "my room" })).toHaveAttribute("src", expect.stringMatching(/^blob:/)));
    });

    it("can keep the whole image instead of cropping", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const user = userEvent.setup();
        renderApp("/sequence/e");
        await openOwnTab(user);

        await user.upload(screen.getByTestId("own-image-input"), new File(["raw"], "photo.jpg", { type: "image/jpeg" }));
        await user.click(screen.getByRole("switch", { name: "Crop to a square" }));
        // The whole image is shown instead of the crop frame, with no zoom.
        expect(screen.getByRole("img", { name: "Preview" })).toBeInTheDocument();
        expect(screen.queryByRole("slider", { name: "Zoom" })).not.toBeInTheDocument();
        await user.type(screen.getByRole("textbox", { name: "Label" }), "whole");
        await user.click(screen.getByRole("button", { name: "Add" }));

        await waitFor(() => expect(stored()[0].pictograms).toHaveLength(1));
        expect(await (await loadImage(stored()[0].pictograms[0].img)).text()).toBe("processed:whole");
    });

    it("is labelled in Danish", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const user = userEvent.setup();
        renderApp("/sequence/e", { language: null });
        await user.click(screen.getByRole("button", { name: "Tilføj piktogram" }));
        expect(screen.getByRole("tab", { name: "Piktogram" })).toHaveAttribute("aria-selected", "true");
        await user.click(screen.getByRole("tab", { name: "Eget billede" }));
        expect(screen.getByRole("button", { name: "Tag foto eller vælg billede" })).toBeInTheDocument();
        expect(screen.getByText("Billedet gemmes kun på denne enhed.")).toBeInTheDocument();
    });
});

describe("photos from Wikimedia Commons", () => {
    const commonsResponse = {
        query: {
            pages: {
                11: {
                    pageid: 11,
                    index: 2,
                    title: "File:Brown dog.jpg",
                    imageinfo: [
                        {
                            thumburl: "https://upload.wikimedia.org/thumb/a/ab/Brown_dog.jpg/960px-Brown_dog.jpg?utm_source=commons",
                            descriptionurl: "https://commons.wikimedia.org/wiki/File:Brown_dog.jpg",
                            extmetadata: {
                                Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Jane">Jane Doe</a>' },
                                LicenseShortName: { value: "CC BY-SA 4.0" },
                            },
                        },
                    ],
                },
                10: {
                    pageid: 10,
                    index: 1,
                    title: "File:Puppy.png",
                    imageinfo: [
                        {
                            thumburl: "https://upload.wikimedia.org/c/cd/Puppy.png", // small original: no width part
                            descriptionurl: "https://commons.wikimedia.org/wiki/File:Puppy.png",
                            extmetadata: { LicenseShortName: { value: "CC0" } },
                        },
                    ],
                },
            },
        },
    };

    it("searches Commons and adds a photo with its credit, shown on the About page", async () => {
        seed([{ ...EVENING, pictograms: [] }]);
        const fetch = mockFetch(() => ({ body: commonsResponse }));
        const user = userEvent.setup();
        renderApp("/sequence/e");

        await user.click(screen.getByRole("button", { name: "Add pictogram" }));
        await user.click(screen.getByRole("tab", { name: "Photos" }));
        expect(screen.getByText(/Wikimedia Commons/)).toBeInTheDocument();
        await user.type(screen.getByRole("textbox", { name: "Search pictograms" }), "hund{Enter}");

        const url = new URL(String(fetch.mock.calls[0][0]));
        expect(url.origin + url.pathname).toBe("https://commons.wikimedia.org/w/api.php");
        expect(url.searchParams.get("origin")).toBe("*");
        expect(url.searchParams.get("gsrsearch")).toBe("hund filetype:bitmap|drawing");
        expect(url.searchParams.get("iiurlwidth")).toBe("960"); // a standard Commons width

        // Results in Commons' order (index), named after the file.
        const results = await screen.findAllByRole("button", { name: /^Select / });
        expect(results.map(b => b.getAttribute("aria-label"))).toEqual(["Select Puppy", "Select Brown dog"]);
        // The grid uses the standard 330px thumbnail; small originals as they are.
        const thumbs = results.map(b => b.querySelector("img").getAttribute("src"));
        expect(thumbs).toEqual([
            "https://upload.wikimedia.org/c/cd/Puppy.png",
            "https://upload.wikimedia.org/thumb/a/ab/Brown_dog.jpg/330px-Brown_dog.jpg?utm_source=commons",
        ]);

        await user.click(screen.getByRole("button", { name: "Select Brown dog" }));
        await user.click(screen.getByRole("button", { name: "Add 1 pictogram" }));
        await waitFor(() => expect(stored()[0].pictograms).toHaveLength(1));
        expect(stored()[0].pictograms[0]).toMatchObject({
            text: "hund", // the search word, editable afterwards
            img: "https://upload.wikimedia.org/thumb/a/ab/Brown_dog.jpg/960px-Brown_dog.jpg?utm_source=commons",
            credit: {
                author: "Jane Doe",
                license: "CC BY-SA 4.0",
                url: "https://commons.wikimedia.org/wiki/File:Brown_dog.jpg",
            },
        });

        await dialogClosed();
        await user.click(screen.getByRole("button", { name: "Open menu" }));
        await user.click(await screen.findByRole("link", { name: "About" }));
        const credits = await screen.findByRole("list", { name: "Photos from Wikimedia Commons" });
        expect(credits).toHaveTextContent("Jane Doe, CC BY-SA 4.0");
        expect(within(credits).getByRole("link", { name: "Jane Doe" })).toHaveAttribute(
            "href",
            "https://commons.wikimedia.org/wiki/File:Brown_dog.jpg"
        );
    });

    it("shows no credits section when no Commons photos are used", async () => {
        seed([MORNING]);
        renderApp("/about");
        expect(screen.queryByRole("list", { name: "Photos from Wikimedia Commons" })).not.toBeInTheDocument();
    });
});

describe("about page", () => {
    it("shows the logo at the top and the privacy statement", () => {
        renderApp("/about");
        const logo = screen.getByRole("img", { name: "Picto logo" });
        expect(logo.getAttribute("src")).toMatch(/svg/);
        // Logo sits in the same header row as the page title.
        expect(logo.parentElement).toContainElement(screen.getByRole("heading", { level: 1, name: "About Picto" }));

        const privacy = screen.getByRole("region", { name: "Privacy and data protection" });
        expect(privacy).toHaveTextContent("Your data stays on this device.");
        expect(privacy).toHaveTextContent(/never sent to a server/);
        expect(privacy).toHaveTextContent(/no cookies, analytics or ads/);
        expect(privacy).toHaveTextContent(/only the search word is sent to ARASAAC .* or Wikimedia Commons/);
    });

    it("links to the source code", () => {
        renderApp("/about");
        expect(screen.getByRole("link", { name: "Source code on GitHub" })).toHaveAttribute(
            "href",
            "https://github.com/mgade84/picto"
        );
    });

    it("is in Danish", () => {
        renderApp("/about", { language: null });
        expect(screen.getByRole("img", { name: "Picto-logo" })).toBeInTheDocument();
        const privacy = screen.getByRole("region", { name: "Databeskyttelse og privatliv" });
        expect(privacy).toHaveTextContent("Dine data bliver på enheden.");
        expect(privacy).toHaveTextContent(/Picto bruger ikke cookies/);
    });
});

describe("storage", () => {
    it("warns when a change can't be saved, until closed", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        expect(screen.queryByText(/couldn't be saved/)).not.toBeInTheDocument();

        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new DOMException("full", "QuotaExceededError");
        });
        await user.click(screen.getByRole("button", { name: "Edit label of eat" }));
        await user.keyboard("{Control>}a{/Control}breakfast{Enter}");

        const warning = await screen.findByRole("alert");
        expect(warning).toHaveTextContent("Your changes couldn't be saved. The browser's storage is full or blocked");
        await user.click(within(warning).getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    });

    it("shows how much storage is used in Settings", async () => {
        seed([MORNING, EVENING]);
        Object.defineProperty(navigator, "storage", {
            configurable: true,
            value: { estimate: async () => ({ usage: 2_300_000, quota: 1_200_000_000 }) },
        });
        try {
            renderApp("/settings");
            expect(screen.getByRole("heading", { name: "Storage" })).toBeInTheDocument();
            // Two short sequences take well under 1 kB of the ~5 MB.
            expect(screen.getByTestId("storage-sequences")).toHaveTextContent("Sequences and settings: < 1 kB of about 5 MB");
            expect(await screen.findByTestId("storage-images")).toHaveTextContent("Own images: 2.3 MB of about 1.2 GB");
        } finally {
            delete navigator.storage;
        }
    });

    it("shows a bar for each storage type, coloured by how full it is", async () => {
        seed([MORNING]);
        const bars = async usage => {
            Object.defineProperty(navigator, "storage", {
                configurable: true,
                value: { estimate: async () => ({ usage, quota: 1_000_000_000 }) },
            });
            const view = renderApp("/settings");
            const images = await screen.findByRole("progressbar", { name: /^Own images:/ });
            const sequences = screen.getByRole("progressbar", { name: /^Sequences and settings:/ });
            const result = { images, sequences };
            return { ...result, done: () => view.unmount() };
        };
        try {
            // A tiny but real amount still shows a sliver, not an empty bar.
            let r = await bars(20_000_000);
            expect(Number(r.sequences.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(1);
            expect(r.sequences.getAttribute("aria-valuetext")).toMatch(/^Sequences and settings: <\s1\skB of about 5\sMB$/);
            expect(Number(r.images.getAttribute("aria-valuenow"))).toBe(2);
            expect(r.images.className).toMatch(/colorPrimary/);
            r.done();

            r = await bars(850_000_000); // 85 %: getting full
            expect(Number(r.images.getAttribute("aria-valuenow"))).toBe(85);
            expect(r.images.className).toMatch(/colorWarning/);
            r.done();

            r = await bars(970_000_000); // 97 %: nearly full
            expect(r.images.className).toMatch(/colorError/);
            r.done();
        } finally {
            delete navigator.storage;
        }
    });

    it("formats sizes in Danish", async () => {
        seed([MORNING]);
        Object.defineProperty(navigator, "storage", {
            configurable: true,
            value: { estimate: async () => ({ usage: 2_300_000, quota: 1_200_000_000 }) },
        });
        try {
            renderApp("/settings", { language: null });
            expect(screen.getByRole("heading", { name: "Lagerplads" })).toBeInTheDocument();
            expect(screen.getByTestId("storage-sequences")).toHaveTextContent("Sekvenser og indstillinger: < 1 kB af ca. 5 MB");
            expect(await screen.findByTestId("storage-images")).toHaveTextContent("Egne billeder: 2,3 MB af ca. 1,2 GB");
        } finally {
            delete navigator.storage;
        }
    });
});

describe("import and export", () => {
    const pictoFile = (kind, collections, images = {}) =>
        new File([JSON.stringify({ format: "picto", version: 1, kind, exported: "2026-11-01T10:00:00Z", collections, images })], "x.json", {
            type: "application/json",
        });
    const ara = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
    const JPEG_B64 = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3));

    it("imports a shared sequence from the list and opens it", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp();

        await user.upload(
            screen.getByTestId("import-input"),
            pictoFile("sequence", [
                { name: "Morning", pictograms: [{ img: ara(1), text: "shoes" }, { img: "local:k", text: "our kitchen" }] },
            ], { k: { type: "image/jpeg", data: JPEG_B64 } })
        );
        const dialog = await screen.findByRole("dialog", { name: "Import sequence" });
        expect(within(dialog).getByTestId("import-summary")).toHaveTextContent("Sequences1Pictograms2Own images1");
        expect(within(dialog).getByText("Made 1 November 2026")).toBeInTheDocument();
        // A shared sequence can only be added, never replace everything.
        expect(within(dialog).queryByRole("button", { name: "Replace everything" })).not.toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Add" }));

        // Opens the new sequence, renamed so it doesn't clash.
        expect(await screen.findByRole("heading", { name: "Morning (2)" })).toBeInTheDocument();
        expect(stored().map(c => c.name)).toEqual(["Morning", "Morning (2)"]);
        const [shoes, kitchen] = stored()[1].pictograms;
        expect(shoes).toMatchObject({ img: ara(1), text: "shoes" });
        // The own image was stored under a new local id.
        expect(isLocal(kitchen.img)).toBe(true);
        expect(kitchen.img).not.toBe("local:k");
        expect((await loadImage(kitchen.img)).size).toBe(7);
    });

    it("restores a backup by adding, or by replacing everything after a confirmation", async () => {
        seed([MORNING, EVENING]);
        const backup = pictoFile("backup", [
            { name: "School", pictograms: [{ img: ara(3), text: "bag" }] },
            { name: "Evening", pictograms: [{ img: ara(4), text: "bath" }] },
        ]);
        const user = userEvent.setup();
        renderApp("/settings");

        await user.upload(screen.getByTestId("import-input"), backup);
        let dialog = await screen.findByRole("dialog", { name: "Restore backup" });
        await user.click(within(dialog).getByRole("button", { name: "Add" }));
        await waitFor(() => expect(stored().map(c => c.name)).toEqual(["Morning", "Evening", "School", "Evening (2)"]));
        expect(await screen.findByText("2 sequences added.")).toBeInTheDocument();

        await user.upload(screen.getByTestId("import-input"), backup);
        dialog = await screen.findByRole("dialog", { name: "Restore backup" });
        await user.click(within(dialog).getByRole("button", { name: "Replace everything" }));
        const confirm = await screen.findByRole("dialog", { name: "Replace everything?" });
        expect(confirm).toHaveTextContent("All your current sequences (4) are deleted and replaced by the backup.");
        await user.click(within(confirm).getByRole("button", { name: "Replace everything" }));
        await waitFor(() => expect(stored().map(c => c.name)).toEqual(["School", "Evening"]));
    });

    it("refuses a file that isn't a Picto file", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/settings");
        await user.upload(screen.getByTestId("import-input"), new File(["{}"], "other.json", { type: "application/json" }));
        expect(await screen.findByText("This isn't a Picto file.")).toBeInTheDocument();
        expect(stored()).toHaveLength(1);
    });

    it("hides importing while editing is locked, but still allows sharing", async () => {
        seed([MORNING]);
        localStorage.setItem("editLocked", "true");
        renderApp();
        expect(screen.queryByRole("button", { name: "Import" })).not.toBeInTheDocument();
        renderApp("/sequence/m");
        expect(screen.getAllByRole("button", { name: "Share sequence" }).length).toBeGreaterThan(0);
    });

    it("puts print and share in the top bar, before the padlock, only on a sequence's page", async () => {
        seed([MORNING]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        const bar = screen.getByRole("banner");
        const print = within(bar).getByRole("link", { name: "Print Morning" });
        const share = within(bar).getByRole("button", { name: "Share sequence" });
        const lock = within(bar).getByRole("button", { name: "Lock editing" });
        expect(print.nextElementSibling).toBe(share);
        expect(share.nextElementSibling).toBe(lock);
        await user.click(print);
        expect(await screen.findByRole("region", { name: "Print preview" })).toBeInTheDocument();
        cleanup();
        for (const path of ["/", "/settings", "/about", "/sequence/m/print"]) {
            renderApp(path);
            const top = within(screen.getByRole("banner"));
            expect(top.queryByRole("button", { name: "Share sequence" }), path).not.toBeInTheDocument();
            expect(top.queryByRole("link", { name: "Print Morning" }), path).not.toBeInTheDocument();
            cleanup();
        }
    });

    it("shares a sequence as a link that decodes back to it", async () => {
        seed([{ id: "m", name: "Morning", pictograms: ["wake up", "eat", "school"].map((text, i) => ({ id: `p${i}`, img: ara(10 + i), text })) }]);
        const user = userEvent.setup();
        renderApp("/sequence/m");
        await user.click(screen.getByRole("button", { name: "Share sequence" }));

        const dialog = await screen.findByRole("dialog", { name: "Share “Morning”" });
        expect(within(dialog).getByRole("button", { name: "Share as file" })).toBeEnabled();
        const link = within(dialog).getByRole("textbox", { name: "Link to the sequence" }).value;
        expect(link).toMatch(/^http:\/\/localhost(:\d+)?\/import#s=/);
        const decoded = decodeSequence(new URL(link).hash);
        expect(decoded.name).toBe("Morning");
        expect(decoded.pictograms.map(p => p.text)).toEqual(["wake up", "eat", "school"]);
    });

    it("warns that a link to a long sequence may be cut, and shows a QR code", async () => {
        seed([{ id: "long", name: "Long", pictograms: Array.from({ length: 101 }, (_, i) => ({ id: `p${i}`, img: ara(10 + i), text: `step ${i}` })) }]);
        const user = userEvent.setup();
        renderApp("/sequence/long");
        await user.click(screen.getAllByRole("button", { name: "Share sequence" })[0]);
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByRole("textbox", { name: "Link to the sequence" })).toBeInTheDocument();
        expect(dialog).toHaveTextContent("more than 100 pictograms, so the link is very long");

        const qr = within(dialog).getByRole("button", { name: "QR code" });
        expect(qr).toHaveAttribute("aria-expanded", "false");
        await user.click(qr);
        const img = await within(dialog).findByRole("img", { name: "QR code for the link" });
        expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
        expect(qr).toHaveAttribute("aria-expanded", "true");
    }, 15000);

    it("explains that sequences with own images can only be shared as a file", async () => {
        seed([{ id: "o", name: "Own", pictograms: [picto("a", "kitchen"), { id: "b", img: "local:x", text: "room" }] }]);
        const user = userEvent.setup();
        renderApp("/sequence/o");
        await user.click(screen.getByRole("button", { name: "Share sequence" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).queryByRole("textbox", { name: "Link to the sequence" })).not.toBeInTheDocument();
        expect(dialog).toHaveTextContent("can't be shared as a link");
    });

    it("adds a sequence from a shared link", async () => {
        seed([MORNING]);
        const hash = encodeSequence({ name: "Bedtime", pictograms: [{ img: ara(5), text: "pyjamas" }, { img: ara(6), text: "teeth" }] });
        const user = userEvent.setup();
        renderApp(`/import#${hash}`);

        expect(screen.getByText("Add the sequence “Bedtime” with 2 pictograms?")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Add" }));
        expect(await screen.findByRole("heading", { name: "Bedtime" })).toBeInTheDocument();
        expect(stored()[1]).toMatchObject({ name: "Bedtime", pictograms: [{ text: "pyjamas" }, { text: "teeth" }] });
    });

    it("rejects a broken link and waits for unlocking", () => {
        renderApp("/import#s=broken");
        expect(screen.getByText("The link is invalid or damaged.")).toBeInTheDocument();
        cleanup();

        localStorage.setItem("editLocked", "true");
        renderApp(`/import#${encodeSequence({ name: "B", pictograms: [{ img: ara(5), text: "x" }] })}`);
        expect(screen.getByText("Editing is locked. Unlock it to add the sequence.")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
    });
});

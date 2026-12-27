import { expect, test } from "@playwright/test";
import { card, imageSize, storedProgress, landscapePhoto, openSeededSequence, storedTexts, stubCommons } from "./helpers";

// Runs on the phone projects (iPhone SE (3rd gen) on WebKit, Pixel 7 on
// Chromium): every screen must fit the width without sideways scrolling, and
// the main flows must work by tapping.

async function expectNoHorizontalScroll(page, path) {
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
}

const shot = (page, name, testInfo) =>
    page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: !name.startsWith("search") });

test("every screen fits the phone's width", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    await page.evaluate(() => {
        const data = JSON.parse(localStorage.getItem("collections"));
        data.collections.push({ id: "s2", name: "A rather long sequence name for school days", pictograms: [] });
        localStorage.setItem("collections", JSON.stringify(data));
    });

    for (const [path, name] of [
        ["/", "collections"],
        ["/sequence/s1", "sequence"],
        ["/sequence/s1/print", "print"],
        ["/settings", "settings"],
        ["/about", "about"],
    ]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await expectNoHorizontalScroll(page, path);
        await shot(page, name, testInfo);
    }

    // Sequence names get a usable width and never run under the row's buttons.
    await page.goto("/");
    for (const [text, button] of [
        ["Morning", "Print Morning"],
        ["A rather long sequence name for school days", "Print A rather long sequence name for school days"],
    ]) {
        const name = await page.getByText(text, { exact: true }).boundingBox();
        const action = await page.getByRole("link", { name: button }).boundingBox();
        expect(name.x + name.width, `"${text}" overlaps its buttons`).toBeLessThanOrEqual(action.x);
        expect(name.width).toBeGreaterThan(60);
    }
    // The first three pictograms are previewed on phones too.
    const morning = page.getByRole("listitem").filter({ hasText: "Morning" });
    await expect(morning.getByTestId("sequence-preview").locator("img")).toHaveCount(3);
});

test("a pictogram card gives most of its room to the picture", async ({ page }) => {
    await openSeededSequence(page);
    const picture = page.getByRole("img", { name: "eat" });
    const cardBox = await card(page, "eat").boundingBox();
    const imgBox = await picture.boundingBox();
    // Square, like the printed cards.
    expect(cardBox.height).toBeCloseTo(cardBox.width, 0);
    expect(imgBox.width).toBeGreaterThanOrEqual(cardBox.width - 16);
    expect(imgBox.height / cardBox.height).toBeGreaterThan(0.8);
    // Little room around the label, but it's still a full-size tap target.
    const label = await page.getByRole("button", { name: "Edit label of eat" }).boundingBox();
    expect(label.height).toBeGreaterThanOrEqual(44);
    expect(label.y + label.height / 2).toBeGreaterThan(imgBox.y + imgBox.height);
    expect(cardBox.y + cardBox.height - (imgBox.y + imgBox.height)).toBeLessThan(40);
});

test("tapping a picture marks it done: faded, half size, next one highlighted", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    const full = await card(page, "wake up").boundingBox();
    await page.getByRole("button", { name: "Done: wake up" }).tap();
    await expect(page.getByRole("button", { name: "Done: wake up" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(async () => (await card(page, "wake up").boundingBox()).width).toBeCloseTo(full.width / 2, 0);
    const half = await card(page, "wake up").boundingBox();
    expect(half.height).toBeCloseTo(half.width, 0); // still square
    await expect(page.getByRole("button", { name: "Start over" })).toBeVisible();
    await expectNoHorizontalScroll(page, "done");
    // The label is still a full-size tap target on a small card.
    const label = await page.getByRole("button", { name: "Edit label of wake up" }).boundingBox();
    expect(label.height).toBeGreaterThanOrEqual(44);
    await shot(page, "done", testInfo);

    // Also when locked, and it survives a reload.
    await page.getByRole("button", { name: "Lock editing" }).tap();
    await page.getByRole("button", { name: "Done: eat" }).tap();
    await page.reload();
    await expect(page.getByRole("button", { name: "Done: eat" })).toHaveAttribute("aria-pressed", "true");
    expect(Object.values(await storedProgress(page))[0]).toHaveLength(2);
    await page.getByRole("button", { name: "Start over" }).tap();
    expect(await storedProgress(page)).toEqual({});
});

// A card's shape (height for its width) and the space to the next card, both
// relative to its width: they should stay the same at every zoom level.
async function cardProportions(page) {
    const a = await card(page, "wake up").boundingBox();
    const b = await card(page, "eat").boundingBox();
    return { shape: a.height / a.width, gap: (b.y - (a.y + a.height)) / a.width };
}

test("zoom in Settings: 100% fills the screen's width less a small margin", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    const width = page.viewportSize().width;
    const before = await card(page, "eat").boundingBox();
    expect(before.width).toBeCloseTo((width - 16) / 2, -1); // 50% by default

    await page.goto("/settings");
    const slider = page.getByRole("slider", { name: /^Zoom/ });
    await slider.focus();
    await page.keyboard.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "100%");
    await page.goto("/sequence/s1");
    const full = await card(page, "eat").boundingBox();
    expect(full.width).toBeCloseTo(width - 16, 0);
    expect(full.x).toBeCloseTo(8, 0);
    await expectNoHorizontalScroll(page, "sequence at 100%");
    const img = await page.getByRole("img", { name: "eat" }).boundingBox();
    expect(img.height).toBeGreaterThan(full.width * 0.8);
    await shot(page, "zoom-100", testInfo);
    const large = await cardProportions(page);

    await page.goto("/settings");
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(slider).toHaveAttribute("aria-valuetext", "10%");
    await page.goto("/sequence/s1");
    expect((await card(page, "eat").boundingBox()).width).toBeCloseTo(Math.floor((width - 16) * 0.1), 0);
    await expectNoHorizontalScroll(page, "sequence at 10%");
    await shot(page, "zoom-10", testInfo);
    // Padding, borders, the label and the space between cards shrank with it.
    const small = await cardProportions(page);
    // Square at every zoom level.
    expect(large.shape).toBeCloseTo(1, 2);
    expect(small.shape).toBeCloseTo(1, 1);
    expect(small.gap).toBeCloseTo(large.gap, 1);
    // The label's tap target shrinks too, but stays half as tall as the card is wide.
    const tiny = await card(page, "eat").boundingBox();
    const label = await page.getByRole("button", { name: "Edit label of eat" }).boundingBox();
    expect(label.height).toBeGreaterThanOrEqual(Math.min(44, tiny.width / 2) - 1);
});

test("the floating + button stays in the corner and never covers the last card", async ({ page }) => {
    await openSeededSequence(page);
    const fab = await page.getByRole("button", { name: "Add pictogram" }).boundingBox();
    const view = page.viewportSize();
    expect(fab.x + fab.width).toBeGreaterThan(view.width - 40);
    expect(fab.y + fab.height).toBeGreaterThan(view.height - 40);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(200);
    const last = await page.getByRole("button", { name: "Edit label of school" }).boundingBox();
    const fabNow = await page.getByRole("button", { name: "Add pictogram" }).boundingBox();
    expect(last.y + last.height).toBeLessThanOrEqual(fabNow.y);
});

test("the Add dialog's five tabs fit the phone, with icons", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    await page.getByRole("button", { name: "Add pictogram" }).tap();
    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(5);
    const width = page.viewportSize().width;
    for (let i = 0; i < 5; i++) {
        const box = await tabs.nth(i).boundingBox();
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        expect(box.height).toBeGreaterThanOrEqual(44);
        await expect(tabs.nth(i).locator("svg")).toBeVisible();
    }
    await expectNoHorizontalScroll(page, "add dialog");
    await page.getByRole("tab", { name: "Link" }).tap();
    await shot(page, "add-link", testInfo);
    // Danish labels are the longest.
    await page.evaluate(() => localStorage.setItem("language", JSON.stringify("da")));
    await page.reload();
    await page.getByRole("button", { name: "Tilføj piktogram" }).tap();
    for (let i = 0; i < 5; i++) {
        const box = await tabs.nth(i).boundingBox();
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
        const fits = await tabs.nth(i).evaluate(el => el.scrollWidth <= el.clientWidth + 1);
        expect(fits, `tab ${i} label fits`).toBe(true);
    }
    await shot(page, "add-tabs-da", testInfo);
});

test("many search results never squeeze the tabs: only the results scroll", async ({ page }, testInfo) => {
    await page.route("https://api.arasaac.org/**", route =>
        route.fulfill({ json: Array.from({ length: 60 }, (_, i) => ({ _id: 3000 + i, keywords: [{ keyword: `ball ${i}` }] })) })
    );
    await openSeededSequence(page);
    await page.getByRole("button", { name: "Add pictogram" }).tap();
    await page.getByRole("tab", { name: "Pictograms" }).tap();
    await page.getByRole("textbox", { name: "Search pictograms" }).fill("ball");
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    await expect(page.getByRole("button", { name: /^Select / })).toHaveCount(60);

    const check = async when => {
        const tab = await page.getByRole("tab", { name: "Pictograms" }).boundingBox();
        const label = await page.getByRole("tab", { name: "Pictograms" }).getByText("Pictograms").boundingBox();
        const search = await page.getByRole("search").boundingBox();
        expect(tab.height, `${when}: tab keeps its height`).toBeGreaterThanOrEqual(60);
        expect(label.y + label.height, `${when}: tab label above the search box`).toBeLessThanOrEqual(search.y);
        expect(search.y, `${when}: search box on screen`).toBeGreaterThanOrEqual(0);
    };
    await check("after searching");
    // Scrolling the results keeps the tabs and the search box in place.
    await page.getByRole("button", { name: "Select ball 59" }).scrollIntoViewIfNeeded();
    await check("after scrolling");
    await shot(page, "many-results", testInfo);
});

test("the card menu: forbidden sign, picture info, and a PDF with the sign", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    const menuButton = page.getByRole("button", { name: "Options for eat" });
    const box = await menuButton.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await menuButton.tap();
    await page.getByRole("menuitem", { name: "Mark as forbidden" }).tap();
    await expect(page.getByRole("img", { name: "Forbidden" })).toBeVisible();
    // Tapping the menu didn't move or delete anything.
    expect(await storedTexts(page)).toEqual(["wake up", "eat", "school"]);
    await shot(page, "forbidden", testInfo);

    await page.getByRole("button", { name: "Options for eat" }).tap();
    await page.getByRole("menuitem", { name: "Picture info" }).tap();
    const dialog = page.getByRole("dialog", { name: "About the picture" });
    await expect(dialog.getByTestId("picture-info")).toContainText("ARASAAC pictogram");
    await expectNoHorizontalScroll(page, "picture info");
    // The picture is as wide as the dialog, which leaves 16 px each side.
    const picture = await dialog.getByTestId("picture-info-image").boundingBox();
    expect(picture.width).toBeCloseTo(page.viewportSize().width - 32, 0);
    expect(picture.x).toBeCloseTo(16, 0);
    await page.waitForTimeout(400); // the dialog's fade-in, for the screenshot
    await shot(page, "picture-info", testInfo);
    await dialog.getByRole("button", { name: "Close" }).tap();

    await page.goto("/sequence/s1/print");
    await expect(page.getByTestId("print-cell").nth(1).getByRole("img", { name: "Forbidden" })).toBeVisible();
    await page.getByRole("button", { name: "Save PDF" }).tap();
    await expect(page.getByRole("button", { name: "Save PDF" })).toBeEnabled();
});

test("buttons are big enough to tap", async ({ page }) => {
    await openSeededSequence(page);
    for (const path of ["/", "/sequence/s1", "/sequence/s1/print"]) {
        await page.goto(path);
        const small = await page.evaluate(() =>
            [...document.querySelectorAll("button, a[href], [role=button]")]
                .filter(el => el.offsetParent !== null)
                .map(el => ({ name: el.getAttribute("aria-label") || el.textContent.trim(), ...el.getBoundingClientRect().toJSON() }))
                .filter(b => b.width < 44 || b.height < 44)
                .map(b => `${b.name} (${Math.round(b.width)}x${Math.round(b.height)})`)
        );
        expect(small, `small tap targets on ${path}`).toEqual([]);
    }
});

test("search, add, relabel and lock by tapping", async ({ page }) => {
    await page.route("https://api.arasaac.org/**", route =>
        route.fulfill({
            json: Array.from({ length: 12 }, (_, i) => 2517 + i).map((_id, i) => ({ _id, keywords: [{ keyword: i ? `cat ${i}` : "cat" }] })),
        })
    );
    await openSeededSequence(page);

    await page.getByRole("button", { name: "Add pictogram" }).tap();
    await page.getByRole("textbox", { name: "Search pictograms" }).fill("cat");
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    // Results are big square tiles, at least three to a row, within the screen.
    const tiles = page.getByTestId("search-results").getByRole("button", { name: /^Select / });
    await expect(tiles).toHaveCount(12);
    const boxes = await Promise.all([0, 1, 2].map(i => tiles.nth(i).boundingBox()));
    expect(new Set(boxes.map(b => Math.round(b.y))).size, "three tiles in the first row").toBe(1);
    for (const b of boxes) {
        expect(b.width).toBeGreaterThanOrEqual(96);
        expect(Math.abs(b.width - b.height)).toBeLessThan(2);
    }
    expect(boxes[2].x + boxes[2].width).toBeLessThanOrEqual(page.viewportSize().width);
    await shot(page, "search-results", test.info());
    // Choose two; the add bar stays on screen, below the results, while they scroll.
    await page.getByRole("button", { name: "Select cat 11" }).tap();
    await page.getByRole("button", { name: "Select cat", exact: true }).tap();
    const addBar = page.getByRole("button", { name: "Add 2 pictograms" });
    await expect(addBar).toBeInViewport();
    // Both picks show in the bar, at tappable size, within the screen.
    const picks = page.getByRole("list", { name: "Selected pictograms" }).getByRole("button");
    await expect(picks).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
        const b = await picks.nth(i).boundingBox();
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize().width);
    }
    for (const name of ["Add 2 pictograms", "Clear"]) {
        const b = await page.getByRole("button", { name }).boundingBox();
        expect(b.height, name).toBeGreaterThanOrEqual(44);
        expect(b.y + b.height).toBeLessThanOrEqual(page.viewportSize().height);
    }
    await shot(page, "search-selected", test.info());
    await addBar.tap();
    await expect.poll(() => storedTexts(page)).toEqual(["wake up", "eat", "school", "cat 11", "cat"]);

    await page.getByRole("button", { name: "Edit label of cat", exact: true }).tap();
    const field = page.getByRole("textbox", { name: "Label" });
    await field.fill("kitten");
    await field.press("Enter");
    await expect.poll(() => storedTexts(page)).toEqual(["wake up", "eat", "school", "cat 11", "kitten"]);

    await page.getByRole("button", { name: "Lock editing" }).tap();
    await expect(page.getByRole("button", { name: "Add pictogram" })).toHaveCount(0);
});

test("opens the print preview and saves a PDF", async ({ page }) => {
    await openSeededSequence(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Print Morning" }).tap();
    await expect(page.getByRole("img", { name: "Page 1 of 1" })).toBeVisible();

    // No share sheet in the test browsers, so it falls back to a download.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save PDF" }).tap();
    expect((await download).suggestedFilename()).toBe("Morning.pdf");
});

test("the print preview shows the whole A4 page on screen", async ({ page }) => {
    await openSeededSequence(page);
    await page.goto("/sequence/s1/print");
    const viewport = page.viewportSize();
    for (const orientation of ["Landscape", "Portrait"]) {
        await page.getByRole("button", { name: orientation }).tap();
        const sheet = await page.getByRole("img", { name: "Page 1 of 1" }).boundingBox();
        expect(sheet.x).toBeGreaterThanOrEqual(0);
        expect(sheet.x + sheet.width).toBeLessThanOrEqual(viewport.width);
        // A4's proportions (297 / 210), whichever way round.
        const ratio = Math.max(sheet.width, sheet.height) / Math.min(sheet.width, sheet.height);
        expect(ratio).toBeCloseTo(297 / 210, 1);
    }
});

test("pages can be stepped through by tapping and each fits the screen", async ({ page }) => {
    await openSeededSequence(page);
    await page.goto("/sequence/s1/print");
    await page.getByRole("button", { name: "Fewer per row" }).tap();
    await page.getByRole("button", { name: "Fewer per row" }).tap();
    await expect(page.getByTestId("page-indicator")).toHaveText("Page 1 of 3");
    await expectNoHorizontalScroll(page, "print with 3 pages");

    const viewport = page.viewportSize();
    for (const n of [2, 3]) {
        await page.getByRole("button", { name: "Next page" }).tap();
        await expect(page.getByTestId("page-indicator")).toHaveText(`Page ${n} of 3`);
        const sheet = page.getByRole("img", { name: `Page ${n} of 3` });
        // The carousel scrolls smoothly: wait until the sheet has arrived.
        await expect
            .poll(async () => {
                const box = await sheet.boundingBox();
                return box.x >= 0 && box.x + box.width <= viewport.width;
            })
            .toBe(true);
    }
});

test("manual print sizes fit the phone and can be typed", async ({ page }, testInfo) => {
    await openSeededSequence(page);
    await page.goto("/sequence/s1/print");
    await page.getByRole("button", { name: "Manual size" }).tap();
    const size = page.getByRole("textbox", { name: "Size" });
    await size.tap();
    await size.fill("6,5");
    await expect(size).toHaveValue("6,5");
    for (const name of ["Size", "Horizontal spacing", "Vertical spacing"]) {
        await expect(page.getByRole("textbox", { name })).toBeVisible();
    }
    await expectNoHorizontalScroll(page, "print, manual size");
    await shot(page, "print-manual", testInfo);
});

test("the back arrow and title sit in the same place on the sequence and print pages", async ({ page }) => {
    await openSeededSequence(page);
    const header = async path => {
        await page.goto(path);
        const back = await page.getByRole("link", { name: "Back to collections" }).boundingBox();
        const title = await page.getByRole("heading", { level: 2, name: "Morning" }).boundingBox();
        return [back.x, back.y, back.width, title.x, title.y].map(Math.round);
    };
    expect(await header("/sequence/s1/print")).toEqual(await header("/sequence/s1"));
});

test("adds an own photo and keeps it after a reload", async ({ page, browser }) => {
    await openSeededSequence(page);
    await page.getByRole("button", { name: "Add pictogram" }).tap();
    await page.getByRole("tab", { name: "Own image" }).tap();
    await page.getByTestId("own-image-input").setInputFiles(await landscapePhoto(browser));
    await expect(page.getByTestId("own-image-frame").locator("img")).toBeVisible();

    await page.getByRole("textbox", { name: "Label" }).fill("holiday");
    await page.getByRole("button", { name: "Add", exact: true }).tap();
    await expect.poll(() => storedTexts(page)).toEqual(["wake up", "eat", "school", "holiday"]);

    // Still there after a reload (IndexedDB), on the card and in the list.
    await page.reload();
    expect(await imageSize(page.getByRole("img", { name: "holiday" }))).toEqual([600, 600]);
    await page.goto("/");
    await expect(page.getByText("4 pictograms")).toBeVisible();
});

test("adds a photo from Wikimedia Commons", async ({ page }) => {
    await stubCommons(page);
    await openSeededSequence(page);

    await page.getByRole("button", { name: "Add pictogram" }).tap();
    await page.getByRole("tab", { name: "Photos" }).tap();
    await page.getByRole("textbox", { name: "Search pictograms" }).fill("ball");
    await page.getByRole("button", { name: "Search", exact: true }).tap();
    await page.getByRole("button", { name: "Select Red ball" }).tap();
    await page.getByRole("button", { name: "Add 1 pictogram" }).tap();

    await expect.poll(() => storedTexts(page)).toEqual(["wake up", "eat", "school", "ball"]);
    expect((await imageSize(page.getByRole("img", { name: "ball" })))[0]).toBeGreaterThan(0);

    await page.goto("/about");
    await expect(page.getByRole("list", { name: "Photos from Wikimedia Commons" })).toHaveText("Ann Example, CC BY 4.0");
});

test("Settings shows how much storage is used", async ({ page }) => {
    await openSeededSequence(page);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Storage" })).toBeVisible();
    await expect(page.getByTestId("storage-sequences")).toHaveText(/^Sequences and settings: (<\s1|[\d.]+)\skB of about 5\sMB$/); // \s: sizes use non-breaking spaces
    // The estimate exists only in secure contexts: HTTPS in production,
    // http://localhost here.
    expect(await page.evaluate(() => window.isSecureContext)).toBe(true);
    await expect(page.getByTestId("storage-images")).toHaveText(/^Own images: (<\s)?[\d.]+\s[kMG]B of about [\d.]+\s[MG]B$/);
    // A bar under each line, visible even for a small amount.
    for (const name of [/^Sequences and settings:/, /^Own images:/]) {
        await expect(page.getByRole("progressbar", { name })).toBeVisible();
    }
    const bar = page.getByTestId("storage-sequences-bar");
    const fill = await bar.locator(".MuiLinearProgress-bar").boundingBox();
    const track = await bar.boundingBox();
    expect(fill.x + fill.width - track.x).toBeGreaterThan(0); // a sliver shows
});

test("warns when the browser's storage is really full", async ({ page }) => {
    await openSeededSequence(page);
    // Fill localStorage up to the browser's real limit with filler.
    const filled = await page.evaluate(() => {
        const chunk = "x".repeat(256 * 1024);
        let n = 0;
        try {
            for (;;) localStorage.setItem(`filler-${n++}`, chunk);
        } catch {
            for (let size = 128 * 1024; size >= 16; size /= 2) {
                try {
                    for (;;) localStorage.setItem(`filler-${n++}`, "x".repeat(size));
                } catch {
                    // this size no longer fits; try a smaller one
                }
            }
        }
        return n;
    });
    expect(filled).toBeGreaterThan(5);

    // An edit that makes the saved sequence longer can't be stored any more.
    await page.getByRole("button", { name: "Edit label of eat" }).tap();
    await page.getByRole("textbox", { name: "Label" }).fill("eat a really big breakfast with the whole family");
    await page.getByRole("textbox", { name: "Label" }).press("Enter");
    await expect(page.getByRole("alert")).toContainText("Your changes couldn't be saved");

    // Freeing space and editing again saves normally.
    await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("filler-")).forEach(k => localStorage.removeItem(k)));
    await page.getByRole("alert").getByRole("button", { name: "Close" }).tap();
    await page.getByRole("button", { name: /^Edit label of eat a really/ }).tap();
    await page.getByRole("textbox", { name: "Label" }).fill("breakfast");
    await page.getByRole("textbox", { name: "Label" }).press("Enter");
    await expect.poll(() => storedTexts(page)).toEqual(["wake up", "breakfast", "school"]);
    await expect(page.getByRole("alert")).toHaveCount(0);
});

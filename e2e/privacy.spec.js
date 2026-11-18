import { expect, test } from "@playwright/test";
import { landscapePhoto, openSeededSequence, stubCommons } from "./helpers";

// Checks the privacy statement on the About page against what the browser
// actually does. If this fails, either fix the app or update the statement.

function recordRequests(page) {
    const requests = [];
    page.on("request", r => requests.push({ method: r.method(), url: new URL(r.url()), body: r.postData() }));
    return requests;
}

test("using Picto sends no user data anywhere", async ({ page, browser, baseURL }) => {
    const requests = recordRequests(page);
    const app = new URL(baseURL).host;

    // A full session without searching: sequences, own photo, editing,
    // lock, print preview, PDF, settings and About.
    await openSeededSequence(page);
    await page.getByRole("button", { name: "Add pictogram" }).click();
    await page.getByRole("tab", { name: "Own image" }).click();
    await page.getByTestId("own-image-input").setInputFiles(await landscapePhoto(browser));
    await page.getByRole("textbox", { name: "Label" }).fill("our kitchen");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.getByRole("button", { name: "Edit label of our kitchen" }).click();
    await page.getByRole("textbox", { name: "Label" }).fill("kitchen");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Lock editing" }).click();
    await page.getByRole("button", { name: "Lock editing" }).click();
    await page.goto("/sequence/s1/print");
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save PDF" }).click();
    await downloading;
    await page.goto("/settings");
    await page.goto("/about");
    await expect(page.getByRole("region", { name: "Privacy and data protection" })).toBeVisible();

    // Nothing is ever uploaded: no request has a body or a writing method.
    expect(requests.filter(r => r.method !== "GET" || r.body)).toEqual([]);
    // Only the app itself and ARASAAC's image server (the seeded
    // pictograms) are contacted; no analytics, fonts or other third parties.
    const hosts = new Set(requests.map(r => r.url.host));
    expect([...hosts].sort()).toEqual([app, "static.arasaac.org"].sort());
    // What the app's own server sees is file requests and page addresses:
    // never labels, sequence names or images.
    for (const r of requests.filter(r => r.url.host === app)) {
        expect(r.url.href).not.toMatch(/kitchen|Morning|wake/i);
        expect(r.url.search).toBe("");
    }
});

test("a search sends only the search word", async ({ page }) => {
    await stubCommons(page);
    await page.route("https://api.arasaac.org/**", route => route.fulfill({ json: [] }));
    await openSeededSequence(page);
    const requests = recordRequests(page);

    await page.getByRole("button", { name: "Add pictogram" }).click();
    await page.getByRole("textbox", { name: "Search pictograms" }).fill("bath");
    await page.keyboard.press("Enter");
    await expect(page.getByText(/No pictograms found/)).toBeVisible();
    await page.getByRole("tab", { name: "Photos" }).click();
    await page.getByRole("textbox", { name: "Search pictograms" }).fill("ball");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Select Red ball" })).toBeVisible();

    const searches = requests.filter(r => /api\.arasaac\.org|commons\.wikimedia\.org/.test(r.url.host));
    // Switching to Photos searches it for the word still in the box, then "ball".
    expect(searches.map(r => r.method)).toEqual(["GET", "GET", "GET"]);
    expect(searches[0].url.pathname).toBe("/v1/pictograms/en/search/bath");
    expect(searches[1].url.searchParams.get("gsrsearch")).toBe("bath filetype:bitmap|drawing");
    expect(searches[2].url.searchParams.get("gsrsearch")).toBe("ball filetype:bitmap|drawing");
    // The sequence's contents never go along.
    for (const r of searches) expect(r.url.href).not.toMatch(/Morning|wake|school/i);
});

test("a picture added by its web address is loaded only from there, without a referrer", async ({ page, baseURL }) => {
    await openSeededSequence(page);
    // A typical website: no CORS headers, so the PDF can't include the picture.
    await page.route("https://pictures.example.com/**", route =>
        route.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
        })
    );
    const requests = [];
    page.on("request", r => requests.push({ url: new URL(r.url()), method: r.method(), body: r.postData(), headers: r.headers() }));

    await page.getByRole("button", { name: "Add pictogram" }).click();
    await page.getByRole("tab", { name: "Link" }).click();
    await page.getByRole("textbox", { name: "Picture address" }).fill("https://pictures.example.com/cat.svg");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("img", { name: "cat" })).toBeVisible();
    await page.goto("/sequence/s1/print");
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save PDF" }).click();
    await downloading;

    const other = requests.filter(r => r.url.host === "pictures.example.com");
    expect(other.length).toBeGreaterThan(0);
    for (const r of other) {
        expect(r.url.pathname).toBe("/cat.svg");
        expect(r.url.search).toBe("");
        expect(r.method).toBe("GET");
        expect(r.body).toBeFalsy();
        // The website never learns which Picto page (or sequence) shows it.
        expect(r.headers.referer).toBeUndefined();
    }
    const hosts = new Set(requests.map(r => r.url.host));
    expect([...hosts].sort()).toEqual([new URL(baseURL).host, "pictures.example.com", "static.arasaac.org"].sort());
});


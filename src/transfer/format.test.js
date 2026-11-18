import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { saveImage } from "../images/imageStore";
import { ImportError, buildExport, isOtherWebsite, isWebImage, parseImport, sniffImageType, summarize, uniqueName } from "./format";
import { canShareAsLink, decodeSequence, encodeSequence, linkStatus, sequenceLink } from "./link";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ara = id => `https://static.arasaac.org/pictograms/${id}/${id}_500.png`;
const commons = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Dog.jpg/960px-Dog.jpg?utm_source=x";

const errorCode = fn => {
    try {
        fn();
    } catch (e) {
        return e instanceof ImportError ? e.code : `unexpected: ${e}`;
    }
    return "no error";
};

describe("web pictures", () => {
    it("are https addresses on any site, without passwords, not too long", () => {
        expect(isWebImage("https://pictures.example.com/a.png")).toBe(true);
        expect(isWebImage("https://static.arasaac.org/pictograms/1/1_500.png")).toBe(true);
        for (const bad of ["http://x.dk/a.png", "javascript:alert(1)", "data:image/png;base64,AA", "local:abc", "https://u:p@x.dk/a.png", "not a url", `https://x.dk/${"a".repeat(2000)}`]) {
            expect(isWebImage(bad), bad).toBe(false);
        }
    });

    it("from websites other than ARASAAC and Commons are told apart", () => {
        expect(isOtherWebsite("https://pictures.example.com/a.png")).toBe(true);
        expect(isOtherWebsite("https://static.arasaac.org/pictograms/1/1_500.png")).toBe(false);
        expect(isOtherWebsite("https://upload.wikimedia.org/x.jpg")).toBe(false);
        expect(isOtherWebsite("local:abc")).toBe(false);
    });
});

describe("file format", () => {
    it("round-trips sequences, credits and own images", async () => {
        const own = await saveImage(new Blob([JPEG], { type: "image/jpeg" }));
        const collections = [
            {
                id: "c1",
                name: "Morgen",
                pictograms: [
                    { id: "p1", img: ara(2326), text: "børste tænder" },
                    { id: "p2", img: commons, text: "hund", credit: { author: "Ann", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:Dog.jpg" } },
                    { id: "p3", img: own, text: "køkken" },
                ],
            },
        ];
        const file = await buildExport(collections, { kind: "backup", appVersion: "1.0.0" });
        expect(file).toMatchObject({ format: "picto", version: 1, kind: "backup", app: "1.0.0" });
        // Internal ids aren't exported; settings never are.
        expect(JSON.stringify(file)).not.toMatch(/"id":"(c1|p1)"/);
        expect(Object.keys(file.images)).toHaveLength(1);

        const parsed = parseImport(JSON.stringify(file));
        expect(summarize(parsed)).toEqual({ sequences: 1, pictograms: 3, images: 1, favorites: 0, otherWebsites: 0, skipped: 0 });
        expect(parsed.collections[0].pictograms.map(p => p.text)).toEqual(["børste tænder", "hund", "køkken"]);
        expect(parsed.collections[0].pictograms[1].credit.author).toBe("Ann");
        const blob = parsed.images.get(own);
        expect(blob.type).toBe("image/jpeg");
        expect(new Uint8Array(await blob.arrayBuffer())).toEqual(JPEG);
    });

    it("refuses files that aren't Picto files", () => {
        expect(errorCode(() => parseImport("not json"))).toBe("notPicto");
        expect(errorCode(() => parseImport(JSON.stringify({ format: "other", collections: [] })))).toBe("notPicto");
        expect(errorCode(() => parseImport(JSON.stringify({ format: "picto", version: 1 })))).toBe("notPicto");
        expect(errorCode(() => parseImport(JSON.stringify({ format: "picto", version: 99, collections: [] })))).toBe("newerVersion");
    });

    it("keeps https pictures from any website, drops other addresses and fake images, and counts them", () => {
        const file = {
            format: "picto",
            version: 1,
            collections: [
                {
                    name: "Mix",
                    pictograms: [
                        { img: ara(1), text: "ok" },
                        { img: "https://pictures.example.com/cat.png", text: "web picture" },
                        { img: "https://user:pw@pictures.example.com/cat.png", text: "with password" },
                        { img: "data:image/png;base64,AAAA", text: "data" },
                        { img: "http://static.arasaac.org/pictograms/1/1_500.png", text: "not https" },
                        { img: "javascript:alert(1)", text: "script" },
                        { img: "local:fake", text: "not an image" },
                        { img: "local:png", text: "real png" },
                        { img: "local:missing", text: "missing" },
                    ],
                },
            ],
            images: {
                fake: { type: "image/jpeg", data: btoa("<script>alert(1)</script>") },
                png: { type: "image/jpeg", data: btoa(String.fromCharCode(...PNG)) },
            },
        };
        const parsed = parseImport(JSON.stringify(file));
        expect(parsed.collections[0].pictograms.map(p => p.text)).toEqual(["ok", "web picture", "real png"]);
        expect(parsed.skipped).toBe(6);
        expect(summarize(parsed).otherWebsites).toBe(1);
        // The type comes from the bytes, not the claim.
        expect(parsed.images.get("local:png").type).toBe("image/png");
    });

    it("cleans up texts and credits", () => {
        const parsed = parseImport(
            JSON.stringify({
                format: "picto",
                version: 1,
                collections: [
                    {
                        name: "  " + "x".repeat(500),
                        pictograms: [{ img: ara(1), text: 42, credit: { author: "A", url: "https://evil.example.com/" } }],
                    },
                ],
            })
        );
        expect(parsed.collections[0].name).toHaveLength(200);
        expect(parsed.collections[0].pictograms[0]).toMatchObject({ text: "", credit: { author: "A", url: "" } });
    });

    it("detects image types from their bytes", () => {
        expect(sniffImageType(JPEG)).toBe("image/jpeg");
        expect(sniffImageType(PNG)).toBe("image/png");
        expect(sniffImageType(new TextEncoder().encode("GIF89a..."))).toBe("image/gif");
        expect(sniffImageType(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("image/webp");
        expect(sniffImageType(new TextEncoder().encode("<svg>"))).toBeNull();
    });

    it("gives imported sequences names that don't clash", () => {
        const taken = new Set(["Morgen", "Morgen (2)"]);
        expect(uniqueName("Morgen", taken)).toBe("Morgen (3)");
        expect(uniqueName("Aften", taken)).toBe("Aften");
    });
});

describe("favorites in files", () => {
    it("go into backups with their own images, never into shared sequences", async () => {
        const own = await saveImage(new Blob([JPEG], { type: "image/jpeg" }));
        const favorites = [
            { img: own, text: "kitchen" },
            { img: ara(7), text: "dog", thumb: "https://static.arasaac.org/pictograms/7/7_300.png" },
        ];
        const backup = await buildExport([{ name: "Empty", pictograms: [] }], { kind: "backup", favorites });
        expect(backup.favorites).toHaveLength(2);
        expect(Object.keys(backup.images)).toHaveLength(1);
        const parsed = parseImport(JSON.stringify(backup));
        expect(parsed.favorites).toEqual([
            { img: own, text: "kitchen" },
            { img: ara(7), text: "dog", thumb: "https://static.arasaac.org/pictograms/7/7_300.png" },
        ]);
        expect(summarize(parsed).favorites).toBe(2);

        const shared = await buildExport([{ name: "S", pictograms: [] }], { kind: "sequence", favorites });
        expect(shared).not.toHaveProperty("favorites");
        expect(shared.images).toEqual({});
    });

    it("are checked like pictograms when imported", () => {
        const parsed = parseImport(
            JSON.stringify({
                format: "picto",
                version: 1,
                kind: "backup",
                collections: [],
                favorites: [{ img: "javascript:alert(1)", text: "x" }, { img: "local:missing", text: "y" }, { img: ara(1), text: "ok", thumb: "http://x/t.png" }],
            })
        );
        expect(parsed.favorites).toEqual([{ img: ara(1), text: "ok" }]);
    });
});

describe("links", () => {
    it("rates how well a sequence fits in a link", () => {
        const seq = (n, text = i => `step ${i}`) => ({
            name: "S",
            pictograms: Array.from({ length: n }, (_, i) => ({ img: ara(10 + i), text: text(i) })),
        });
        expect(linkStatus(seq(100))).toBe("ok");
        expect(linkStatus(seq(101))).toBe("long");
        expect(linkStatus(seq(1000))).toBe("long");
        expect(linkStatus(seq(1001))).toBe("tooBig");
        expect(linkStatus({ name: "S", pictograms: [{ img: "local:x", text: "room" }] })).toBe("ownImages");
        // Under 1000 pictograms, but long random labels don't compress below 64 KB.
        let seed = 1;
        const rand = () => {
            seed ^= seed << 13;
            seed ^= seed >>> 17;
            seed ^= seed << 5;
            return (seed >>> 0) / 2 ** 32;
        };
        const noise = () => Array.from({ length: 200 }, () => String.fromCharCode(33 + Math.floor(rand() * 90))).join("");
        expect(linkStatus(seq(900, noise))).toBe("tooBig");
    });

    const sequence = {
        name: "Morgenrutine",
        pictograms: [
            ...Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, img: ara(2000 + i), text: `trin ${i + 1}` })),
            { id: "w", img: commons, text: "hund", credit: { author: "Ann", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:Dog.jpg" } },
        ],
    };

    it("round-trips a sequence through a short link", () => {
        const link = sequenceLink(sequence, "https://picto.example");
        expect(link).toMatch(/^https:\/\/picto\.example\/import#s=[\w-]+$/);
        expect(link.length).toBeLessThan(800); // fine for SMS and chat apps

        const decoded = decodeSequence(new URL(link).hash);
        expect(decoded.name).toBe("Morgenrutine");
        expect(decoded.skipped).toBe(0);
        expect(decoded.pictograms).toHaveLength(21);
        expect(decoded.pictograms[0]).toEqual({ img: ara(2000), text: "trin 1" });
        // Commons URLs lose only their tracking query.
        expect(decoded.pictograms[20]).toMatchObject({
            img: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Dog.jpg/960px-Dog.jpg",
            credit: { author: "Ann", license: "CC0" },
        });
    });

    it("can't carry own images", () => {
        expect(canShareAsLink(sequence)).toBe(true);
        expect(canShareAsLink({ pictograms: [{ img: "local:abc" }] })).toBe(false);
    });

    it("rejects broken or foreign links", () => {
        expect(decodeSequence("")).toBeNull();
        expect(decodeSequence("#s=not-valid-data")).toBeNull();
        expect(decodeSequence("#other=1")).toBeNull();
        // Links are validated like files: no http or script addresses.
        const forged = encodeSequence({
            name: "x",
            pictograms: [
                { img: "http://pictures.example.com/t.png", text: "t" },
                { img: "javascript:alert(1)", text: "s" },
            ],
        });
        expect(decodeSequence(`#${forged}`)).toMatchObject({ pictograms: [], skipped: 2 });
        // A picture from another website travels in a link as its address.
        const web = encodeSequence({ name: "y", pictograms: [{ img: "https://pictures.example.com/cat.png", text: "cat" }] });
        expect(decodeSequence(`#${web}`).pictograms).toEqual([{ img: "https://pictures.example.com/cat.png", text: "cat" }]);
    });
});

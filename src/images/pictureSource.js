import { isLocal } from "./imageStore";

export const ARASAAC_PICTOGRAM = /^https:\/\/static\.arasaac\.org\/pictograms\/(\d+)\//;
const COMMONS = /^https:\/\/(upload|thumb)\.wikimedia\.org\//;

/** Where a pictogram's picture comes from: "own", "arasaac", "commons" or "web". */
export function pictureSource(img) {
    if (isLocal(img)) return "own";
    if (ARASAAC_PICTOGRAM.test(img)) return "arasaac";
    if (COMMONS.test(img)) return "commons";
    return "web";
}

import { describe, expect, it } from "vitest";
import {
    detailsSummary,
    displayDate,
    headerValue,
    normalizeDate,
    normalizeHeader,
} from "./pgnheaders";

describe("pgn headers", () => {
    it("writes dates as PGN does", () => {
        expect(normalizeDate("2024-05-01")).toBe("2024.05.01");
        expect(normalizeDate("2024/5/1")).toBe("2024.05.01");
        expect(normalizeDate("2024.5")).toBe("2024.05.??");
        expect(normalizeDate("1994")).toBe("1994.??.??");
        expect(normalizeDate("last spring")).toBe("last spring");
    });

    it("writes the unknown value for a cleared Seven Tag Roster tag", () => {
        expect(normalizeHeader("Event", " ")).toBe("?");
        expect(normalizeHeader("Date", "")).toBe("????.??.??");
        expect(normalizeHeader("Result", "")).toBe("*");
        expect(normalizeHeader("Annotator", "")).toBeUndefined();
        expect(normalizeHeader("ECO", "b90")).toBe("B90");
    });

    it("reads unknown values as empty", () => {
        const h = new Map([
            ["Event", "?"],
            ["Date", "????.??.??"],
            ["Site", "Linares"],
        ]);
        expect(headerValue(h, "Event")).toBe("");
        expect(headerValue(h, "Date")).toBe("");
        expect(headerValue(h, "Round")).toBe("");
        expect(headerValue(h, "Site")).toBe("Linares");
    });

    it("sums the details up in a line", () => {
        expect(displayDate("1994.03.??")).toBe("1994.03");
        expect(
            detailsSummary(
                new Map([
                    ["Event", "Linares"],
                    ["Site", "ESP"],
                    ["Date", "1994.??.??"],
                    ["Round", "3"],
                ]),
            ),
        ).toBe("Linares, ESP · 1994 · Round 3");
        expect(detailsSummary(new Map([["Event", "?"]]))).toBe("");
    });
});

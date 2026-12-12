import { describe, expect, it } from "vitest";
import {
    addAnswers,
    Answer,
    areaSquares,
    bestKey,
    formatSeconds,
    isBetter,
    isLight,
    judge,
    lengthOf,
    pickSquare,
    sessionScore,
    squareWeights,
    summarize,
    toggleIn,
    typeSquare,
} from "./vision";

const answer = (square: string, correct: boolean, ms = 1000): Answer => ({
    square,
    given: correct ? square : "a1",
    correct,
    ms,
});

describe("areas", () => {
    it("has the expected squares", () => {
        expect(areaSquares("all")).toHaveLength(64);
        expect(areaSquares("centre")).toHaveLength(16);
        expect(areaSquares("centre")).toContain("c3");
        expect(areaSquares("centre")).toContain("f6");
        expect(areaSquares("centre")).not.toContain("b4");
        expect(areaSquares("queenside").every((s) => s[0] <= "d")).toBe(true);
        expect(areaSquares("kingside")).toHaveLength(32);
        expect(areaSquares("white-half")).toContain("h4");
        expect(areaSquares("black-half")).not.toContain("h4");
        expect(areaSquares("rim")).toHaveLength(28);
    });

    it("has both long diagonals", () => {
        const d = areaSquares("diagonals");
        expect(d).toHaveLength(16);
        for (const sq of ["a1", "d4", "h8", "h1", "e4", "a8"])
            expect(d).toContain(sq);
        expect(d).not.toContain("e6");
    });

    it("crosses the custom files and ranks", () => {
        expect(areaSquares("custom", { files: "de", ranks: "7" })).toEqual([
            "d7",
            "e7",
        ]);
        expect(areaSquares("custom", { files: "", ranks: "7" })).toEqual([]);
        expect(toggleIn("ce", "abcdefgh", "a")).toBe("ace");
        expect(toggleIn("ace", "abcdefgh", "c")).toBe("ae");
    });

    it("knows the square colours", () => {
        expect(isLight("a1")).toBe(false);
        expect(isLight("h1")).toBe(true);
        expect(isLight("d1")).toBe(true);
        expect(isLight("e4")).toBe(true);
        expect(isLight("d4")).toBe(false);
    });
});

describe("pickSquare", () => {
    it("never repeats the square just asked", () => {
        for (let i = 0; i < 20; i++)
            expect(pickSquare(["a1", "b2"], "a1")).toBe("b2");
        expect(pickSquare(["a1"], "a1")).toBe("a1");
        expect(pickSquare([], "a1")).toBeUndefined();
    });

    it("follows the weights", () => {
        const weights = new Map([
            ["a1", 1],
            ["b2", 3],
        ]);
        expect(pickSquare(["a1", "b2"], undefined, weights, () => 0.2)).toBe(
            "a1",
        );
        expect(pickSquare(["a1", "b2"], undefined, weights, () => 0.3)).toBe(
            "b2",
        );
        expect(pickSquare(["a1", "b2"], undefined, weights, () => 0.99)).toBe(
            "b2",
        );
    });
});

describe("squareWeights", () => {
    it("weighs misses, slowness and unseen squares", () => {
        const w = squareWeights(["a1", "b2", "c3", "d4"], {
            a1: { seen: 4, missed: 0, ms: 4000 }, // 1 s each
            b2: { seen: 4, missed: 2, ms: 2000 }, // misses
            c3: { seen: 2, missed: 0, ms: 6000 }, // 3 s each: slow
        });
        expect(w.get("d4")).toBe(2);
        expect(w.get("b2")!).toBeGreaterThan(w.get("a1")!);
        expect(w.get("c3")!).toBeGreaterThan(w.get("a1")!);
        expect(w.get("c3")!).toBeLessThanOrEqual(3);
        expect(w.get("a1")!).toBeGreaterThanOrEqual(1);
    });
});

describe("answers", () => {
    it("takes a file, then a rank", () => {
        expect(typeSquare("", "E")).toBe("e");
        expect(typeSquare("e", "4")).toBe("e4");
        expect(typeSquare("", "4")).toBeUndefined();
        expect(typeSquare("e", "f")).toBeUndefined();
        expect(typeSquare("e", "9")).toBeUndefined();
        expect(typeSquare("", "Enter")).toBeUndefined();
    });

    it("judges each exercise", () => {
        expect(judge("find", "e4", "e4")).toBe(true);
        expect(judge("name", "e4", "e5")).toBe(false);
        expect(judge("colour", "e4", "light")).toBe(true);
        expect(judge("colour", "a1", "light")).toBe(false);
    });

    it("adds a session's answers to the stats", () => {
        const stats = addAnswers({ e4: { seen: 1, missed: 0, ms: 900 } }, [
            answer("e4", true, 1100),
            answer("e4", false, 5000),
            answer("a8", true, 700),
        ]);
        expect(stats.e4).toEqual({ seen: 3, missed: 1, ms: 2000 });
        expect(stats.a8).toEqual({ seen: 1, missed: 0, ms: 700 });
    });

    it("summarizes a session", () => {
        const s = summarize([
            answer("e4", true, 1000),
            answer("b7", false),
            answer("c2", true, 1000),
            answer("g6", true, 4000),
            answer("b7", false),
        ]);
        expect(s).toMatchObject({
            asked: 5,
            correct: 3,
            missed: 2,
            accuracy: 60,
            avgMs: 2000,
            missedSquares: ["b7"],
            slowSquares: ["g6"],
        });
        expect(summarize([])).toMatchObject({ accuracy: 0, avgMs: undefined });
    });
});

describe("scores", () => {
    const s = summarize([answer("e4", true), answer("d5", false)]);

    it("counts right answers in timed sessions, time in counted ones", () => {
        expect(sessionScore(lengthOf("1m"), s, 60000)).toBe(1);
        expect(sessionScore(lengthOf("20"), s, 31240)).toBeCloseTo(33.2);
        expect(sessionScore(lengthOf("endless"), s, 1000)).toBeUndefined();
    });

    it("compares with the best", () => {
        expect(isBetter(lengthOf("1m"), 20, 18)).toBe(true);
        expect(isBetter(lengthOf("1m"), 18, 20)).toBe(false);
        expect(isBetter(lengthOf("50"), 40, 45)).toBe(true);
        expect(isBetter(lengthOf("50"), 40)).toBe(true);
    });

    it("keys the best by exercise, squares, length and side", () => {
        expect(bestKey("find", "centre", undefined, "1m", "white")).toBe(
            "find|centre|1m|white",
        );
        expect(
            bestKey(
                "name",
                "custom",
                { files: "de", ranks: "7" },
                "20",
                "black",
            ),
        ).toBe("name|custom:de/7|20|black");
    });

    it("formats times", () => {
        expect(formatSeconds(42)).toBe("42.0 s");
        expect(formatSeconds(65.3)).toBe("1:05.3");
    });
});

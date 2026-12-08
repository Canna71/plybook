import { describe, expect, it } from "vitest";
import { allTraps, TRAP_SPECS } from "./trapdata";
import {
    decisionPlies,
    judge,
    pickTrap,
    prepareTrap,
    progressKey,
    reviewTrap,
    trapPgn,
    trapsAt,
    trapState,
    userSide,
} from "./traps";

describe("trap data", () => {
    it("plays every line, with one bait by the victim and notes on real moves", () => {
        // prepareTrap throws on any of these
        expect(allTraps()).toHaveLength(TRAP_SPECS.length);
    });

    it("has unique ids", () => {
        const ids = TRAP_SPECS.map((t) => t.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it("never lists the bait as safe", () => {
        for (const t of allTraps())
            expect(t.safeUci, t.id).not.toContain(t.steps[t.bait].uci);
    });

    it("leaves the setter something to do after the bait", () => {
        for (const t of allTraps())
            expect(decisionPlies(t, "spring").length, t.id).toBeGreaterThan(0);
    });
});

describe("traps", () => {
    const legal = () => allTraps().find((t) => t.id === "legals-mate")!;

    it("rejects a line without a bait", () => {
        expect(() =>
            prepareTrap({ ...TRAP_SPECS[0], line: "f3 e5 g4 Qh4#" }),
        ).toThrow();
    });

    it("labels moves and attaches notes", () => {
        const t = legal();
        expect(t.steps[t.bait].label).toBe("5...Bxd1");
        expect(t.steps[t.bait].note).toMatch(/Wins the queen/);
        expect(t.steps[10].label).toBe("6.Bxf7");
        expect(t.steps[10].san).toBe("Bxf7+");
    });

    it("plays each side in its mode", () => {
        expect(userSide(legal(), "spring")).toBe("white");
        expect(userSide(legal(), "avoid")).toBe("black");
        expect(decisionPlies(legal(), "avoid")).toEqual([9]);
        expect(decisionPlies(legal(), "spring")).toEqual([10, 12]);
    });

    it("judges a move at the bait", () => {
        const t = legal();
        expect(judge(t, "avoid", 9, "g4d1")).toEqual({ kind: "bait" });
        expect(judge(t, "avoid", 9, "d6e5")).toEqual({ kind: "safe" });
        expect(judge(t, "avoid", 9, "a7a6")).toEqual({ kind: "unknown" });
    });

    it("accepts another mate when springing", () => {
        const t = allTraps().find((x) => x.id === "scholars-mate")!;
        expect(judge(t, "spring", 6, "h5f7")).toEqual({ kind: "line" });
        expect(judge(t, "spring", 6, "c4f7")).toEqual({ kind: "unknown" });
    });

    it("finds traps at their bait position", () => {
        const t = legal();
        expect(trapsAt(allTraps(), t.steps[t.bait].fenBefore)).toEqual([t]);
        expect(trapsAt(allTraps(), t.steps[0].fenBefore)).toEqual([]);
    });
});

describe("trap progress", () => {
    const now = new Date("2026-12-08T10:00:00Z");

    it("moves up a box when right and back to 1 when wrong", () => {
        const a = reviewTrap(undefined, true, now);
        expect(a.box).toBe(1);
        const b = reviewTrap(a, true, now);
        expect(b.box).toBe(2);
        expect(reviewTrap(b, false, now).box).toBe(1);
        expect(trapState(b, now)).toBe("later");
        expect(trapState(undefined, now)).toBe("new");
    });

    it("picks due traps first, then new ones by level", () => {
        const traps = allTraps();
        const fresh = pickTrap(traps, "avoid", {}, now)!;
        expect(fresh.level).toBe(1);
        const due = traps[traps.length - 1];
        const progress = {
            [progressKey(due.id, "avoid")]: {
                box: 1,
                due: "2026-12-01T00:00:00Z",
            },
        };
        expect(pickTrap(traps, "avoid", progress, now)).toBe(due);
        // the other mode has its own progress
        expect(pickTrap(traps, "spring", progress, now)!.level).toBe(1);
        expect(pickTrap(traps, "avoid", progress, now, due.id)).not.toBe(due);
    });
});

describe("trap PGN", () => {
    it("writes the line with its notes and the bait marked", () => {
        const t = allTraps().find((x) => x.id === "scholars-mate")!;
        const pgn = trapPgn(t);
        expect(pgn).toContain('[Event "Scholar\'s Mate"]');
        expect(pgn).toContain("3... Nf6??");
        expect(pgn).toContain("3. Qh5 {");
        expect(pgn).toContain("Nf6??");
        expect(pgn).toContain("4. Qxf7#");
        expect(pgn.trim().endsWith("*")).toBe(true);
    });
});

// Opening traps (P2.10): a line where one side's natural-looking move loses at once, with why.
// Each trap is trained from both sides: "avoid it" stops at the bait (find a move that does
// not fall in), "spring it" plays the bait for you to punish. The data is hand-written
// (trapdata.ts) and checked by Stockfish in traps.eval.ts: the bait loses, the safe moves hold,
// the punishing moves win. Pure: no engine, no settings.

import { Chess, Color, opposite } from "chessops";
import { makeFen } from "chessops/fen";
import { makeSan, parseSan } from "chessops/san";
import { parseUci } from "chessops";
import { sanLineToUci } from "./chessutil";
import { BOX_DAYS } from "./repertoire";

export type TrapSpec = {
    id: string;
    name: string;
    /** The side that sets the trap and wins */
    setter: Color;
    /**
     * The whole line from the start in SAN, move numbers optional; the victim's losing move
     * is marked "??" (exactly one)
     */
    line: string;
    /** The victim's good moves at the bait instead (SAN), within reach of the engine's best */
    safe: string[];
    /** The principle it teaches, a few words: "Don't grab material behind in development" */
    lesson: string;
    /** The whole story in a few sentences */
    idea: string;
    /** Why a move is played, keyed by its label ("4.Qh5", "5...Nf6??" without the marks) */
    notes: Record<string, string>;
    /** 1 beginner, 2 club, 3 stronger club */
    level: 1 | 2 | 3;
};

export type TrapStep = {
    /** "5...Nf6" */
    label: string;
    san: string;
    uci: string;
    fenBefore: string;
    fenAfter: string;
    mover: Color;
    note?: string;
};

export type Trap = TrapSpec & {
    steps: TrapStep[];
    /** Index of the bait in steps */
    bait: number;
    /** UCI of the safe moves at the bait */
    safeUci: string[];
};

export type TrapMode = "avoid" | "spring";

export const moveLabel = (ply: number, san: string) =>
    `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? "." : "..."}${san}`;

/** The SAN without check, mate and annotation marks */
const bare = (san: string) => san.replace(/[+#?!]+$/, "");

/** A trap spec played out; throws on an illegal move or a missing bait, for the tests */
export function prepareTrap(spec: TrapSpec): Trap {
    const notes = Object.fromEntries(
        Object.entries(spec.notes).map(([k, v]) => [bare(k), v]),
    );
    const tokens = spec.line
        .split(/\s+/)
        .map((t) => t.replace(/^\d+\.+/, ""))
        .filter(Boolean);
    const baits = tokens.flatMap((t, i) => (t.endsWith("??") ? [i] : []));
    if (baits.length !== 1)
        throw new Error(`${spec.id}: ${baits.length} moves marked ??`);
    const pos = Chess.default();
    const steps: TrapStep[] = [];
    tokens.forEach((token, ply) => {
        const fenBefore = makeFen(pos.toSetup());
        const uci = sanLineToUci(pos, bare(token))?.[0];
        const move = uci && parseUci(uci);
        if (!move)
            throw new Error(`${spec.id}: illegal ${token} at ply ${ply}`);
        const san = makeSan(pos, move);
        const label = moveLabel(ply, bare(san));
        const mover = pos.turn;
        pos.play(move);
        steps.push({
            label,
            san,
            uci,
            fenBefore,
            fenAfter: makeFen(pos.toSetup()),
            mover,
            note: notes[label],
        });
    });
    const bait = baits[0];
    if (steps[bait].mover !== opposite(spec.setter))
        throw new Error(`${spec.id}: the bait is the setter's move`);
    const before = Chess.default();
    for (const s of steps.slice(0, bait)) before.play(parseUci(s.uci)!);
    const safeUci = spec.safe.map((san) => {
        const move = parseSan(before, san);
        if (!move) throw new Error(`${spec.id}: safe move ${san} is illegal`);
        return sanLineToUci(before, san)![0];
    });
    for (const key of Object.keys(notes))
        if (!steps.some((s) => s.label === key))
            throw new Error(`${spec.id}: note for ${key}, not in the line`);
    return { ...spec, steps, bait, safeUci };
}

/** The side the user plays in a mode */
export const userSide = (trap: Trap, mode: TrapMode): Color =>
    mode === "spring" ? trap.setter : opposite(trap.setter);

/**
 * Where the user acts: in "avoid", the bait (one decision); in "spring", every setter move
 * after the bait (the punishment).
 */
export function decisionPlies(trap: Trap, mode: TrapMode): number[] {
    if (mode === "avoid") return [trap.bait];
    return trap.steps.flatMap((s, i) =>
        i > trap.bait && s.mover === trap.setter ? [i] : [],
    );
}

/** What the user's move at a decision means */
export type Verdict =
    | { kind: "line" } // the line's move
    | { kind: "safe" } // avoid: a safe move other than the line's
    | { kind: "bait" } // avoid: fell in
    | { kind: "mate" } // spring: another mate
    | { kind: "unknown" }; // not one the trap knows: shown the line's move

export function judge(
    trap: Trap,
    mode: TrapMode,
    ply: number,
    uci: string,
): Verdict {
    const step = trap.steps[ply];
    if (mode === "avoid") {
        if (uci === step.uci) return { kind: "bait" };
        if (trap.safeUci.includes(uci)) return { kind: "safe" };
        return { kind: "unknown" };
    }
    if (uci === step.uci) return { kind: "line" };
    const pos = Chess.default();
    for (const s of trap.steps.slice(0, ply)) pos.play(parseUci(s.uci)!);
    const move = parseUci(uci);
    if (move && pos.isLegal(move)) {
        pos.play(move);
        if (pos.isCheckmate()) return { kind: "mate" };
    }
    return { kind: "unknown" };
}

/** Spaced repetition per trap and mode, the repertoire's Leitner boxes */
export type TrapProgress = { box: number; due: string };

export const progressKey = (id: string, mode: TrapMode) => `${id}:${mode}`;

export function reviewTrap(
    prev: TrapProgress | undefined,
    correct: boolean,
    now: Date,
): TrapProgress {
    const box = correct
        ? Math.min((prev?.box ?? 0) + 1, BOX_DAYS.length - 1)
        : 1;
    const due = new Date(now.getTime() + BOX_DAYS[box] * 86_400_000);
    return { box, due: due.toISOString() };
}

export type TrapState = "new" | "due" | "later";

export function trapState(p: TrapProgress | undefined, now: Date): TrapState {
    if (!p) return "new";
    return new Date(p.due) <= now ? "due" : "later";
}

/** The next trap to train: due ones first (oldest due), then new ones by level, in order */
export function pickTrap(
    traps: Trap[],
    mode: TrapMode,
    progress: Record<string, TrapProgress>,
    now: Date,
    skip?: string,
): Trap | undefined {
    const candidates = traps.filter((t) => t.id !== skip);
    const due = candidates
        .filter(
            (t) => trapState(progress[progressKey(t.id, mode)], now) === "due",
        )
        .sort(
            (a, b) =>
                Date.parse(progress[progressKey(a.id, mode)].due) -
                Date.parse(progress[progressKey(b.id, mode)].due),
        );
    if (due.length) return due[0];
    return candidates
        .filter((t) => !progress[progressKey(t.id, mode)])
        .sort((a, b) => a.level - b.level)[0];
}

/** Traps whose bait position is this one, for the analysis ("a known trap here") */
export const trapKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

export function trapsAt(traps: Trap[], fen: string): Trap[] {
    const key = trapKey(fen);
    return traps.filter((t) => trapKey(t.steps[t.bait].fenBefore) === key);
}

/** The trap's line as a PGN, its notes as comments, for the analysis board */
export function trapPgn(trap: Trap): string {
    const comment = (text: string) => ` {${text.replace(/[{}]/g, "")}}`;
    const moves = trap.steps
        .map((s, i) => {
            // a Black move after a comment is numbered again ("3... Nf6")
            const number =
                i % 2 === 0
                    ? `${i / 2 + 1}. `
                    : trap.steps[i - 1].note
                      ? `${(i + 1) / 2}... `
                      : "";
            const mark = i === trap.bait ? "??" : "";
            return `${number}${s.san}${mark}${s.note ? comment(s.note) : ""}`;
        })
        .join(" ");
    return [
        `[Event "${trap.name.replace(/"/g, "'")}"]`,
        `[Annotator "Plybook opening traps"]`,
        "",
        `${comment(trap.idea).trim()} ${moves} *`,
        "",
    ].join("\n");
}

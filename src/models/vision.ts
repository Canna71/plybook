// Board vision (O.8): learning the squares by name. Three exercises (find a named square, name
// a highlighted one, say a square's colour blindfold) over the whole board or a part of it, in
// timed, counted or endless sessions. Squares missed or answered slowly come up more often when
// asked. No DOM and no settings here, for tests.

export type VisionMode = "find" | "name" | "colour";

export const MODES: { id: VisionMode; label: string; hint: string }[] = [
    {
        id: "find",
        label: "Find the square",
        hint: "A square is named: click it on the board.",
    },
    {
        id: "name",
        label: "Name the square",
        hint: "A square is highlighted: type its name (file, then rank).",
    },
    {
        id: "colour",
        label: "Square colour",
        hint: "Blindfold: say whether the named square is light or dark (L or D).",
    },
];

export const FILES = "abcdefgh";
export const RANKS = "12345678";

/** Every square, a1 to h8 rank by rank */
export const ALL_SQUARES: string[] = [...RANKS].flatMap((r) =>
    [...FILES].map((f) => f + r),
);

export type AreaId =
    | "all"
    | "centre"
    | "queenside"
    | "kingside"
    | "white-half"
    | "black-half"
    | "diagonals"
    | "rim"
    | "custom";

/** The files and ranks of the custom area, as strings of their letters and digits */
export type CustomArea = { files: string; ranks: string };

const fileOf = (sq: string) => FILES.indexOf(sq[0]);
const rankOf = (sq: string) => RANKS.indexOf(sq[1]);

export const AREAS: {
    id: AreaId;
    label: string;
    test: (sq: string) => boolean;
}[] = [
    { id: "all", label: "Whole board", test: () => true },
    {
        id: "centre",
        label: "Centre (c3–f6)",
        test: (sq) =>
            fileOf(sq) >= 2 &&
            fileOf(sq) <= 5 &&
            rankOf(sq) >= 2 &&
            rankOf(sq) <= 5,
    },
    {
        id: "queenside",
        label: "Queenside (a–d files)",
        test: (sq) => fileOf(sq) <= 3,
    },
    {
        id: "kingside",
        label: "Kingside (e–h files)",
        test: (sq) => fileOf(sq) >= 4,
    },
    {
        id: "white-half",
        label: "White's half (ranks 1–4)",
        test: (sq) => rankOf(sq) <= 3,
    },
    {
        id: "black-half",
        label: "Black's half (ranks 5–8)",
        test: (sq) => rankOf(sq) >= 4,
    },
    {
        id: "diagonals",
        label: "Long diagonals (a1–h8, h1–a8)",
        test: (sq) =>
            fileOf(sq) === rankOf(sq) || fileOf(sq) + rankOf(sq) === 7,
    },
    {
        id: "rim",
        label: "Edges (files a, h, ranks 1, 8)",
        test: (sq) => fileOf(sq) % 7 === 0 || rankOf(sq) % 7 === 0,
    },
    { id: "custom", label: "Files and ranks I choose", test: () => true },
];

/** The squares of an area; the custom one is every chosen file crossed with every chosen rank. */
export function areaSquares(area: AreaId, custom?: CustomArea): string[] {
    if (area === "custom") {
        const files = custom?.files ?? "";
        const ranks = custom?.ranks ?? "";
        return ALL_SQUARES.filter(
            (sq) => files.includes(sq[0]) && ranks.includes(sq[1]),
        );
    }
    const test = AREAS.find((a) => a.id === area)?.test ?? (() => true);
    return ALL_SQUARES.filter(test);
}

/** Adds or removes a file or rank of the custom area, kept in board order. */
export function toggleIn(chosen: string, all: string, c: string): string {
    const next = chosen.includes(c) ? chosen.replace(c, "") : chosen + c;
    return [...all].filter((x) => next.includes(x)).join("");
}

export const isLight = (sq: string) => (fileOf(sq) + rankOf(sq)) % 2 === 1;

// #region session lengths

export type SessionLength =
    | { kind: "time"; seconds: number }
    | { kind: "count"; squares: number }
    | { kind: "endless" };

export const LENGTHS: { id: string; label: string; length: SessionLength }[] = [
    { id: "30s", label: "30 seconds", length: { kind: "time", seconds: 30 } },
    { id: "1m", label: "1 minute", length: { kind: "time", seconds: 60 } },
    { id: "2m", label: "2 minutes", length: { kind: "time", seconds: 120 } },
    { id: "5m", label: "5 minutes", length: { kind: "time", seconds: 300 } },
    { id: "20", label: "20 squares", length: { kind: "count", squares: 20 } },
    { id: "50", label: "50 squares", length: { kind: "count", squares: 50 } },
    {
        id: "100",
        label: "100 squares",
        length: { kind: "count", squares: 100 },
    },
    { id: "endless", label: "No limit", length: { kind: "endless" } },
];

export const lengthOf = (id: string): SessionLength =>
    LENGTHS.find((l) => l.id === id)?.length ?? LENGTHS[1].length;

/** Seconds added to a counted session's time for each miss */
export const MISS_PENALTY = 2;

// #endregion

// #region picking squares

/** What is known about one square in one exercise */
export type SquareStat = {
    /** Times asked */
    seen: number;
    missed: number;
    /** Sum of the times of the right answers, in milliseconds */
    ms: number;
};

export type SquareStats = Record<string, SquareStat>;

/** A square never asked yet: it comes up a little more, so the area gets covered */
const UNSEEN_WEIGHT = 2;

/**
 * How often each square comes up when weak squares are practised more: 1, plus up to 4 for
 * misses (their share, smoothed so one miss in one try is not the worst), plus up to 2 for
 * slowness (its average time over the area's average).
 */
export function squareWeights(
    squares: string[],
    stats: SquareStats,
): Map<string, number> {
    const avg = (s?: SquareStat) =>
        s && s.seen > s.missed ? s.ms / (s.seen - s.missed) : undefined;
    const avgs = squares
        .map((sq) => avg(stats[sq]))
        .filter((a) => a !== undefined);
    const overall = avgs.length
        ? avgs.reduce((a, b) => a + b, 0) / avgs.length
        : undefined;
    return new Map(
        squares.map((sq) => {
            const s = stats[sq];
            if (!s?.seen) return [sq, UNSEEN_WEIGHT];
            const misses = (4 * s.missed) / (s.seen + 1);
            const a = avg(s);
            const slow =
                a !== undefined && overall
                    ? Math.min(2, Math.max(0, a / overall - 1))
                    : 0;
            return [sq, 1 + misses + slow];
        }),
    );
}

/**
 * The next square: never the one just asked (when the area has more), at random or by weight.
 * `random` returns a number in [0, 1), as Math.random.
 */
export function pickSquare(
    squares: string[],
    previous?: string,
    weights?: Map<string, number>,
    random: () => number = Math.random,
): string | undefined {
    const pool =
        squares.length > 1 ? squares.filter((s) => s !== previous) : squares;
    if (!pool.length) return undefined;
    const w = pool.map((s) => weights?.get(s) ?? 1);
    let r = random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) {
        r -= w[i];
        if (r < 0) return pool[i];
    }
    return pool[pool.length - 1];
}

// #endregion

// #region answers

/**
 * A typed square name so far: a file letter, then a rank digit. Returns what is typed after the
 * key, or undefined if the key does not fit (a digit first, a second letter).
 */
export function typeSquare(typed: string, key: string): string | undefined {
    const k = key.toLowerCase();
    if (typed.length === 0 && FILES.includes(k) && k.length === 1) return k;
    if (typed.length === 1 && RANKS.includes(k) && k.length === 1)
        return typed + k;
    return undefined;
}

export type Answer = {
    square: string;
    /** What was given: a square, or "light" / "dark" */
    given: string;
    correct: boolean;
    ms: number;
};

export function judge(
    mode: VisionMode,
    square: string,
    given: string,
): boolean {
    if (mode === "colour")
        return given === (isLight(square) ? "light" : "dark");
    return given === square;
}

/** The stats with a session's answers added */
export function addAnswers(stats: SquareStats, answers: Answer[]): SquareStats {
    const next: SquareStats = { ...stats };
    for (const a of answers) {
        const s = next[a.square] ?? { seen: 0, missed: 0, ms: 0 };
        next[a.square] = {
            seen: s.seen + 1,
            missed: s.missed + (a.correct ? 0 : 1),
            ms: s.ms + (a.correct ? a.ms : 0),
        };
    }
    return next;
}

export type SessionSummary = {
    asked: number;
    correct: number;
    missed: number;
    /** Right answers in percent, 0 with none */
    accuracy: number;
    /** Average time of a right answer, in milliseconds */
    avgMs?: number;
    /** The squares missed, each once, in the order missed */
    missedSquares: string[];
    /** Squares answered right but slower than one and a half times the average */
    slowSquares: string[];
};

export function summarize(answers: Answer[]): SessionSummary {
    const right = answers.filter((a) => a.correct);
    const avgMs = right.length
        ? right.reduce((t, a) => t + a.ms, 0) / right.length
        : undefined;
    const missedSquares = [
        ...new Set(answers.filter((a) => !a.correct).map((a) => a.square)),
    ];
    const slowSquares = avgMs
        ? [
              ...new Set(
                  right
                      .filter((a) => a.ms > 1.5 * avgMs)
                      .map((a) => a.square)
                      .filter((sq) => !missedSquares.includes(sq)),
              ),
          ]
        : [];
    return {
        asked: answers.length,
        correct: right.length,
        missed: answers.length - right.length,
        accuracy: answers.length
            ? Math.round((100 * right.length) / answers.length)
            : 0,
        avgMs,
        missedSquares,
        slowSquares,
    };
}

// #endregion

// #region scores

/**
 * A session's score, for comparing with the best: right answers in a timed session (higher is
 * better), seconds with the misses' penalty in a counted one (lower is better), none in an
 * endless one.
 */
export function sessionScore(
    length: SessionLength,
    summary: SessionSummary,
    elapsedMs: number,
): number | undefined {
    if (length.kind === "time") return summary.correct;
    if (length.kind === "count")
        return Math.round(elapsedMs / 100) / 10 + MISS_PENALTY * summary.missed;
    return undefined;
}

export const isBetter = (length: SessionLength, score: number, best?: number) =>
    best === undefined ||
    (length.kind === "time" ? score > best : score < best);

/** The key a best score is kept under: same exercise, squares, length and side of the board */
export function bestKey(
    mode: VisionMode,
    area: AreaId,
    custom: CustomArea | undefined,
    lengthId: string,
    orientation: string,
): string {
    const where =
        area === "custom"
            ? `custom:${custom?.files ?? ""}/${custom?.ranks ?? ""}`
            : area;
    return [mode, where, lengthId, orientation].join("|");
}

/** "1:05.3" or "42.0 s" */
export function formatSeconds(seconds: number): string {
    if (seconds < 60) return `${seconds.toFixed(1)} s`;
    const m = Math.floor(seconds / 60);
    const s = seconds - 60 * m;
    return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

// #endregion

// Board vision (O.8): learn the squares' names. Find a named square, name a highlighted one, or
// say a square's colour with the board covered, over the whole board or a part of it, for a
// set time, a set number of squares, or as long as you like. The rules are in models/vision.ts.

import {
    Component,
    createMemo,
    createSignal,
    For,
    onCleanup,
    onMount,
    Show,
} from "solid-js";
import { Color } from "chessops";
import { Config } from "chessground/config";
import { Key } from "chessground/types";
import { IconCheck, IconX } from "@tabler/icons-solidjs";
import { Chessboard } from "../components/common/chessboard";
import Button from "../components/common/Button";
import { getSettingValue, setSettingValue } from "../models/settings";
import {
    addAnswers,
    Answer,
    AreaId,
    AREAS,
    areaSquares,
    bestKey,
    FILES,
    formatSeconds,
    isBetter,
    isLight,
    judge,
    LENGTHS,
    lengthOf,
    MISS_PENALTY,
    MODES,
    pickSquare,
    RANKS,
    sessionScore,
    SessionSummary,
    squareWeights,
    summarize,
    toggleIn,
    typeSquare,
    VisionMode,
} from "../models/vision";
import "./Vision.scss";

type Phase = "setup" | "running" | "done";

type Result = {
    summary: SessionSummary;
    elapsedMs: number;
    score?: number;
    best?: number;
    newBest: boolean;
};

const EMPTY = "8/8/8/8/8/8/8/8 w - - 0 1";
const FLASH_MS = 450;

const Vision: Component = () => {
    // #region setup, kept in the settings
    const mode = () => getSettingValue("vision.mode", "find") as VisionMode;
    const area = () => getSettingValue("vision.area", "all") as AreaId;
    const custom = () =>
        getSettingValue("vision.custom", { files: "abcdefgh", ranks: "7" });
    const lengthId = () => getSettingValue("vision.length", "1m");
    const length = () => lengthOf(lengthId());
    const side = () => getSettingValue("vision.orientation", "white");
    const showCoordinates = () => getSettingValue("vision.coordinates", false);
    const weak = () => getSettingValue("vision.weak", false);
    const squares = createMemo(() => areaSquares(area(), custom()));
    // #endregion

    const [phase, setPhase] = createSignal<Phase>("setup");
    const [orientation, setOrientation] = createSignal<Color>("white");
    const [target, setTarget] = createSignal<string>();
    const [upcoming, setUpcoming] = createSignal<string>();
    const [answers, setAnswers] = createSignal<Answer[]>([]);
    const [typed, setTyped] = createSignal("");
    const [last, setLast] = createSignal<Answer>();
    const [flash, setFlash] = createSignal<Map<Key, string>>(new Map());
    const [now, setNow] = createSignal(0);
    const [result, setResult] = createSignal<Result>();

    let startedAt = 0;
    let askedAt = 0;
    let weights: Map<string, number> | undefined;
    let pool: string[] = [];
    let timer: ReturnType<typeof setInterval> | undefined;
    let flashTimer: ReturnType<typeof setTimeout> | undefined;

    const elapsed = () => Math.max(0, now() - startedAt);
    const correct = () => answers().filter((a) => a.correct).length;
    const missed = () => answers().length - correct();

    // a session from either side at random is compared with others like it
    const key = () => bestKey(mode(), area(), custom(), lengthId(), side());
    const bestNow = () => getSettingValue("vision.best", {})[key()];

    const start = () => {
        pool = squares();
        if (!pool.length) return;
        const o: Color =
            side() === "random"
                ? Math.random() < 0.5
                    ? "white"
                    : "black"
                : (side() as Color);
        setOrientation(o);
        weights = weak()
            ? squareWeights(
                  pool,
                  getSettingValue("vision.stats", {})[mode()] ?? {},
              )
            : undefined;
        const first = pickSquare(pool, undefined, weights);
        setTarget(first);
        setUpcoming(pickSquare(pool, first, weights));
        setAnswers([]);
        setTyped("");
        setLast(undefined);
        setFlash(new Map());
        setResult(undefined);
        startedAt = askedAt = performance.now();
        setNow(startedAt);
        setPhase("running");
        clearInterval(timer);
        timer = setInterval(() => {
            setNow(performance.now());
            const l = length();
            if (l.kind === "time" && elapsed() >= l.seconds * 1000) finish();
        }, 100);
    };

    /** Ends the session. A timed or counted one stopped early keeps its stats but no score. */
    const finish = (early = false) => {
        if (phase() !== "running") return;
        clearInterval(timer);
        const end = performance.now();
        setNow(end);
        const all = answers();
        const summary = summarize(all);
        const l = length();
        const elapsedMs =
            l.kind === "time"
                ? Math.min(end - startedAt, l.seconds * 1000)
                : end - startedAt;
        const score =
            early && l.kind !== "endless"
                ? undefined
                : sessionScore(l, summary, elapsedMs);
        const bests = getSettingValue("vision.best", {});
        const best = bests[key()];
        const newBest =
            score !== undefined && all.length > 0 && isBetter(l, score, best);
        if (newBest)
            void setSettingValue("vision.best", { ...bests, [key()]: score! });
        if (all.length) {
            const stats = getSettingValue("vision.stats", {});
            void setSettingValue("vision.stats", {
                ...stats,
                [mode()]: addAnswers(stats[mode()] ?? {}, all),
            });
        }
        setResult({ summary, elapsedMs, score, best, newBest });
        setTarget(undefined);
        setUpcoming(undefined);
        setFlash(new Map());
        setPhase("done");
    };

    const answer = (given: string) => {
        const sq = target();
        if (phase() !== "running" || !sq) return;
        const t = performance.now();
        const a: Answer = {
            square: sq,
            given,
            correct: judge(mode(), sq, given),
            ms: t - askedAt,
        };
        setAnswers((all) => [...all, a]);
        setLast(a);
        if (mode() !== "colour") {
            const marks = new Map<Key, string>([[sq as Key, "vision-right"]]);
            if (!a.correct) marks.set(given as Key, "vision-wrong");
            setFlash(marks);
            clearTimeout(flashTimer);
            flashTimer = setTimeout(() => setFlash(new Map()), FLASH_MS);
        }
        const l = length();
        if (l.kind === "count" && answers().length >= l.squares) {
            finish();
            return;
        }
        const next = upcoming();
        setTarget(next);
        setUpcoming(pickSquare(pool, next, weights));
        setTyped("");
        askedAt = t;
    };

    const typeKey = (key: string) => {
        const next = typeSquare(typed(), key);
        if (next === undefined) return false;
        if (next.length === 2) answer(next);
        else setTyped(next);
        return true;
    };

    // #region keys
    const isField = (el: Element | null) =>
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLButtonElement;
    const onKey = (e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (phase() !== "running") {
            if (e.key === "Enter" && !isField(document.activeElement)) {
                e.preventDefault();
                start();
            }
            return;
        }
        if (e.key === "Escape") {
            e.preventDefault();
            finish(true);
            return;
        }
        if (mode() === "name") {
            if (e.key === "Backspace") {
                setTyped("");
                e.preventDefault();
            } else if (typeKey(e.key)) e.preventDefault();
        } else if (mode() === "colour") {
            const k = e.key.toLowerCase();
            if (k === "l" || k === "arrowleft") answer("light");
            else if (k === "d" || k === "arrowright") answer("dark");
            else return;
            e.preventDefault();
        }
    };
    onMount(() => window.addEventListener("keydown", onKey));
    onCleanup(() => {
        window.removeEventListener("keydown", onKey);
        clearInterval(timer);
        clearTimeout(flashTimer);
    });
    // #endregion

    // #region board
    const highlights = (): Map<Key, string> => {
        const r = result();
        if (phase() === "done" && r) {
            return new Map<Key, string>([
                ...r.summary.slowSquares.map(
                    (sq) => [sq as Key, "vision-slow"] as [Key, string],
                ),
                ...r.summary.missedSquares.map(
                    (sq) => [sq as Key, "vision-missed"] as [Key, string],
                ),
            ]);
        }
        if (phase() === "setup" && area() !== "all") {
            return new Map(squares().map((sq) => [sq as Key, "vision-area"]));
        }
        const marks = new Map(flash());
        const t = target();
        if (phase() === "running" && mode() === "name" && t)
            marks.set(t as Key, "vision-target");
        return marks;
    };

    const config = (): Config => ({
        fen: EMPTY,
        orientation:
            phase() === "setup"
                ? side() === "black"
                    ? "black"
                    : "white"
                : orientation(),
        coordinates: showCoordinates(),
        lastMove: undefined,
        movable: { free: false, color: undefined, dests: new Map() },
        draggable: { enabled: false },
        drawable: { enabled: false, autoShapes: [] },
        highlight: { lastMove: false, check: false, custom: highlights() },
        events: {
            select: (key) => {
                if (phase() === "running" && mode() === "find") answer(key);
            },
        },
    });
    // #endregion

    const remaining = () => {
        const l = length();
        if (l.kind === "time")
            return formatSeconds(Math.max(0, l.seconds - elapsed() / 1000));
        if (l.kind === "count")
            return `${answers().length} / ${l.squares} · ${formatSeconds(elapsed() / 1000)}`;
        return formatSeconds(elapsed() / 1000);
    };

    const formatScore = (score: number | undefined) =>
        score === undefined
            ? ""
            : length().kind === "time"
              ? `${score} squares`
              : formatSeconds(score);

    const modeInfo = () => MODES.find((m) => m.id === mode()) ?? MODES[0];

    return (
        <div class="vision_view">
            <div class="vision-board">
                {/* chessground draws coordinates only when it builds the board */}
                <Show when={String(showCoordinates())} keyed>
                    {(_shown) => <Chessboard config={config} />}
                </Show>
                <Show when={phase() === "running" && mode() === "colour"}>
                    <div class="vision-cover">
                        <span>Blindfold</span>
                    </div>
                </Show>
            </div>

            <div class="vision-panel">
                <section class="vision-card">
                    <div class="vision-title">
                        <span>Board vision · {modeInfo().label}</span>
                        <Show when={phase() === "running"}>
                            <span class="vision-clock">{remaining()}</span>
                        </Show>
                    </div>

                    <Show when={phase() === "setup"}>
                        <Setup
                            squares={squares().length}
                            best={formatScore(bestNow())}
                            onStart={start}
                        />
                    </Show>

                    <Show when={phase() === "running"}>
                        <div class="vision-prompt">
                            <Show
                                when={mode() === "name"}
                                fallback={
                                    <>
                                        <span class="vision-square">
                                            {target()}
                                        </span>
                                        <Show when={upcoming()}>
                                            <span class="vision-next">
                                                then {upcoming()}
                                            </span>
                                        </Show>
                                    </>
                                }
                            >
                                <span class="vision-square vision-typed">
                                    {typed().padEnd(2, "_")}
                                </span>
                            </Show>
                        </div>

                        <Show when={mode() === "colour"}>
                            <div class="buttons vision-colours">
                                <Button
                                    class="is-medium vision-light"
                                    onClick={() => answer("light")}
                                >
                                    Light (L)
                                </Button>
                                <Button
                                    class="is-medium vision-dark"
                                    onClick={() => answer("dark")}
                                >
                                    Dark (D)
                                </Button>
                            </div>
                        </Show>
                        <Show when={mode() === "name"}>
                            <div class="vision-keys">
                                <For each={[...FILES]}>
                                    {(f) => (
                                        <button
                                            class="button is-small"
                                            disabled={typed().length !== 0}
                                            onClick={() => typeKey(f)}
                                        >
                                            {f}
                                        </button>
                                    )}
                                </For>
                            </div>
                            <div class="vision-keys">
                                <For each={[...RANKS]}>
                                    {(r) => (
                                        <button
                                            class="button is-small"
                                            disabled={typed().length !== 1}
                                            onClick={() => typeKey(r)}
                                        >
                                            {r}
                                        </button>
                                    )}
                                </For>
                            </div>
                        </Show>

                        <div class="vision-score">
                            <span class="vision-ok">
                                <IconCheck /> {correct()}
                            </span>
                            <span class="vision-ko">
                                <IconX /> {missed()}
                            </span>
                            <Show when={last()}>
                                {(a) => (
                                    <span class="vision-last">
                                        {a().correct
                                            ? `${a().square} ✓`
                                            : mode() === "colour"
                                              ? `${a().square} is ${isLight(a().square) ? "light" : "dark"}`
                                              : `${a().given} ✗, it was ${a().square}`}
                                    </span>
                                )}
                            </Show>
                        </div>

                        <div class="buttons">
                            <Button
                                class="is-small"
                                onClick={() => finish(true)}
                            >
                                End (Esc)
                            </Button>
                        </div>
                    </Show>

                    <Show when={phase() === "done" && result()}>
                        {(r) => (
                            <div class="vision-result">
                                <Show
                                    when={r().score !== undefined}
                                    fallback={
                                        <p class="vision-big">
                                            {r().summary.correct} of{" "}
                                            {r().summary.asked}
                                        </p>
                                    }
                                >
                                    <p class="vision-big">
                                        {formatScore(r().score)}
                                    </p>
                                    <p>
                                        <Show
                                            when={r().newBest}
                                            fallback={
                                                <Show
                                                    when={
                                                        r().best !== undefined
                                                    }
                                                >
                                                    Best:{" "}
                                                    {formatScore(r().best)}
                                                </Show>
                                            }
                                        >
                                            <strong>New best!</strong>
                                            <Show when={r().best !== undefined}>
                                                {" "}
                                                (was {formatScore(r().best)})
                                            </Show>
                                        </Show>
                                    </p>
                                </Show>
                                <Show
                                    when={
                                        r().score === undefined &&
                                        length().kind !== "endless"
                                    }
                                >
                                    <p class="vision-muted">
                                        Ended early: no score kept.
                                    </p>
                                </Show>
                                <p>
                                    {r().summary.correct} right,{" "}
                                    {r().summary.missed} missed (
                                    {r().summary.accuracy}%) in{" "}
                                    {formatSeconds(r().elapsedMs / 1000)}
                                    <Show when={r().summary.avgMs}>
                                        {(ms) => (
                                            <>
                                                {" "}
                                                · {(ms() / 1000).toFixed(2)} s a
                                                square
                                            </>
                                        )}
                                    </Show>
                                </p>
                                <Show
                                    when={
                                        length().kind === "count" &&
                                        r().summary.missed > 0 &&
                                        r().score !== undefined
                                    }
                                >
                                    <p class="vision-muted">
                                        The time includes {MISS_PENALTY} s for
                                        each miss.
                                    </p>
                                </Show>
                                <Show when={r().summary.missedSquares.length}>
                                    <p>
                                        <span class="vision-swatch missed" />
                                        Missed:{" "}
                                        {r().summary.missedSquares.join(", ")}
                                    </p>
                                </Show>
                                <Show when={r().summary.slowSquares.length}>
                                    <p>
                                        <span class="vision-swatch slow" />
                                        Slow:{" "}
                                        {r().summary.slowSquares.join(", ")}
                                    </p>
                                </Show>
                                <div class="buttons">
                                    <Button class="is-primary" onClick={start}>
                                        Again (Enter)
                                    </Button>
                                    <Button onClick={() => setPhase("setup")}>
                                        Change the exercise
                                    </Button>
                                </div>
                            </div>
                        )}
                    </Show>
                </section>
            </div>
        </div>
    );
};

/** The exercise, the squares, the length and the board's side, saved as they are chosen. */
const Setup: Component<{
    squares: number;
    best: string;
    onStart: () => void;
}> = (props) => {
    const mode = () => getSettingValue("vision.mode", "find");
    const area = () => getSettingValue("vision.area", "all");
    const custom = () =>
        getSettingValue("vision.custom", { files: "abcdefgh", ranks: "7" });

    return (
        <div class="vision-setup">
            <div class="buttons has-addons">
                <For each={MODES}>
                    {(m) => (
                        <button
                            class="button is-small"
                            classList={{
                                "is-selected is-link": mode() === m.id,
                            }}
                            onClick={() => setSettingValue("vision.mode", m.id)}
                        >
                            {m.label}
                        </button>
                    )}
                </For>
            </div>
            <p class="vision-muted">
                {MODES.find((m) => m.id === mode())?.hint}
            </p>

            <div class="field">
                <label class="label is-small">Squares</label>
                <div class="select is-small">
                    <select
                        value={area()}
                        onChange={(e) =>
                            setSettingValue(
                                "vision.area",
                                e.currentTarget.value,
                            )
                        }
                    >
                        <For each={AREAS}>
                            {(a) => <option value={a.id}>{a.label}</option>}
                        </For>
                    </select>
                </div>
                <span class="vision-muted vision-count">
                    {props.squares} square{props.squares === 1 ? "" : "s"}
                </span>
            </div>
            <Show when={area() === "custom"}>
                <div class="vision-custom">
                    <span class="vision-muted">Files</span>
                    <div class="vision-keys">
                        <For each={[...FILES]}>
                            {(f) => (
                                <button
                                    class="button is-small"
                                    classList={{
                                        "is-link": custom().files.includes(f),
                                    }}
                                    onClick={() =>
                                        setSettingValue("vision.custom", {
                                            ...custom(),
                                            files: toggleIn(
                                                custom().files,
                                                FILES,
                                                f,
                                            ),
                                        })
                                    }
                                >
                                    {f}
                                </button>
                            )}
                        </For>
                    </div>
                    <span class="vision-muted">Ranks</span>
                    <div class="vision-keys">
                        <For each={[...RANKS]}>
                            {(r) => (
                                <button
                                    class="button is-small"
                                    classList={{
                                        "is-link": custom().ranks.includes(r),
                                    }}
                                    onClick={() =>
                                        setSettingValue("vision.custom", {
                                            ...custom(),
                                            ranks: toggleIn(
                                                custom().ranks,
                                                RANKS,
                                                r,
                                            ),
                                        })
                                    }
                                >
                                    {r}
                                </button>
                            )}
                        </For>
                    </div>
                </div>
            </Show>

            <div class="field is-grouped is-grouped-multiline">
                <div class="control">
                    <label class="label is-small">Length</label>
                    <div class="select is-small">
                        <select
                            value={getSettingValue("vision.length", "1m")}
                            onChange={(e) =>
                                setSettingValue(
                                    "vision.length",
                                    e.currentTarget.value,
                                )
                            }
                        >
                            <For each={LENGTHS}>
                                {(l) => <option value={l.id}>{l.label}</option>}
                            </For>
                        </select>
                    </div>
                </div>
                <div class="control">
                    <label class="label is-small">Board from</label>
                    <div class="select is-small">
                        <select
                            value={getSettingValue(
                                "vision.orientation",
                                "white",
                            )}
                            onChange={(e) =>
                                setSettingValue(
                                    "vision.orientation",
                                    e.currentTarget.value,
                                )
                            }
                        >
                            <option value="white">White's side</option>
                            <option value="black">Black's side</option>
                            <option value="random">Either, at random</option>
                        </select>
                    </div>
                </div>
            </div>

            <label class="checkbox">
                <input
                    type="checkbox"
                    checked={getSettingValue("vision.coordinates", false)}
                    onChange={(e) =>
                        setSettingValue(
                            "vision.coordinates",
                            e.currentTarget.checked,
                        )
                    }
                />{" "}
                Show coordinates on the board
            </label>
            <label class="checkbox">
                <input
                    type="checkbox"
                    checked={getSettingValue("vision.weak", false)}
                    onChange={(e) =>
                        setSettingValue("vision.weak", e.currentTarget.checked)
                    }
                />{" "}
                More of the squares I miss or answer slowly
            </label>

            <Show when={props.best}>
                <p class="vision-muted">Best for this exercise: {props.best}</p>
            </Show>
            <div class="buttons">
                <Button
                    class="is-primary"
                    disabled={props.squares === 0}
                    onClick={() => props.onStart()}
                >
                    Start (Enter)
                </Button>
            </div>
        </div>
    );
};

export default Vision;

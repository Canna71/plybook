// Opening traps trainer (P2.10): a known trap played out to its critical moment, from either
// side. "Avoid it": you are the one being lured, find a move that does not fall in. "Spring
// it": the opponent takes the bait, you punish it. Every move of the line comes with why it is
// played (the trap's own notes) and what the opening principles say about it
// (models/openingprinciples.ts), so the lesson is the idea, not the moves.

import {
    Component,
    createEffect,
    createMemo,
    createSignal,
    For,
    onCleanup,
    Show,
} from "solid-js";
import { useNavigate, useSearchParams } from "@solidjs/router";
import { parseSquare } from "chessops";
import { chessgroundDests } from "chessops/compat";
import { INITIAL_FEN } from "chessops/fen";
import { Config } from "chessground/config";
import { DrawShape } from "chessground/draw";
import { Key } from "chessground/types";
import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-solidjs";
import { Chessboard } from "../components/common/chessboard";
import Button from "../components/common/Button";
import TrainerPanel, { TrainerStatus } from "../components/game/TrainerPanel";
import { drawBrushes } from "../components/common/boardShapes";
import PageHeader from "../components/shell/PageHeader";
import { allTraps } from "../models/trapdata";
import {
    decisionPlies,
    judge,
    pickTrap,
    progressKey,
    reviewTrap,
    Trap,
    TrapMode,
    TrapProgress,
    trapPgn,
    trapState,
    userSide,
} from "../models/traps";
import { setPendingPgn } from "../paste/pending";
import {
    linePrinciples,
    positionOf,
    PrincipleKind,
} from "../models/openingprinciples";
import { openingOfLine } from "../models/openingdata";
import { getSettingValue, setSettingValue } from "../models/settings";
import "./OpeningTrainer.scss";

const MOVE_DELAY_MS = 450;

const arrow = (uci: string, brush: string): DrawShape => ({
    orig: uci.slice(0, 2) as Key,
    dest: uci.slice(2, 4) as Key,
    brush,
});

type Feedback = {
    status: TrainerStatus;
    text: string;
    /** An arrow to show: the move to play, or the bait avoided */
    arrow?: DrawShape;
};

const MODE_TEXT: Record<TrapMode, string> = {
    avoid: "Avoid the trap",
    spring: "Spring the trap",
};

const OpeningTrainer: Component = () => {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const traps = allTraps();

    const [mode, setMode] = createSignal<TrapMode>(
        getSettingValue("openings.trapMode", "avoid"),
    );
    const [progress, setProgress] = createSignal<Record<string, TrapProgress>>(
        getSettingValue("openings.traps", {}),
    );
    const [trap, setTrap] = createSignal<Trap>();
    /** How many moves of the line are on the board */
    const [shown, setShown] = createSignal(0);
    const [feedback, setFeedback] = createSignal<Feedback>();
    /** The first answer counts: set once a decision went wrong */
    let missed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    onCleanup(() => clearTimeout(timer));

    const principles = createMemo(() => {
        const t = trap();
        return t
            ? linePrinciples(
                  INITIAL_FEN,
                  t.steps.map((s) => s.uci),
              )
            : [];
    });
    /** A principle already explained earlier in the line is said in a few words */
    const explainedBefore = (index: number, kind: PrincipleKind) =>
        principles()
            .slice(0, index)
            .some((notes) => notes.some((n) => n.kind === kind));

    // the move on the board stays in view in the line
    let lineList: HTMLOListElement | undefined;
    createEffect(() => {
        shown();
        trap();
        queueMicrotask(() =>
            lineList
                ?.querySelector(".current")
                ?.scrollIntoView({ block: "nearest" }),
        );
    });

    const opening = createMemo(() => {
        const t = trap();
        return t
            ? openingOfLine(t.steps.slice(0, t.bait).map((s) => s.fenAfter))
            : undefined;
    });
    const decisions = () => {
        const t = trap();
        return t ? decisionPlies(t, mode()) : [];
    };
    const waiting = () => decisions().includes(shown()) && !done();
    const [done, setDone] = createSignal(false);

    const fen = () => {
        const t = trap();
        if (!t) return INITIAL_FEN;
        const n = shown();
        return n === 0 ? INITIAL_FEN : t.steps[n - 1].fenAfter;
    };

    /** Plays the line's moves until the user's next decision or the end */
    const advance = () => {
        clearTimeout(timer);
        const t = trap();
        if (!t) return;
        const step = () => {
            if (trap() !== t) return;
            const n = shown();
            if (n >= t.steps.length) return finish();
            if (decisions().includes(n) && !done()) return;
            setShown(n + 1);
            timer = setTimeout(step, MOVE_DELAY_MS);
        };
        step();
    };

    const record = (correct: boolean) => {
        const t = trap()!;
        const key = progressKey(t.id, mode());
        const next = {
            ...progress(),
            [key]: reviewTrap(progress()[key], correct, new Date()),
        };
        setProgress(next);
        void setSettingValue("openings.traps", next);
    };

    const finish = () => {
        if (done()) return;
        const t = trap()!;
        setDone(true);
        if (mode() === "spring") {
            record(!missed);
            setFeedback({
                status: "solved",
                text: missed
                    ? `The line is played out. Lesson: ${t.lesson}.`
                    : `Sprung! Lesson: ${t.lesson}.`,
            });
        }
    };

    const start = (t: Trap | undefined) => {
        clearTimeout(timer);
        missed = false;
        setDone(false);
        setFeedback(undefined);
        setShown(0);
        setTrap(t);
        advance();
    };

    const nextTrap = () =>
        start(
            pickTrap(traps, mode(), progress(), new Date(), trap()?.id) ??
                pickTrap(traps, mode(), progress(), new Date()),
        );

    const changeMode = (m: TrapMode) => {
        setMode(m);
        void setSettingValue("openings.trapMode", m);
        start(trap());
    };

    // the trap named in the route, or the next one due
    start(
        traps.find((t) => t.id === params.trap) ??
            pickTrap(traps, mode(), progress(), new Date()),
    );

    const onMove = (orig: Key, dest: Key) => {
        const t = trap();
        const n = shown();
        if (!t || !waiting()) return;
        const pos = positionOf(t.steps[n].fenBefore);
        const piece = pos?.board.get(parseSquare(orig)!);
        const promotes =
            piece?.role === "pawn" && (dest[1] === "8" || dest[1] === "1");
        const uci = `${orig}${dest}${promotes ? "q" : ""}`;
        const verdict = judge(t, mode(), n, uci);
        const step = t.steps[n];

        if (mode() === "avoid") {
            if (verdict.kind === "safe") {
                if (!missed) record(true);
                setDone(true);
                setFeedback({
                    status: "solved",
                    text: `${missed ? "That one holds." : "Safe: you saw it."} The trap was ${step.san}: ${step.note ?? t.idea} Step through the line below to see how it is punished.`,
                    arrow: arrow(step.uci, "red"),
                });
                return;
            }
            if (!missed) record(false);
            missed = true;
            if (verdict.kind === "bait") {
                setDone(true);
                setFeedback({
                    status: "wrong",
                    text: `You fell for it. ${step.note ?? ""} Watch the punishment, then try it again later.`,
                });
                // play the bait and the punishment
                setShown(n + 1);
                timer = setTimeout(advance, MOVE_DELAY_MS);
                return;
            }
            setFeedback({
                status: "wrong",
                text: `Not one of the moves known to hold here. Safe: ${t.safe.join(", ")}. Try one of them, or think about what the opponent's last move set up.`,
            });
            redraw();
            return;
        }

        // spring
        if (verdict.kind === "line" || verdict.kind === "mate") {
            setFeedback({
                status: "good",
                text:
                    verdict.kind === "mate" && uci !== step.uci
                        ? "Mate, another way. The line continues as it was played."
                        : (step.note ?? `${step.san}: right.`),
            });
            setShown(n + 1);
            timer = setTimeout(advance, MOVE_DELAY_MS);
            return;
        }
        missed = true;
        setFeedback({
            status: "wrong",
            text: `Not the punishment. Play ${step.san}: ${step.note ?? "it keeps the attack going."}`,
            arrow: arrow(step.uci, "green"),
        });
        redraw();
    };

    // bumped to make the board forget a move it should not keep
    const [redraws, setRedraws] = createSignal(0);
    const redraw = () => setRedraws((n) => n + 1);

    /** Steps through the whole line once the trap is done */
    const view = (n: number) => {
        const t = trap();
        if (!t || !done()) return;
        clearTimeout(timer);
        setShown(Math.max(0, Math.min(t.steps.length, n)));
    };

    const config = (): Config => {
        redraws();
        const t = trap();
        const pos = positionOf(fen());
        const n = shown();
        const last = n > 0 && t ? t.steps[n - 1].uci : undefined;
        const f = feedback();
        const shapes = f?.arrow && (waiting() || done()) ? [f.arrow] : [];
        const wait = waiting();
        return {
            fen: fen(),
            orientation: t ? userSide(t, mode()) : "white",
            turnColor: pos?.turn,
            lastMove: last
                ? [last.slice(0, 2) as Key, last.slice(2, 4) as Key]
                : undefined,
            check: pos?.isCheck(),
            movable: {
                free: false,
                color: wait && pos ? pos.turn : undefined,
                dests: wait && pos ? chessgroundDests(pos) : new Map(),
                events: { after: onMove },
            },
            draggable: { enabled: true },
            drawable: {
                enabled: false,
                autoShapes: shapes,
                brushes: drawBrushes,
            },
        };
    };

    const status = (): TrainerStatus =>
        feedback()?.status ?? (done() ? "solved" : "solving");

    const prompt = () => {
        const t = trap();
        if (!t) return "No trap to train.";
        if (done()) return t.idea;
        if (!waiting()) return "Watch the opening…";
        return mode() === "avoid"
            ? `Your move. Something here looks natural and loses: find a move that doesn't fall in.`
            : `Your opponent took the bait with ${t.steps[t.bait].san}. Punish it.`;
    };

    const counts = () => {
        const now = new Date();
        let due = 0;
        let fresh = 0;
        for (const t of traps) {
            const s = trapState(progress()[progressKey(t.id, mode())], now);
            if (s === "due") due++;
            if (s === "new") fresh++;
        }
        return `${due} due · ${fresh} new`;
    };

    const stateText = (t: Trap) => {
        const p = progress()[progressKey(t.id, mode())];
        const s = trapState(p, new Date());
        return s === "new"
            ? "new"
            : s === "due"
              ? "due"
              : `next ${new Date(p!.due).toLocaleDateString()}`;
    };

    const analyze = () => {
        const t = trap();
        if (!t) return;
        setPendingPgn(trapPgn(t));
        navigate("/analysis?source=pasted");
    };

    return (
        <div class="openings_view">
            <PageHeader title="Opening traps" />
            <div class="openings-body">
                <div class="openings-board">
                    <Chessboard config={config} />
                </div>
                <div class="openings-panel">
                    <div class="tabs is-small openings-modes">
                        <ul>
                            <For each={["avoid", "spring"] as TrapMode[]}>
                                {(m) => (
                                    <li
                                        classList={{
                                            "is-active": mode() === m,
                                        }}
                                    >
                                        <a onClick={() => changeMode(m)}>
                                            {MODE_TEXT[m]}
                                        </a>
                                    </li>
                                )}
                            </For>
                        </ul>
                    </div>
                    <Show when={trap()}>
                        {(t) => (
                            <TrainerPanel
                                title={t().name}
                                progress={counts}
                                side={() => userSide(t(), mode())}
                                prompt={prompt}
                                status={status}
                                message={() =>
                                    feedback()?.text ??
                                    (waiting() || done()
                                        ? undefined
                                        : "The opening plays itself up to the moment that matters.")
                                }
                                note={() =>
                                    opening()
                                        ? `${opening()!.eco} ${opening()!.name} · ${t().lesson}`
                                        : t().lesson
                                }
                                onHintMove={
                                    waiting() && !feedback()?.arrow
                                        ? () => {
                                              missed = true;
                                              const s = t().steps[shown()];
                                              setFeedback({
                                                  status: "solving",
                                                  text:
                                                      mode() === "avoid"
                                                          ? `The trap is ${s.san}. Safe: ${t().safe.join(", ")}.`
                                                          : `Play ${s.san}.`,
                                                  arrow: arrow(
                                                      s.uci,
                                                      mode() === "avoid"
                                                          ? "red"
                                                          : "green",
                                                  ),
                                              });
                                          }
                                        : undefined
                                }
                                onNext={nextTrap}
                                nextLabel={done() ? "Next trap" : "Skip"}
                                onAnalyze={analyze}
                                actions={
                                    <Show when={done() || missed}>
                                        <Button onClick={() => start(t())}>
                                            Again
                                        </Button>
                                    </Show>
                                }
                            >
                                <ol class="openings-line" ref={lineList}>
                                    <For
                                        each={t().steps.slice(
                                            0,
                                            done() ? t().steps.length : shown(),
                                        )}
                                    >
                                        {(s, i) => (
                                            <li
                                                classList={{
                                                    bait: i() === t().bait,
                                                    current:
                                                        i() === shown() - 1,
                                                    ahead: i() >= shown(),
                                                }}
                                                onClick={() => view(i() + 1)}
                                            >
                                                <span class="openings-move">
                                                    {s.label.replace(
                                                        /[A-Za-z].*$/,
                                                        "",
                                                    )}
                                                    {s.san}
                                                </span>
                                                <Show when={s.note}>
                                                    <span class="openings-note">
                                                        {s.note}
                                                    </span>
                                                </Show>
                                                <For each={principles()[i()]}>
                                                    {(p) => (
                                                        <span
                                                            class={`openings-principle ${p.tone}`}
                                                        >
                                                            {p.tone ===
                                                            "good" ? (
                                                                <IconCircleCheck />
                                                            ) : (
                                                                <IconAlertTriangle />
                                                            )}
                                                            {explainedBefore(
                                                                i(),
                                                                p.kind,
                                                            )
                                                                ? p.short
                                                                : p.text}
                                                        </span>
                                                    )}
                                                </For>
                                            </li>
                                        )}
                                    </For>
                                </ol>
                                <Show when={done()}>
                                    <div class="buttons openings-steps">
                                        <Button
                                            class="is-small"
                                            onClick={() => view(shown() - 1)}
                                        >
                                            ← Back
                                        </Button>
                                        <Button
                                            class="is-small"
                                            onClick={() => view(shown() + 1)}
                                        >
                                            Forward →
                                        </Button>
                                    </div>
                                </Show>
                            </TrainerPanel>
                        )}
                    </Show>

                    <details class="openings-list">
                        <summary>All traps ({traps.length})</summary>
                        <table class="table is-narrow is-hoverable is-fullwidth">
                            <tbody>
                                <For each={traps}>
                                    {(t) => (
                                        <tr
                                            classList={{
                                                "is-selected": trap() === t,
                                            }}
                                            onClick={() => start(t)}
                                        >
                                            <td>{t.name}</td>
                                            <td class="openings-for">
                                                {t.setter === "white"
                                                    ? "White's trap"
                                                    : "Black's trap"}
                                            </td>
                                            <td class="openings-state">
                                                {stateText(t)}
                                            </td>
                                        </tr>
                                    )}
                                </For>
                            </tbody>
                        </table>
                    </details>
                </div>
            </div>
        </div>
    );
};

export default OpeningTrainer;

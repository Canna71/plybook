// Checks the trap data (trapdata.ts) with Stockfish: a measurement, not a unit test (no engine
// in CI). STOCKFISH=path/to/stockfish pnpm vitest run --config vitest.eval.config.ts
// src/models/traps.eval.ts. For each trap: the bait loses at least BAIT_LOSS against the
// victim's best move, the victim's best keeps the game going, every listed safe move is within
// SAFE_MARGIN of the best, and each punishing move is the best or still wins decisively. It
// prints the engine's other safe moves, to complete `safe` by hand.

import { describe, expect, it } from "vitest";
import { Uci } from "../reasons/uci.eval-helper";
import { allTraps } from "./trapdata";
import { decisionPlies } from "./traps";

const DEPTH = Number(process.env.DEPTH ?? 20);
const BAIT_LOSS = 150;
const SAFE_MARGIN = 80;
const WINNING = 300;

const engine = process.env.STOCKFISH;

describe.skipIf(!engine)("trap data against Stockfish", () => {
    it("holds every claim", async () => {
        const uci = new Uci(engine!);
        await uci.init();
        const problems: string[] = [];
        const only = process.env.TRAPS?.split(",");
        for (const t of allTraps().filter(
            (x) => !only || only.includes(x.id),
        )) {
            const bait = t.steps[t.bait];
            const fen = bait.fenBefore;
            const lines = await uci.lines(fen, DEPTH, 10);
            // lines are from White's side; the victim's side
            const sign = bait.mover === "white" ? 1 : -1;
            const cp = (l: (typeof lines)[number]) =>
                sign *
                (l.score.type === "mate"
                    ? Math.sign(l.score.value) * 100000
                    : l.score.value);
            const best = cp(lines[0]);
            const baitScore = await uci.score(fen, DEPTH, [bait.uci]);
            const loss = best - (baitScore ?? 0);
            const report = [
                `${t.id}: best ${lines[0].pv[0]} ${best}, bait ${bait.san} ${baitScore} (loses ${loss})`,
            ];
            if (loss < BAIT_LOSS)
                problems.push(`${t.id}: the bait loses only ${loss}`);
            if (best < -WINNING)
                problems.push(`${t.id}: the victim is already lost (${best})`);
            for (const s of t.safeUci) {
                const score = await uci.score(fen, DEPTH, [s]);
                if (score === undefined || score < best - SAFE_MARGIN)
                    problems.push(
                        `${t.id}: safe ${s} scores ${score} against ${best}`,
                    );
            }
            const others = lines
                .filter((l) => cp(l) >= best - SAFE_MARGIN)
                .map((l) => `${l.pv[0]} ${cp(l)}`)
                .filter((m) => !t.safeUci.includes(m.split(" ")[0]));
            if (others.length) report.push(`  also safe: ${others.join(", ")}`);

            for (const ply of decisionPlies(t, "spring")) {
                const step = t.steps[ply];
                const top = await uci.score(step.fenBefore, DEPTH);
                const played = await uci.score(step.fenBefore, DEPTH, [
                    step.uci,
                ]);
                const ok =
                    played !== undefined &&
                    top !== undefined &&
                    (played >= top - 50 || played >= WINNING);
                report.push(
                    `  ${step.label}: ${played} (best ${top})${ok ? "" : "  <-- not winning"}`,
                );
                if (!ok) {
                    const pv = await uci.pv(step.fenBefore, DEPTH);
                    problems.push(
                        `${t.id}: ${step.label} scores ${played}, best ${top}: ${pv.slice(0, 6).join(" ")}`,
                    );
                }
            }
            console.log(report.join("\n"));
        }
        uci.quit();
        console.log(problems.length ? problems.join("\n") : "all traps hold");
        expect(problems).toEqual([]);
    });
});

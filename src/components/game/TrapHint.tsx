// A known opening trap at the position on the board (P2.10), in "About this position": before
// the bait ("a natural move here loses") and after it ("this fell into …, punish it with …").
// Links to the trap in the Openings trainer.

import { Component, For, useContext } from "solid-js";
import { A } from "@solidjs/router";
import { GameContext } from "./GameContext";
import { useFen } from "./gamePosition";
import { allTraps } from "../../models/trapdata";
import { trapKey } from "../../models/traps";

const TrapHint: Component = () => {
    const {
        gameSignal: [game],
        currentPathSignal: [currentPath],
    } = useContext(GameContext)!;
    const fen = useFen(game, currentPath);

    const hints = () => {
        const key = trapKey(fen());
        return allTraps().flatMap((t) => {
            const bait = t.steps[t.bait];
            if (trapKey(bait.fenBefore) === key)
                return [
                    {
                        trap: t,
                        text: `Trap: ${bait.san} looks natural here and loses (${t.name}).`,
                    },
                ];
            if (trapKey(bait.fenAfter) === key)
                return [
                    {
                        trap: t,
                        text: `${bait.san} fell into the ${t.name}: ${t.steps[t.bait + 1].san} punishes it.`,
                    },
                ];
            return [];
        });
    };

    return (
        <For each={hints()}>
            {(h) => (
                <p class="trap-hint">
                    {h.text}{" "}
                    <A href={`/openings?trap=${encodeURIComponent(h.trap.id)}`}>
                        Train it
                    </A>
                </p>
            )}
        </For>
    );
};

export default TrapHint;

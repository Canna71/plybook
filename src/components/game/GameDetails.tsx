// The game's PGN tags in the analysis panel (Event, Site, Date, Round, Result, ratings, ECO,
// Annotator), edited here rather than in the PGN text. The players' names are edited on the
// board; any other tag stays in the PGN text.

import { Accessor, Component, For, useContext } from "solid-js";
import { GameContext } from "./GameContext";
import PanelSection from "./PanelSection";
import {
    DETAIL_FIELDS,
    RESULTS,
    detailsSummary,
    headerValue,
    normalizeHeader,
} from "../../models/pgnheaders";
import "./GameDetails.scss";

const RESULT_LABELS: Record<string, string> = {
    "*": "Unknown / ongoing",
    "1-0": "1-0 (White won)",
    "0-1": "0-1 (Black won)",
    "1/2-1/2": "½-½ (draw)",
};

const GameDetails: Component<{ isEditable: Accessor<boolean> }> = (props) => {
    const {
        gameSignal: [game, setGame],
    } = useContext(GameContext)!;

    const value = (tag: string) => {
        const g = game();
        return g ? headerValue(g.headers, tag) : "";
    };

    const save = (tag: string, text: string) => {
        const g = game();
        if (!g || text.trim() === value(tag)) return;
        setGame(g.setHeader(tag, normalizeHeader(tag, text)));
    };

    const result = () => game()?.headers.get("Result") || "*";

    const summary = () => {
        const g = game();
        if (!g) return "";
        const r = result();
        return [detailsSummary(g.headers), r !== "*" && r.replace("1/2", "½")]
            .filter((x) => x)
            .join(" · ");
    };

    const onKeyDown = (e: KeyboardEvent, tag: string) => {
        const input = e.currentTarget as HTMLInputElement;
        if (e.key === "Enter") {
            e.preventDefault();
            input.blur();
        } else if (e.key === "Escape") {
            // back to the value it had
            e.preventDefault();
            input.value = value(tag);
            input.blur();
        }
    };

    return (
        <PanelSection
            id="details"
            title="Game details"
            defaultOpen={false}
            aside={<span class="game-details-summary">{summary()}</span>}
        >
            <div class="game-details">
                <For each={DETAIL_FIELDS}>
                    {(field) => (
                        <label class="game-details-field">
                            <span>{field.label}</span>
                            <input
                                class="input is-small"
                                type="text"
                                value={value(field.tag)}
                                placeholder={field.placeholder}
                                disabled={!props.isEditable()}
                                spellcheck={false}
                                onChange={(e) =>
                                    save(field.tag, e.currentTarget.value)
                                }
                                onKeyDown={(e) => onKeyDown(e, field.tag)}
                            />
                        </label>
                    )}
                </For>
                <label class="game-details-field">
                    <span>Result</span>
                    <div class="select is-small">
                        <select
                            value={result()}
                            disabled={!props.isEditable()}
                            onChange={(e) =>
                                save("Result", e.currentTarget.value)
                            }
                        >
                            <For each={RESULTS}>
                                {(r) => (
                                    <option value={r}>
                                        {RESULT_LABELS[r]}
                                    </option>
                                )}
                            </For>
                        </select>
                    </div>
                </label>
            </div>
        </PanelSection>
    );
};

export default GameDetails;

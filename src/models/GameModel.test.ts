import { describe, expect, it } from "vitest";
import { movesFromText } from "./booktext";
import { makeGame, Path } from "./pgn";
import { fromCommentShape } from "../components/common/boardShapes";

const ITALIAN =
    "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";
const diagram = `[SetUp "1"]\n[FEN "${ITALIAN}"]\n\n*\n`;

/** Moves from book text played into a game, as the PDF reader's notes do. */
function addFromText(pgn: string, path: Path, text: string) {
    const g = makeGame(pgn);
    const { moves } = movesFromText(text, g.getPosition(path));
    const [next, end] = g.applyMoves(path, moves);
    return { game: next, end, pgn: next.pgn() };
}

describe("GameModel.withStartingPosition", () => {
    it("sets the position with the standard SetUp tag only", () => {
        const start =
            "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        const pgn = makeGame(`[Setup "1"]\n${diagram}`)
            .withStartingPosition(start)
            .pgn();
        expect(pgn).toContain(`[FEN "${start}"]`);
        expect(pgn).toContain('[SetUp "1"]');
        expect(pgn).not.toContain('[Setup "1"]');
    });
});

describe("GameModel.updateClock", () => {
    it("writes the time left on the move, keeping its comment", () => {
        const first = addFromText(diagram, Path.root, "4.c3 Nf6");
        const c3 = first.game.pathAtMainlinePly(1);
        const nf6 = first.game.pathAtMainlinePly(2);
        let game = first.game.insertComment(c3, "A quiet move");
        game = game.updateClock(c3, 295.5).updateClock(nf6, 3723);
        const pgn = game.pgn();
        expect(pgn).toContain("{ A quiet move [%clk 0:04:55.5] }");
        expect(pgn).toContain("[%clk 1:02:03]");
        const back = makeGame(pgn);
        expect(back.mainline.map((p) => p.san)).toEqual(["c3", "Nf6"]);
        expect(back.mainline[0].comments).toEqual(["A quiet move"]);
    });
});

describe("GameModel.updateShapes", () => {
    it("saves a circle as a circle, not an arrow to a1 (U.2)", () => {
        const game = makeGame("1. e4 e5 *");
        const e4 = game.pathAtMainlinePly(1);
        const pgn = game
            .updateShapes(e4, [
                { orig: "c5", brush: "red" },
                { orig: "g1", dest: "f3", brush: "green" },
            ])
            .pgn();
        expect(pgn).toContain("[%csl Rc5]");
        expect(pgn).toContain("[%cal Gg1f3]");
        expect(pgn).not.toContain("a1");
        // and read back as a circle: a shape without a dest on the board
        const back = makeGame(pgn).mainline[0].shapes.map(fromCommentShape);
        expect(back).toEqual([
            { orig: "c5", dest: undefined, brush: "red" },
            { orig: "g1", dest: "f3", brush: "green" },
        ]);
    });
});

describe("GameModel.applyMoves", () => {
    it("plays several moves in a row", () => {
        const { game } = addFromText(diagram, Path.root, "4.c3 Nf6 5.d4");
        expect(game.mainline.map((p) => p.san)).toEqual(["c3", "Nf6", "d4"]);
    });

    it("continues from a move already played", () => {
        const first = addFromText(diagram, Path.root, "4.c3");
        expect(first.game.mainline.map((p) => p.san)).toEqual(["c3"]);
        const second = addFromText(first.pgn, first.end, "4...Nf6 5.d4");
        expect(second.game.mainline.map((p) => p.san)).toEqual([
            "c3",
            "Nf6",
            "d4",
        ]);
    });
});

describe("GameModel.promoteVariation", () => {
    // 1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) 2. Nf3 *
    const PGN = "1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6) 2... d6) 2. Nf3 *";
    /** The path of the line of these moves, from the start */
    const pathOf = (game: ReturnType<typeof makeGame>, sans: string[]) => {
        let node = game.moves;
        let path = Path.root;
        for (const san of sans) {
            const next = node.children.find((c) => c.data.san === san)!;
            path = next.data.path;
            node = next;
        }
        return path;
    };
    const mainline = (game: ReturnType<typeof makeGame>) =>
        game.mainline.map((p) => p.san).join(" ");

    it("knows the main line from a side line", () => {
        const g = makeGame(PGN);
        expect(g.isInVariation(pathOf(g, ["e4", "e5", "Nf3"]))).toBe(false);
        expect(g.isInVariation(pathOf(g, ["e4", "c5"]))).toBe(true);
        expect(g.isInVariation(pathOf(g, ["e4", "c5", "Nc3", "Nc6"]))).toBe(
            true,
        );
    });

    it("promotes one level at the nearest branch", () => {
        const g = makeGame(PGN);
        const nc6 = pathOf(g, ["e4", "c5", "Nc3", "Nc6"]);
        const once = g.promoteVariation(nc6);
        // Nc3 is now the first choice after 1...c5, but c5 is still a side line
        expect(mainline(once)).toBe("e4 e5 Nf3");
        expect(once.pgn()).toContain(
            "( 1... c5 2. Nc3 ( 2. Nf3 d6 ) 2... Nc6 )",
        );
        const twice = once.promoteVariation(nc6);
        expect(mainline(twice)).toBe("e4 c5 Nc3 Nc6");
        expect(twice.isInVariation(nc6)).toBe(false);
    });

    it("makes a deep line the main line in one step, keeping the others", () => {
        const g = makeGame(PGN);
        const nc6 = pathOf(g, ["e4", "c5", "Nc3", "Nc6"]);
        const main = g.promoteVariation(nc6, true);
        expect(mainline(main)).toBe("e4 c5 Nc3 Nc6");
        expect(main.pgn()).toContain("( 1... e5 2. Nf3 )");
        expect(main.pgn()).toContain("( 2. Nf3 d6 )");
        // the path still finds the same move
        expect(main.dataAt(nc6)).toMatchObject({ san: "Nc6" });
    });

    it("leaves a main line move alone", () => {
        const g = makeGame(PGN);
        expect(g.promoteVariation(pathOf(g, ["e4", "e5"]), true)).toBe(g);
    });
});

describe("GameModel.setHeader", () => {
    it("sets and removes tags", () => {
        const g = makeGame(PGN_WITH_TAGS)
            .setHeader("Event", "Linares")
            .setHeader("Annotator", undefined);
        const pgn = g.pgn();
        expect(pgn).toContain('[Event "Linares"]');
        expect(pgn).not.toContain("Annotator");
        expect(g.setHeader("Result", "1-0").pgn()).toMatch(/1-0\s*$/);
    });
});

const PGN_WITH_TAGS = '[Event "?"]\n[Annotator "Me"]\n\n1. e4 *\n';

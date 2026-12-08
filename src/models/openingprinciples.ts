// Opening principles (P2.10): what a move in the opening does by the rules of thumb every coach
// teaches (develop, take the centre, castle; don't move a piece twice, bring the queen out
// early, weaken the king or grab pawns while behind). Each note is a guideline, not a verdict:
// theory breaks them on purpose, so the trainer shows them next to the engine's or the line's
// own judgement, never instead of it. Pure, no engine: the board before and after each move.

import {
    Chess,
    Color,
    makeSquare,
    opposite,
    parseSquare,
    parseUci,
    Position,
    Role,
    Square,
} from "chessops";
import { attacks } from "chessops/attacks";
import { parseFen } from "chessops/fen";

export type PrincipleKind =
    | "develops"
    | "centre"
    | "opensBishop"
    | "castles"
    | "rimKnight"
    | "earlyQueen"
    | "samePiece"
    | "kingMoves"
    | "fPawn"
    | "rookPawn"
    | "pawnGrab"
    | "blocksPawn";

export type PrincipleNote = {
    kind: PrincipleKind;
    /** good: follows a principle; caution: breaks one */
    tone: "good" | "caution";
    text: string;
    /** A few words, for a note already explained earlier in the line */
    short: string;
};

const SHORT: Record<PrincipleKind, string> = {
    develops: "Develops a piece.",
    centre: "A pawn in the centre.",
    opensBishop: "Opens a bishop.",
    castles: "Castles.",
    rimKnight: "A knight on the rim.",
    earlyQueen: "The queen out early.",
    samePiece: "The same piece again.",
    kingMoves: "The king moves, no castling.",
    fPawn: "The f-pawn: the king's diagonal opens.",
    rookPawn: "A rook's pawn while pieces wait.",
    pawnGrab: "A pawn grabbed behind in development.",
    blocksPawn: "The bishop blocks the d-pawn.",
};

/** Development and king safety of one side */
export type SideDevelopment = {
    /** Knights and bishops off their starting squares, 0 to 4 */
    minors: number;
    castled: boolean;
    /** Can still castle (either side) */
    canCastle: boolean;
};

/** Principles are about the opening: the first 15 moves of each side */
export const OPENING_PLIES = 30;

const HOME: Record<Color, Record<string, Role>> = {
    white: { b1: "knight", g1: "knight", c1: "bishop", f1: "bishop" },
    black: { b8: "knight", g8: "knight", c8: "bishop", f8: "bishop" },
};
const CENTRE = new Set(["d4", "e4", "d5", "e5"]);
const VALUE: Record<Role, number> = {
    pawn: 1,
    knight: 3,
    bishop: 3,
    rook: 5,
    queen: 9,
    king: 100,
};

const file = (sq: Square) => sq & 7;
const rank = (sq: Square) => sq >> 3;

export const positionOf = (fen: string): Position | undefined => {
    const setup = parseFen(fen);
    const pos = setup.isOk ? Chess.fromSetup(setup.value) : undefined;
    return pos?.isOk ? pos.value : undefined;
};

/** Minor pieces of `color` still on their starting squares */
function minorsHome(pos: Position, color: Color): number {
    return Object.entries(HOME[color]).filter(([sq, role]) => {
        const p = pos.board.get(parseSquare(sq)!);
        return p?.color === color && p.role === role;
    }).length;
}

/**
 * How far a side has come: minors out, castled (the king on the g or c file of its back rank
 * with its castling rights gone), castling still possible.
 */
export function development(pos: Position, color: Color): SideDevelopment {
    const king = pos.board.kingOf(color);
    const back = color === "white" ? 0 : 7;
    const rights = pos.castles.castlingRights.intersect(pos.board[color]);
    const castled =
        king !== undefined &&
        rank(king) === back &&
        (file(king) === 6 || file(king) === 2) &&
        rights.isEmpty();
    return {
        minors: 4 - minorsHome(pos, color),
        castled,
        canCastle: !rights.isEmpty(),
    };
}

/** Attacked by a piece worth less, or attacked and not defended */
function threatened(pos: Position, sq: Square): boolean {
    const piece = pos.board.get(sq);
    if (!piece) return false;
    const them = opposite(piece.color);
    const occupied = pos.board.occupied;
    const attackers = [...pos.board[them]].filter((from) =>
        attacks(pos.board.get(from)!, from, occupied).has(sq),
    );
    if (attackers.length === 0) return false;
    if (
        attackers.some((a) => VALUE[pos.board.get(a)!.role] < VALUE[piece.role])
    )
        return true;
    const defended = [...pos.board[piece.color]].some(
        (from) =>
            from !== sq &&
            attacks(pos.board.get(from)!, from, occupied).has(sq),
    );
    return !defended;
}

/** Attacks one of the opponent's pieces (not a pawn) from `sq` */
function attacksPiece(pos: Position, sq: Square): boolean {
    const piece = pos.board.get(sq);
    if (!piece) return false;
    const targets = attacks(piece, sq, pos.board.occupied).intersect(
        pos.board[opposite(piece.color)],
    );
    return [...targets].some((t) => pos.board.get(t)!.role !== "pawn");
}

const NAME: Record<Role, string> = {
    pawn: "pawn",
    knight: "knight",
    bishop: "bishop",
    rook: "rook",
    queen: "queen",
    king: "king",
};

/**
 * The principle notes of each move of a line (UCI) from `startFen`, one list per move. Moves
 * after the opening (OPENING_PLIES from the start of the game) get none; an illegal move ends
 * the line (its notes and the rest are empty lists).
 */
export function linePrinciples(
    startFen: string,
    moves: string[],
): PrincipleNote[][] {
    const notes: PrincipleNote[][] = moves.map(() => []);
    const pos = positionOf(startFen);
    if (!pos) return notes;
    // which piece is where: an id per piece, to know whether one has moved before
    const ids = new Map<Square, number>();
    let nextId = 0;
    for (const sq of pos.board.occupied) ids.set(sq, nextId++);
    const moved = new Set<number>();
    let lastCaptureOn: Square | undefined;

    for (let i = 0; i < moves.length; i++) {
        const move = parseUci(moves[i]);
        if (!move || !("from" in move)) break;
        const legal = pos.isLegal(move);
        if (!legal) break;
        const ply = (pos.fullmoves - 1) * 2 + (pos.turn === "white" ? 0 : 1);
        const me = pos.turn;
        const them = opposite(me);
        const piece = pos.board.get(move.from)!;
        const id = ids.get(move.from)!;
        const target = pos.board.get(move.to);
        const castles =
            piece.role === "king" &&
            (Math.abs(file(move.from) - file(move.to)) > 1 ||
                target?.color === me);
        const enPassant =
            piece.role === "pawn" &&
            !target &&
            file(move.from) !== file(move.to);
        const capture = (!!target && target.color === them) || enPassant;
        const recapture = capture && lastCaptureOn === move.to;
        const wasInCheck = pos.isCheck();
        const wasThreatened = threatened(pos, move.from);
        const mine = development(pos, me);
        const theirs = development(pos, them);

        const after = pos.clone();
        after.play(move);
        const givesCheck = after.isCheck();
        const out: PrincipleNote[] = notes[i];
        const add = (
            kind: PrincipleKind,
            tone: PrincipleNote["tone"],
            text: string,
        ) => out.push({ kind, tone, text, short: SHORT[kind] });

        if (ply < OPENING_PLIES) {
            const from = makeSquare(move.from);
            const to = makeSquare(move.to);
            const first = !moved.has(id);
            // forcing moves have their own reasons: a capture or a check is judged by what it
            // wins, not by the rules of thumb about tempo
            const forcing = capture || givesCheck;

            if (castles) {
                add(
                    "castles",
                    "good",
                    "Castles: the king leaves the centre and a rook joins the game.",
                );
            } else if (piece.role === "king") {
                add(
                    "kingMoves",
                    "caution",
                    wasInCheck
                        ? "The king has to move: it can no longer castle and stays in the centre."
                        : mine.canCastle
                          ? "The king moves without castling: it gives up castling and stays in the centre."
                          : "The king walks while the position is still open.",
                );
            }

            if (
                first &&
                HOME[me][from] === piece.role &&
                (piece.role === "knight" || piece.role === "bishop")
            ) {
                if (piece.role === "knight" && (to[0] === "a" || to[0] === "h"))
                    add(
                        "rimKnight",
                        "caution",
                        "The knight goes to the edge, where it controls fewer squares (a knight on the rim is dim).",
                    );
                else
                    add(
                        "develops",
                        "good",
                        `Develops the ${NAME[piece.role]}: one more piece in play.`,
                    );
            }

            if (piece.role === "pawn" && !capture) {
                if (CENTRE.has(to))
                    add(
                        "centre",
                        "good",
                        "Puts a pawn in the centre: it takes squares from the opponent's pieces and gives room to yours.",
                    );
                else if (
                    first &&
                    (from[0] === "d" || from[0] === "e") &&
                    minorsHome(pos, me) > 0
                )
                    add(
                        "opensBishop",
                        "good",
                        "Opens a diagonal for a bishop.",
                    );
                if (from[0] === "f" && first && !mine.castled)
                    add(
                        "fPawn",
                        "caution",
                        me === "white"
                            ? "Moves the f-pawn before castling: the diagonal e1–h4 to the king opens. Some gambits do it on purpose, but watch for Qh4+ and checks on that diagonal."
                            : "Moves the f-pawn before castling: the diagonal e8–h5 to the king opens. Watch for Qh5+ and checks on that diagonal.",
                    );
                if (
                    (from[0] === "a" || from[0] === "h") &&
                    mine.minors < 3 &&
                    !attacksPiece(after, move.to)
                )
                    add(
                        "rookPawn",
                        "caution",
                        "Spends a move on a rook's pawn while pieces are still at home.",
                    );
            }

            if (
                piece.role === "queen" &&
                !capture &&
                ply < 16 &&
                mine.minors < 2
            )
                add(
                    "earlyQueen",
                    "caution",
                    "Brings the queen out early: the opponent can develop with tempo by attacking it.",
                );

            if (
                !first &&
                !forcing &&
                !castles &&
                piece.role !== "pawn" &&
                piece.role !== "king" &&
                !(piece.role === "queen" && mine.minors < 2) &&
                mine.minors < 4 &&
                !wasThreatened
            )
                add(
                    "samePiece",
                    "caution",
                    `Moves the ${NAME[piece.role]} again while other pieces wait at home: development is about tempo.`,
                );

            if (
                capture &&
                !recapture &&
                (target?.role === "pawn" || enPassant) &&
                theirs.minors - mine.minors >= 2
            )
                add(
                    "pawnGrab",
                    "caution",
                    "Takes a pawn while behind in development: the opponent gets time to attack. Count the tempi before grabbing.",
                );

            if (piece.role === "bishop") {
                const blocked =
                    me === "white"
                        ? to === "d3" && pos.board.get(parseSquare("d2")!)
                        : to === "d6" && pos.board.get(parseSquare("d7")!);
                const pawn =
                    blocked &&
                    pos.board.get(parseSquare(me === "white" ? "d2" : "d7")!);
                if (pawn && pawn.role === "pawn" && pawn.color === me)
                    add(
                        "blocksPawn",
                        "caution",
                        "The bishop stands in front of the d-pawn, which can no longer advance to free the other bishop.",
                    );
            }
        }

        // keep the ids with the pieces
        const movedId = ids.get(move.from)!;
        moved.add(movedId);
        if (castles) {
            // castling comes as the king taking its own rook (e1h1) or two squares (e1g1)
            const rookFrom =
                target?.color === me
                    ? move.to
                    : move.from -
                      file(move.from) +
                      (file(move.to) > file(move.from) ? 7 : 0);
            const rookId = ids.get(rookFrom);
            ids.delete(move.from);
            ids.delete(rookFrom);
            const king = after.board.kingOf(me)!;
            ids.set(king, movedId);
            const rookTo = king + (file(king) === 6 ? -1 : 1);
            if (rookId !== undefined) ids.set(rookTo, rookId);
        } else {
            if (enPassant) ids.delete(move.to + (me === "white" ? -8 : 8));
            ids.delete(move.from);
            ids.set(move.to, movedId);
        }
        lastCaptureOn = capture ? move.to : undefined;
        pos.play(move);
    }
    return notes;
}

/** "White: 3 of 4 minor pieces out, castled" */
export function describeDevelopment(d: SideDevelopment): string {
    const king = d.castled
        ? "castled"
        : d.canCastle
          ? "not castled yet"
          : "cannot castle";
    return `${d.minors} of 4 minor pieces out, ${king}`;
}

import { Chess } from "chessops";
import { INITIAL_FEN } from "chessops/fen";
import { describe, expect, it } from "vitest";
import { sanLineToUci } from "./chessutil";
import {
    development,
    linePrinciples,
    PrincipleKind,
    positionOf,
} from "./openingprinciples";

/** The kinds of the notes of each move of a SAN line from the start */
const kinds = (line: string): PrincipleKind[][] =>
    linePrinciples(INITIAL_FEN, sanLineToUci(Chess.default(), line)!).map(
        (notes) => notes.map((n) => n.kind),
    );

describe("opening principles", () => {
    it("praises the centre, development and castling", () => {
        const k = kinds("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O");
        expect(k[0]).toEqual(["centre"]);
        expect(k[2]).toEqual(["develops"]);
        expect(k[4]).toEqual(["develops"]);
        expect(k[6]).toEqual(["castles"]);
    });

    it("says a d- or e-pawn to the third rank opens a bishop", () => {
        expect(kinds("e3 d6")).toEqual([["opensBishop"], ["opensBishop"]]);
    });

    it("warns about an early queen", () => {
        const k = kinds("e4 e5 Qh5");
        expect(k[2]).toEqual(["earlyQueen"]);
    });

    it("does not call a queen capture early", () => {
        const k = kinds("e4 d5 exd5 Qxd5");
        expect(k[3]).toEqual([]);
    });

    it("warns about moving a piece twice, but not when it is attacked or captures", () => {
        // Nf3-g5 again, with nothing attacking the knight
        expect(kinds("e4 e5 Nf3 Nc6 Ng5")[4]).toEqual(["samePiece"]);
        // the knight on f6 is attacked by a pawn: moving it is not a tempo lost
        expect(kinds("e4 Nf6 e5 Nd5")[3]).toEqual([]);
        // a capture is judged by what it wins
        expect(kinds("e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5")[6]).not.toContain(
            "samePiece",
        );
    });

    it("warns about the f-pawn before castling", () => {
        expect(kinds("e4 e5 Nf3 f6")[3]).toEqual(["fPawn"]);
        expect(kinds("f4")[0]).toEqual(["fPawn"]);
    });

    it("warns about a knight on the rim and rook pawns", () => {
        expect(kinds("Na3")[0]).toEqual(["rimKnight"]);
        expect(kinds("e4 a6")[1]).toEqual(["rookPawn"]);
    });

    it("does not count a rook pawn that attacks a piece as wasted", () => {
        // 5.h3 attacks the knight on g4
        expect(kinds("e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3")[8]).toEqual([]);
    });

    it("warns when the king moves without castling", () => {
        expect(kinds("e4 e5 Ke2")[2]).toEqual(["kingMoves"]);
    });

    it("warns about taking a pawn while behind in development", () => {
        // Black has no piece out, White two: 3...dxe4 grabs a pawn
        expect(kinds("e4 d5 Nc3 a6 Nf3 dxe4")[5]).toEqual(["pawnGrab"]);
        // level development: no warning
        expect(kinds("e4 d5 exd5")[2]).toEqual([]);
        // a recapture is not a grab
        expect(kinds("e4 d5 Nc3 a6 Nf3 dxe4 Nxe4")[6]).toEqual([]);
    });

    it("warns about a bishop in front of the d-pawn", () => {
        expect(kinds("e4 e5 Bd3")[2]).toContain("blocksPawn");
        expect(kinds("d4 d5 e3 e6 Bd3")[4]).not.toContain("blocksPawn");
    });

    it("says nothing after the opening", () => {
        const moves = sanLineToUci(
            Chess.default(),
            "Nf3 Nf6 Ng1 Ng8 ".repeat(8).trim(),
        )!;
        const notes = linePrinciples(INITIAL_FEN, moves);
        expect(notes.slice(30).every((n) => n.length === 0)).toBe(true);
    });

    it("tracks pieces through castling (a rook moved after castling counts once)", () => {
        // after O-O the f1 rook was the h1 rook: Re1 is its first move of its own
        const k = kinds("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Re1");
        expect(k[8]).not.toContain("samePiece");
    });

    it("measures development", () => {
        const pos = positionOf(
            "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4",
        )!;
        expect(development(pos, "white")).toEqual({
            minors: 2,
            castled: true,
            canCastle: false,
        });
        expect(development(pos, "black")).toEqual({
            minors: 3,
            castled: false,
            canCastle: true,
        });
    });

    it("stops at an illegal move", () => {
        const notes = linePrinciples(INITIAL_FEN, ["e2e4", "e2e4", "g1f3"]);
        expect(notes).toEqual([[expect.anything()], [], []]);
    });
});

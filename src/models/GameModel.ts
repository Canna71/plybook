import { Move, Chess, parseSquare } from "chessops";
import { scalachessCharPair } from "chessops/compat";
import { parseFen } from "chessops/fen";
import {
    Game,
    PgnNodeData,
    Node,
    ChildNode,
    isChildNode,
    extend,
    makePgn,
    CommentShapeColor,
    CommentShape,
    Evaluation,
} from "chessops/pgn";
import { makeSan, parseSan } from "chessops/san";
import {
    PlyData,
    AnyNode,
    Initial,
    Players,
    Metadata,
    Path,
    nodeAtPathFrom,
    isMoveNode,
    Ply,
    makeGameInternal,
    EMPTY_COMMENT,
    makeComment2,
    parseComment2,
} from "./pgn";
import { DrawShape } from "chessground/draw";
import anylogger from "anylogger";
const log = anylogger("gamemodel");
// immutable ?

export class GameModel {
    mainline: PlyData[];
    moves: AnyNode;
    constructor(
        readonly initial: Initial,
        moves: AnyNode,
        readonly players: Players,
        readonly metadata: Metadata,
        readonly game: Game<PgnNodeData>,
    ) {
        this.moves = moves;
        this.mainline = Array.from(this.moves.mainline());
    }

    clone(): GameModel {
        return new GameModel(
            this.initial,
            this.moves,
            this.players,
            this.metadata,
            this.game,
        );
    }

    nodeAt = (path: Path): AnyNode | undefined =>
        nodeAtPathFrom(this.moves, path);

    dataAt = (path: Path): PlyData | Initial | undefined => {
        const node = this.nodeAt(path);
        return node ? (isMoveNode(node) ? node.data : this.initial) : undefined;
    };

    title = () =>
        this.players.white.name
            ? [
                  this.players.white.title,
                  this.players.white.name,
                  "vs",
                  this.players.black.title,
                  this.players.black.name,
              ]
                  .filter((x) => x && !!x.trim())
                  .join("_")
                  .replace(" ", "-")
            : "lichess-pgn-viewer";

    pathAtMainlinePly = (ply: Ply | "last") =>
        ply == 0
            ? Path.root
            : this.mainline[
                  Math.max(
                      0,
                      Math.min(
                          this.mainline.length - 1,
                          ply == "last" ? 9999 : ply - 1,
                      ),
                  )
              ]?.path || Path.root;

    hasPlayerName = () =>
        !!(this.players.white?.name || this.players.black?.name);

    findPgnNode = (path: Path): Node<PgnNodeData> | undefined => {
        const node = nodeAtPathFrom(this.moves, path);
        if (!node) return undefined;
        const n = this.game.moves;
        if (isChildNode(node)) {
            for (const pn of this.allPgnNodes(n)) {
                if (isChildNode(pn)) {
                    if (pn.data === node.data.pgnNode) {
                        return pn;
                    }
                }
            }
        } else {
            return n;
        }
    };

    *allPgnNodes(n: Node<PgnNodeData>): Iterable<Node<PgnNodeData>> {
        yield n;
        for (const c of n.children) {
            yield* this.allPgnNodes(c);
        }
    }

    isLegal(path: Path, move: Move): boolean {
        const pos = this.getPosition(path);
        return pos.isLegal(move);
    }

    applyMoves(path: Path, moves: Move[]): [GameModel, Path] {
        const pos = this.getPosition(path).clone();
        const pgnNode = this.findPgnNode(path);
        let node = pgnNode;
        let p = path;
        for (let i = 0; i < moves.length; i++) {
            const move = moves[i];
            const san = makeSan(pos, move);
            // Note: this is to avoid different Ids for castling moves
            const move2 = parseSan(pos, san);
            log.info("applyMoves", { move, san, pos, move2 });
            pos.play(move2!);
            const moveId = scalachessCharPair(move2!);
            p = p.append(moveId);
            // extend(node!, [{ san }]);
            const children = node!.children;
            const existing = children.find((c) => c.data.san === san);
            if (existing) {
                node = existing;
            } else {
                node = extend(node!, [{ san }]);
            }
        }
        const newGameModel = this.getNewGameModel();
        const newPath = p;
        return [newGameModel, newPath];
    }

    private getNewGameModel(): GameModel {
        // const moves = this.updateMoves();
        // return new GameModel(this.initial, moves, this.players, this.metadata, this.game);
        return makeGameInternal(this.game);
    }

    getPosition(path: Path) {
        const data = this.dataAt(path);
        const fen = data?.fen;
        const setup = parseFen(fen!).unwrap();
        const pos = Chess.fromSetup(setup).unwrap();
        return pos;
    }

    // private updateMoves(): Node<PlyData> {
    //     const start = startingPosition(this.game.headers).unwrap();
    //     const headers: Headers = new Map(Array.from(this.game.headers, ([key, value]) => [key.toLowerCase(), value]));
    //     const metadata = makeMetadata(headers);
    //     return makeMoves(start, this.game.moves, metadata);
    // }

    private changeCommentText(comment: string, text: string): string {
        const c = parseComment2(comment);
        c.text = text;

        return makeComment2(c);
    }

    updateComment(
        path: Path,
        index: number,
        comment: string,
        starting: boolean = false,
    ): GameModel {
        const pgnNode = this.findPgnNode(path);
        if (!pgnNode) return this;
        if (isChildNode(pgnNode)) {
            const comments =
                (starting
                    ? pgnNode.data.startingComments
                    : pgnNode.data.comments) || [];
            comments[index] = this.changeCommentText(comments[index], comment);
        } else {
            const comments = this.game.comments || [];
            comments[index] = this.changeCommentText(comments[index], comment);
        }
        return this.getNewGameModel();
    }

    /** `atEnd` puts the comment after the ones already there (else first). */
    insertComment(
        path: Path,
        comment: string,
        before: boolean = false,
        atEnd: boolean = false,
    ) {
        let isStarting = false;
        const originalPath = path;
        if (before) path = path.previous();
        let pgnNode = this.findPgnNode(path);
        let node = nodeAtPathFrom(this.moves, path);
        if (!pgnNode || !node) return this;
        const isVariation =
            node?.children.length > 1 &&
            !node.children[0].data.path.equals(originalPath);
        if (isVariation) {
            pgnNode = this.findPgnNode(originalPath);
            node = nodeAtPathFrom(this.moves, originalPath);
            if (before) isStarting = true;
            if (!pgnNode || !node) return this;
        }
        const shapes = isChildNode(node)
            ? node.data.shapes
            : this.initial.shapes;
        const evaluation = isChildNode(node)
            ? node.data.evaluation
            : this.initial.evaluation;
        const field = isStarting ? "startingComments" : "comments";
        if (isChildNode(pgnNode) && isChildNode(node)) {
            const comments =
                node.data[field].filter((t) => t !== EMPTY_COMMENT) || [];
            if (before || atEnd) {
                comments.push(comment);
            } else {
                comments.splice(0, 0, comment);
            }
            pgnNode.data[field] = this.mergeShapes(
                comments,
                shapes,
                true,
                evaluation,
            );
            // pgnNode.data.comments = this.insertCommentInternal(node.data.comments, comment, shapes);
        } else {
            const comments = this.game.comments || [];
            if (before || atEnd) {
                comments.push(comment);
            } else {
                comments.splice(0, 0, comment);
            }
            this.game.comments = this.mergeShapes(
                comments,
                shapes,
                true,
                evaluation,
            );
            // this.game.comments = this.insertCommentInternal(this.initial.comments, comment, shapes);
        }
        return this.getNewGameModel();
    }

    // private insertCommentInternal(comments: string[], comment:string, shapes: CommentShape[]) {
    //     const c = comments.filter(t => t !== EMPTY_COMMENT) || [];
    //     comments.splice(0, 0, comment);
    //     return this.mergeShapes(comments, shapes);
    // }

    deleteComment(path: Path, index: number, starting: boolean = false) {
        const pgnNode = this.findPgnNode(path);
        const node = nodeAtPathFrom(this.moves, path);

        if (!pgnNode || !node) return this;
        const shapes = isChildNode(node)
            ? node.data.shapes
            : this.initial.shapes;
        const evaluation = isChildNode(node)
            ? node.data.evaluation
            : this.initial.evaluation;
        if (isChildNode(pgnNode)) {
            let comments =
                pgnNode.data[starting ? "startingComments" : "comments"] || [];
            comments = this.removeCommentAtIndex(
                comments,
                index,
                shapes,
                evaluation,
            );
            pgnNode.data[starting ? "startingComments" : "comments"] = comments;
        } else {
            let comments = this.game.comments || [];
            comments = this.removeCommentAtIndex(
                comments,
                index,
                shapes,
                evaluation,
            );
            this.game.comments = comments;
        }
        return this.getNewGameModel();
    }

    // private toDrawShapes(s: CommentShape[]): DrawShape[] {
    //     return s.map(s => {
    //         const orig = makeSquare(s.from);
    //         const dest = makeSquare(s.to);
    //         const brush = s.color;
    //         return { orig, dest, brush } as DrawShape;
    //     });
    // }

    private removeCommentAtIndex(
        comments: string[],
        index: number,
        shapes: CommentShape[],
        evaluation?: Evaluation,
    ) {
        comments = this.mergeShapes(comments, [], false, evaluation);
        comments.splice(index, 1);
        comments = this.mergeShapes(comments, shapes, false, evaluation);
        return comments;
    }

    deleteFrom(path: Path) {
        const pgnNode = this.findPgnNode(path);
        if (!pgnNode) return this;
        if (isChildNode(pgnNode)) {
            const parent = this.findPgnNode(path.previous());
            if (!parent) return this;
            parent.children = parent.children.filter((c) => c !== pgnNode);
        } else {
            return this;
        }
        return this.getNewGameModel();
    }

    /** The branches on the way to `path` where its line is not the first choice: each with
     * the PGN node it leaves from and the move it takes there, nearest the root first. */
    private sideBranches(path: Path) {
        const branches: {
            parent: Node<PgnNodeData>;
            child: ChildNode<PgnNodeData>;
        }[] = [];
        for (let i = 1; i <= path.size(); i++) {
            const parent = this.findPgnNode(
                new Path(path.path.slice(0, 2 * i - 2)),
            );
            const child = this.findPgnNode(new Path(path.path.slice(0, 2 * i)));
            if (!parent || !child || !isChildNode(child)) return [];
            if (parent.children.indexOf(child) > 0)
                branches.push({ parent, child });
        }
        return branches;
    }

    /** Whether the move at `path` is in a side line, not the main line. */
    isInVariation = (path: Path) => this.sideBranches(path).length > 0;

    /** Moves the line through `path` up one level (at its nearest branch it becomes the first
     * choice), or with `toMainline` at every branch, so it becomes the main line. The paths
     * stay the same: they are made of the moves, not of their order. */
    promoteVariation(path: Path, toMainline = false): GameModel {
        const branches = this.sideBranches(path);
        if (!branches.length) return this;
        for (const { parent, child } of toMainline
            ? branches
            : branches.slice(-1)) {
            parent.children = [
                child,
                ...parent.children.filter((c) => c !== child),
            ];
        }
        return this.getNewGameModel();
    }

    public annotate(path: Path, nag: number): GameModel {
        const pgnNode = this.findPgnNode(path);
        if (!pgnNode) return this;
        if (isChildNode(pgnNode)) {
            pgnNode.data.nags = pgnNode.data.nags || [];
            if (nag > 0) {
                if (!pgnNode.data.nags.includes(nag)) {
                    pgnNode.data.nags.push(nag);
                } else {
                    pgnNode.data.nags = pgnNode.data.nags.filter(
                        (n) => n !== nag,
                    );
                }
            } else {
                pgnNode.data.nags = [];
            }
        }
        return this.getNewGameModel();
    }

    private toCommentShapes(shapes: DrawShape[]): CommentShape[] {
        return shapes.map((s) => {
            const from = parseSquare(s.orig)!;
            // a circle is a shape to its own square in PGN ([%csl]); without a dest chessops
            // took it for an arrow to a1 (square 0)
            const to = s.dest ? parseSquare(s.dest)! : from;
            const color = s.brush! as CommentShapeColor;
            return { from, to, color } as CommentShape;
        });
    }

    private mergeShapes(
        oldComments: string[] | undefined,
        shapes: CommentShape[],
        allowEmpty: boolean = false,
        evaluation?: Evaluation,
    ): string[] {
        // FIX: processing comments with already only empty comment, will discard the shapes and/or evaluation
        let comments = (oldComments || [""]).map(parseComment2);
        if (comments.length > 1) {
            comments = comments.filter((c) => c.text !== EMPTY_COMMENT);
        }
        const tc = comments.map((c, i) => {
            c.shapes = i === 0 ? shapes : [];
            c.text = i > 0 || allowEmpty ? c.text : c.text || EMPTY_COMMENT;
            c.evaluation = i === 0 ? evaluation : undefined;
            return makeComment2(c);
        });
        return tc;
    }

    public updateShapes(path: Path, shapes: DrawShape[]): GameModel {
        const pgnNode = this.findPgnNode(path);
        const node = nodeAtPathFrom(this.moves, path);
        if (!pgnNode || !node) return this;

        if (isChildNode(node) && isChildNode(pgnNode)) {
            pgnNode.data.comments = this.mergeShapes(
                pgnNode.data.comments,
                this.toCommentShapes(shapes),
                false,
                node.data.evaluation,
            );
        } else {
            this.game.comments = this.mergeShapes(
                this.game.comments,
                this.toCommentShapes(shapes),
                false,
                this.initial.evaluation,
            );
        }
        return this.getNewGameModel();
    }

    /** The time left after the move at `path` (PGN `[%clk]`), in seconds. */
    public updateClock(path: Path, seconds: number): GameModel {
        const pgnNode = this.findPgnNode(path);
        if (!pgnNode || !isChildNode(pgnNode)) return this;
        const comments = (pgnNode.data.comments ?? []).map(parseComment2);
        if (!comments.length) comments.push({ text: "", shapes: [] });
        comments[0].clock = seconds;
        // a comment with no text is kept as a placeholder, as for shapes and evaluations
        comments[0].text = comments[0].text || EMPTY_COMMENT;
        pgnNode.data.comments = comments.map((c) => makeComment2(c));
        return this.getNewGameModel();
    }

    public updateEvaluation(path: Path, evaluation: Evaluation): GameModel {
        const pgnNode = this.findPgnNode(path);
        const node = nodeAtPathFrom(this.moves, path);
        if (!pgnNode || !node) return this;
        if (isChildNode(node) && isChildNode(pgnNode)) {
            pgnNode.data.comments = this.mergeShapes(
                pgnNode.data.comments,
                node.data.shapes,
                false,
                evaluation,
            );
        } else {
            this.game.comments = this.mergeShapes(
                this.game.comments,
                this.initial.shapes,
                false,
                evaluation,
            );
        }
        return this.getNewGameModel();
    }

    public updateHeaders(headers: Map<string, string>) {
        headers.forEach((value, key) => this.game.headers.set(key, value));
        return this.getNewGameModel();
    }

    /** Sets one tag; undefined removes it. */
    public setHeader(tag: string, value: string | undefined) {
        if (value === undefined) this.game.headers.delete(tag);
        else this.game.headers.set(tag, value);
        return this.getNewGameModel();
    }

    public withStartingPosition(fen: string) {
        // the PGN tag is "SetUp"; older versions wrote a second "Setup" next to it
        this.game.headers.delete("Setup");
        const newGame = this.updateHeaders(
            new Map([
                ["FEN", fen || ""],
                ["SetUp", "1"],
            ]),
        );
        return newGame;
    }

    pgn() {
        return makePgn(this.game);
    }

    // get a header from the game
    get headers() {
        return this.game.headers;
    }

    isMate(path: Path) {
        const position = this.getPosition(path);
        return position.isCheckmate();
    }
}

# ReChess roadmap

The goal is a study app that helps a club player find better moves and understand **why** a move
is best, fed by the games they already play on chess.com and Lichess.

How this file is used:

- Each item has an ID (`P1.1`), a status box and acceptance criteria ("Done when").
  `[ ]` todo, `[~]` in progress, `[x]` done (with the branch or commit), `[-]` dropped (with why).
- One feature branch per item (`feature/<topic>`), merged into `develop`.
- Refactor only the code a feature touches, while working on it. Refactors worth noting go under
  the item as "Refactor:" lines, so the cleanup is tracked too.
- Update this file in the same branch that changes an item's status.
- Decisions that need the owner's OK are marked **Decision**. Do not start them without it.

## Principles

- **The engine calculates, words explain.** Explanations are built from engine lines and facts
  computed with chessops. An LLM may phrase them, never calculate them.
- **Network goes through Rust only.** The CSP blocks webview network access. Each online source
  is a narrow Rust command with fixed hosts and validated parameters (see `net.rs`).
- **Imported data lands as plain PGN in the Library** where possible, so it stays readable,
  editable and portable.

---

## Phase 1: learn from your own games

- [x] **P1.1 Import games from chess.com and Lichess** (`feature/online-import`)
  - Accounts (site + username) managed in Settings; "Sync" downloads games month by month into
    `Library/Online/<site>/<username>/<YYYY-MM>.pgn`.
  - Sync is incremental: past months already on disk are skipped, the latest month is refreshed.
  - Done when: adding an account and syncing creates the month files, a second sync only
    re-fetches the latest month, errors (unknown user, offline) show a toast.
  - Refactor: new `src-tauri/src/net.rs` as the single place for HTTP, with a fixed User-Agent.
  - Refactor: Settings page split into sections (`components/settings/EngineSettings`,
    `OnlineAccounts`).
  - Known limits: no progress bar during a long first sync; no cancel.
- [x] **P1.2 Whole-game review** (`feature/game-review`; owner review pending)
  - Background review of a game with the active engine: eval graph, accuracy per side,
    move classification by **win-probability loss** (Lichess formula), list of key moments.
  - Done when: a 40-move game reviews in under a minute at a modest depth, labels match
    Lichess's on a few sample games within reason, results are saved in the PGN (`[%eval]`, NAGs).
  - Refactor: classification moves out of `Review.tsx` into a pure module with tests;
    fix props destructuring in `Review.tsx`; first Vitest setup.
  - Status: implemented in `src/models/review.ts` (Lichess win %, accuracy, mate rules) and the
    Evaluation tab. Labels agree with Lichess's own on 99.8% of 4,048 moves (50 analysed
    games, same evals). Review runs the mainline only, depth 18 / 1 s per position
    (`engine.review.*`).
  - Fixed on the way: `[%eval 0.18]` without depth was not parsed, so Lichess evals were
    ignored; the standard start position gets +0.2 since exports never evaluate it.
  - Known limits: re-reviewing keeps NAGs added by an earlier review; a Maia-style (1 node)
    engine cannot review, the user must select a full-strength one.
- [x] **P1.3 Mistakes become puzzles** (`feature/mistake-puzzles`; owner review pending)
  - Blunders and mistakes from reviewed games are added to the existing spaced-repetition puzzles
    ("find the better move"), linking back to the game.
  - Done when: after a review, a "Train my mistakes" set exists and uses the current scoring.
  - Status: the Evaluation tab makes one PGN per mistake/blunder in `Library/Mistakes` (position
    before the move, engine's move as the solution, Site links the original game) and registers
    it as a puzzle (blunders weigh 400, mistakes 300). The side defaults to the player's (online
    account name or "Player"). Puzzles view: "Train my mistakes"; Next Puzzle stays in the set.
  - Known limits: only the engine's exact move is accepted (another equally good move counts as
    wrong); evals imported without a best move need Analyze Game first.
- [x] **P1.4 Auto sync and review** (optional): sync accounts on startup and review new games
  in the background.
  - Status 2026-10-27 (`feature/auto-sync`): 15 s after start, accounts not synced for 6 hours
    sync (`online/autosync.ts`, setting `online.autoSync`, on by default, switch in Settings →
    Accounts); the newest 5 new games are reviewed one by one on the explainer engine (depth
    12 or 0.3 s a position, `engine/backgroundreview.ts`, tested): evaluations and ?!/?/??
    go into the month file, as a review on the board writes them, replacing only that game
    (the file is read again just before). Today lists them under "New online games" with
    your mistakes; a click opens that game (`/game?path=…&game=N`, a new URL parameter).
    Toasts say how many games came and how many mistakes the review found.
  - Not tried with a real account here (the owner's settings have none).
- [x] **P1.5 Book moves in the review** (from Chesserly, P2.4g): moves found in the user's
  Polyglot books (Settings → Books) are marked as book moves and not graded against the
  engine, and the review says where the game left the book. Done when: a reviewed game
  shows its book moves, and their accuracy is not counted.
  - Status 2026-10-28 (`feature/book-moves`): a move is a book move while every move before
    it was and any book in the Books folder has it with a weight above 0 (`bookPlies`,
    `models/books.ts`; compared by SAN). Class `book` in `review.ts`: no ?!/?/??, not a key
    moment or a puzzle, left out of the accuracy (the volatility weights still come from the
    whole game). The Evaluation tab says "In your books until 4… Nf6, out of book with 5. h4";
    the board review and the background review (P1.4) leave book moves unmarked too. Tried in
    the dev app with a GM book: a side whose moves were all book shows "–" for accuracy.
  - Known limit: no book installed, nothing changes; with several books, one is enough.
- [~] **P1.7 A starter opening book and opening names** (owner's question, 2026-10-28): today
  book moves (P1.5), the engine's book (Play) and the Explorer's book need a Polyglot book the
  user finds and imports, and most books passed around (gm2001.bin, Performance.bin…) come
  without a license. Instead, build one from free data: a script in `tools/` that turns
  strong games of the Lichess database (CC0; e.g. both players 2200+, moves played at
  least N times, up to move 15-20) into a Polyglot book with the same keys `books.rs` reads,
  published as a release asset and offered in Settings → Books as "Download the starter book"
  (not bundled: it would grow the installer). Plus opening names from
  [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0, ECO code,
  name and position per line, a few hundred KB of TSV, small enough to bundle): the review
  and the move list say "Ruy Lopez: Morphy Defense (C78)" and the book line names the
  opening it left. Done when: a new user gets book moves and opening names without hunting
  for files, and the sources and licences are in the README.
  - Status 2026-10-28 (`feature/openings`):
    - [x] Opening names: the five TSVs bundled (`src/assets/openings`, commit recorded in its
      README), `models/openings.ts` (each line played to its position; a position is matched
      on pieces, side and castling, so transpositions are named; the most specific name on
      the way wins). All 3,865 lines parse; one position has two names (Van Geet: Nowokunski
      Gambit = King's Gambit Accepted: Mason-Keres Gambit; the first in the files wins).
      Shown in "About this position" ("E20 Nimzo-Indian Defense", also after 1.c4 Nf6 2.Nc3
      e6 3.d4 Bb4) and the review ("Opening: …", the book line names where it left the book).
    - [x] A book from games, made in the app instead of a release asset (no hosting, no
      release step, the user picks the games): Settings → Opening books → "Make a book from
      games…" reads a .pgn or .pgn.zst (`book_build`, `books.rs`): both players at a chosen
      rating or more, the first 12 moves, moves played in 5 games or more, weight 2 × wins +
      draws for the side that moved. Tested in Rust (read back with the book reader); the
      January 2013 Lichess month: 121,332 games, 9,525 rated 1800+, 3,111 moves, 48 KB.
    - [ ] A ready-made starter book (one click for a new user): needs either a hosted file (a
      GitHub release asset, made with the same code) or a download of a Lichess month from
      Settings (large: recent months are tens of GB). Waiting for the owner's choice.
    - [ ] Opening names in the move list itself (now in "About this position").
- [x] **P1.6 Accuracy by phase** (from Chesserly, P2.4g): across the reviewed games of an
  account, accuracy in the opening, middlegame and endgame (the endgame as P2.4f defines it),
  with ReChess's accuracy formula, to show where a player loses most. Done when: the Today or
  History page shows the three numbers with the number of games behind them.
  - Status 2026-10-28 (`feature/phase-accuracy`): `models/phases.ts` (the opening is moves
    1-10, the endgame `isEndgame` from P2.4f, the rest the middlegame; per game with
    `gameAccuracy(moves, keep)`, whose volatility weights still come from the whole game;
    book moves left out; a phase counts in a game from 3 of the player's moves) and
    `online/phasestats.ts` (the newest 50 reviewed games of all accounts, read from their
    month files on Today, book lookups cached by position). Today shows an "Accuracy by phase"
    card with each phase's accuracy and games, the weakest in red.
  - Not tried with real games: the owner's settings have no online account (TESTING.md).
- [ ] **P1.8 More from Lichess and chess.com** (owner's question, 2026-10-28; candidates, to
  be chosen). Today ReChess imports both sites' games (with Lichess's own evaluations and
  clocks), the Lichess explorer (personal token), tablebase and puzzle database. What else
  their public APIs and data allow:
  - [ ] **Lichess cloud evaluations** (`/api/cloud-eval`, no token): deep Stockfish lines
    for positions Lichess has already analysed, at once. Faster reviews and a second
    opinion in the Engine section; mostly openings and common positions. (The same data as
    a download, `lichess_db_eval.jsonl.zst`, 416 million positions, is too big to use.)
  - [ ] **Lichess studies** (`/api/study/by/{user}/export.pgn`; public ones with no token,
    private ones with `study:read`): bring your studies into the Library, kept in sync.
    Writing back to a study (`study:write`) could follow.
  - [ ] **Lichess puzzle history** (`/api/puzzle/activity`, `puzzle:read`): the puzzles you
    solved there count in ReChess's puzzle rating and weak themes, and are not shown again.
  - [ ] **Lichess broadcasts** (database.lichess.org, 1.26 million games of official
    over-the-board events since 2020, 744 MB in all, CC BY-SA 4.0): the best source for
    "Make a book from games" (strong games, small monthly files) and for the game database
    (P3.1). A link or a download in Settings. A book made from them stays the user's; if
    ReChess ever shipped one, it would need the attribution and share-alike terms.
  - [ ] **chess.com ratings** (Published-Data API `/pub/player/{user}/stats`, no login):
    your ratings by time control and puzzle rating on Today. chess.com has no API for
    third-party apps beyond public data: no login, no studies, no puzzles history, no
    writing. A password would add nothing, and ReChess must never ask for it.
  - [ ] **Playing on Lichess from ReChess** (Board API, `board:play`): possible, but only
    with every engine aid, explanation and tutor switched off while a game runs (Lichess's
    fair-play rules). Low priority.
  - How access works: tokens are entered in Settings and kept in the OS keychain
    (`secrets.rs`); a token is never pasted into a chat or a file. Each feature asks only for
    the scope it needs (Lichess personal tokens choose scopes when created).

- [x] **Fix: played games in History** (`feature/play-history`): saved after every move under
  the game's Timestamp, openable from History, result written at checkmate/stalemate.

## Phase 2: understand why

- [x] **P2.1 What-if mode** (`feature/what-if`; owner review pending): play a candidate move in
  analysis and see the refutation line, with the material or mate it leads to.
  - Status: a card above the engine lines judges the move just played against the engine's view
    of the position before it (review rules: lost winning chances, label, preferred move) and
    sums up where the engine line goes ("Then Nxe5 Qg5: White wins material (+1)"), counting
    material only once captures are over. Analysed positions are remembered for the session
    (deepest main line per position); review evals in the PGN are used as a fallback.
  - Known limits: the move before must have been analysed (step back once) or reviewed.
- [x] **P2.2 Show the threat** (`feature/threat`; owner review pending): what the opponent would
  do if it were their move (null-move analysis), as an arrow and a line.
  - Status: the warning-triangle button next to the analysis switch searches the position with
    the other side to move; red arrows and a sentence ("Black threatens Nxf3+ (check, takes the
    knight on f3)"). Not available in check. `src/models/threat.ts` with tests.
  - Refactor: engine lines are built from the position the engine searched (`analyzedFen`), not
    the board, so stale infos no longer produce illegal lines; props destructuring fixed.
- [x] **P2.3 Position facts** (`feature/position-facts`; owner review pending): hanging pieces,
  forks, pins, mate threats, king safety, material at the end of the PV, computed with chessops.
  Shown as short bullet points per move.
  - Status: `src/models/facts.ts` finds check, forks (king, more valuable or undefended
    targets), pins against the king and hanging pieces (undefended, or attacked by a cheaper
    piece); facts the last move created come first, marked "new"; lasting pawn facts are hidden.
    About 0.9 facts per position on 10 real games. Material at the end of the PV is in P2.1,
    mate threats in P2.2.
  - Known limits: attacks only (no exchange evaluation, no x-rays, no relative pins); no king
    safety yet; shown only while engine analysis is on.
- [x] **P2.4 Explanations in words** (its own topic; decided 2026-10-24: not tied to one paid
  provider). Facts (P2.3), threats (P2.2), what-if (P2.1) and human moves (P2.5) phrased as a
  short paragraph per move; a model never calculates.
  - [x] **P2.4a Programmatic explanation** (`feature/explanations`; owner review pending):
    templates over the computed facts and engine lines (`models/explain.ts`). Shown in the
    what-if card and for the selected key moment in the review, e.g. "Qg4 is a blunder: it gives
    away 40% of White's winning chances. It leaves the queen on g4 undefended and attacked.
    Black answers Bxg4. After Bxg4 f3: Black wins material (+9). Better was exd5."
    Known limits: from review data alone (no engine lines) only ~1 in 6 mistakes gets a
    reason beyond the verdict; static facts only (no tactics deeper than the lines played).
  - [x] **P2.4b Optional model provider** (`feature/model-explanations`, 2026-10-27):
    Settings → Explanations sets up Anthropic (default model claude-opus-5-5, any Claude
    model name; claude-haiku-5-5 suggested as far cheaper) or an OpenAI-compatible endpoint
    (Ollama, LM Studio, hosted). "Say it as a coach" under an explanation sends the computed
    text, nothing else, to `model_rephrase` (`src-tauri/src/model.rs`), which words it under a
    fixed system prompt; a rewording that names a move or square the explanation does not
    (`models/coach.ts`) is thrown away. The provider, endpoint and key are one keychain entry:
    changing the endpoint needs the key again, so a key is only ever sent where it was
    entered; endpoints are https, or http on localhost (no key needed). Anthropic requests use
    API version 2026-10-21, effort low, and server-side refusal fallbacks for models that have
    them; a refusal shows as an error. Checked in the app with a local qwen2.5:7b in Ollama.
    Not tried with a real Anthropic key.
  - [x] **P2.4c Explanations with their evidence** (owner's brief, 2026-10-27;
    `feature/explanation-contract`): research of ChessCoach, Lee et al. 2022, Queen 2026 and
    python-chess, the decision, and the contract in `docs/EXPLANATIONS.md`.
    `explainMoveFull` returns the structured result (scores for the mover, cp or mate, depth,
    replayed lines, evidence marked board / line / interpretation, limits, validation); a
    search below depth 10 judges nothing; a third repetition is said from the game's history;
    a board-only double attack is no longer called a fork; a model's wording is also refused
    when it adds a claim (fork, wins, mate…). The Engine section shows the evidence folded
    under the explanation. Review key moments and the tutor still use the text only.
  - [x] **P2.4d Evidence in review and the tutor** (owner's order 2026-10-27, first;
    `feature/evidence-everywhere`): the review's key moments and the tutor's questions use
    `explainMoveFull` with their scores (and depths) and the game's history
    (`gamePosition.positionsBefore`); the review shows the same Evidence panel
    (`ExplanationEvidence.tsx`, shared with the Engine section); the tutor's question gives no
    reason when its search was too shallow to judge (a material loss is only ever said from a
    played-out line). Checked in the app on a reviewed game; the tutor's question by hand.
  - [x] **P2.4e The engine sees the game** (second; `feature/engine-sees-game`): searches
    take a `history` option (`models/gamehistory.ts`: the game's start and moves, checked to
    lead to the position) and the UCI wrapper sends `position fen <start> moves …`. Used by
    the main analysis (also review and puzzle refutation; not threat mode, whose null move is
    no move), the review's moment lines (cache keyed by the game), the tutor's searches and the
    background review of synced games. Checked with Stockfish: after 1.e4 Nf6 2.Nc3 Ng8 3.Nb1
    Nf6 4.Nc3 Ng8 5.Nb1, the position alone gives −0.33 and c5, the game gives 0.00 and Nf6
    (the draw); in the app 5.Nb1 is called a mistake that repeats the position a third time.
    The "engine judged it without the game" note stays only for review scores, which may come
    from a review run before this.
  - [x] **P2.4f Strategic explanations, measured** (third, one idea at a time; done 2026-10-28,
    five kept and pawn breaks dropped): each a rule with
    tests and a check by hand against annotated games (`PGN_FILE` in `pnpm eval:reasons`), or
    against Stockfish's piece values where no annotated games cover it, kept only if it holds
    up, its evidence marked as interpretation. In order: the bad bishop, weak squares (holes the
    opponent can use), space, pawn breaks and the plans they open, prophylaxis beyond stopping a
    direct threat, endgame technique (king activity, the opposition). Ideas that cannot be
    supported are listed here as dropped, with why.
    - [x] The bad bishop (`feature/bad-bishop`, 2026-10-27): own pawns fixed on its colour,
      the bishop behind them with at most 3 squares; Stockfish values it below its partner in
      67-72% of puzzle positions (52-58% for fixed pawns alone), and its veto applies when piece
      values are known. Details in `docs/REASONS.md`.
    - [x] Weak squares (`feature/weak-squares`, 2026-10-27): a pawn move that leaves a hole
      (no pawn can cover the square any more), said only as a cost of a bad move. Measured
      on real games (Lichess, 2013, CC0): hole-making pawn moves are worse than the other pawn
      moves of the same position in 69-72% of balanced positions, +3 points of loss; the
      textbook d/e-file hole alone shows no signal (documented).
    - [x] Space (`feature/space`, 2026-10-28): a central pawn to the fifth rank that no enemy
      pawn attacks gains space; better than the position's other pawn moves in 60-61% of
      balanced positions (two batches), steadier than Stockfish's former space count (58-64%
      at +3 squares, nothing below). Said as an interpretation among a good move's reasons.
    - [-] Pawn breaks (`feature/pawn-breaks`, 2026-10-28): dropped as a reason. A quiet pawn
      move that attacks an enemy pawn is no better than the position's other pawn moves when
      defended (46-50% on two batches) and worse when not (39-44%, the pawn is lost): a break's
      worth is its timing and plan, which one move does not show. Saying "a pawn break" would
      imply praise the data does not support; breaks the engine likes are explained by their
      threats and lines. The measurement stays (`-t "pawn breaks"`) for a later, plan-aware try.
    - [x] Prophylaxis (`feature/prophylaxis`, 2026-10-28): the opponent's wanted move (their
      null-move line, already searched for stopped threats, when it is no threat) taken away
      by a pawn now covering its square, as h3 against …Bg4. Better than the position's other
      quiet moves in 78-79% of balanced positions (two batches of 2000). Taking it away
      otherwise (no longer legal, the piece left undefended) is worse, 32-47%, and is not said.
    - [x] Endgame technique (`feature/endgame`, 2026-10-28): in an endgame (no queens, at most
      four pieces) a king move towards the enemy pawns, or towards the centre while pieces
      remain, beats the position's other king moves in 70-78% of balanced endgames, at depth
      10 and 16; in king and pawn endgames the centre alone shows nothing at depth 16 and is
      not said. The direct opposition in pawn endgames: 57-72%, said; the distant opposition
      and "the king up the board" did less well and are not.
  - [x] **P2.4g Study Chesserly** (owner's request 2026-10-27; done 2026-10-28,
    `feature/chesserly`): found at github.com/sekhniashviligiorgi21/Chesserly, MIT. Its classes
    and accuracy, compared, are in `docs/EXPLANATIONS.md`; it explains no move in words. Four
    ideas taken as items: P2.4h, P2.4i, P1.5, P1.6; no code. Read the source code and the
    ideas behind Chesserly, a free, open-source analysis platform (game review, move
    classification from Brilliant to Blunder, accuracy, openings; Vue, FastAPI, Stockfish,
    python-chess, per its [listing](https://hunted.space/product/chesserly)). First find its
    repository (the listing links a GitHub page the search did not show) and its license. Then
    compare with ReChess: how it classifies moves (especially "Brilliant" and "Great"), how
    accuracy is computed, and whether it explains moves in words and how; report what is worth
    taking over (ideas, or code if the license allows; ReChess is GPL-3.0) in
    `docs/EXPLANATIONS.md`, with links.
  - [x] **P2.4h The only good move** (`feature/only-move`, 2026-10-28): `reasons/onlymove.ts`
    from a MultiPV 2 search on the explainer engine (`explainAlternatives`, cached), in the
    Engine section and the review's key moments: "It is the only move that keeps the balance:
    every other move gives away at least 21% of White's winning chances (the next best is
    d4)", or for a mistake "Only Ne7 kept the advantage: …". Evidence from the lines, said
    from depth 10. Fires in 7% of game positions at depth 16 (`ONLY_MOVE=1000`, 1,000
    positions: 35 advantage, 33 balance, 4 damage, 2 mate). The explainer's searches now send
    MultiPV every time (the tutor's multi-line search left it set). When the move played is the
    engine's and the second-best line gives away 10 points of winning chances or more, say
    so as evidence from the lines ("the only move that keeps the balance: the next best, Bd3,
    gives away 14%"). Not for a recapture or taking a free piece. Uses the analysis's
    MultiPV lines when there are two, else one extra search. Done when: tested on positions
    with one good move and with several, and shown in the Engine section and review.
  - [x] **P2.4i Sacrifices** (`feature/sacrifices`, 2026-10-28): `reasons/sacrifice.ts`, said
    when the opponent takes two pawns' worth or more at once, the piece taken is the one that
    moved or one not attacked before, and the line wins it back or mates. Puzzles: precision
    0.99 against the `sacrifice` tag; games, by hand: every one found (9 in 4,000 positions)
    a real sacrifice. For the move played and the better move after a mistake. Details in
    `docs/REASONS.md`. The engine's best move gives up
    material that its line wins back, or pays for with mate or a lasting edge; read from the
    line (`lineOutcome`), not a static exchange count. Measured like P2.4f (on puzzles tagged
    `sacrifice`?) before it is said; dropped with why if it does not hold up.
- [x] **P2.5 Human vs best** (`feature/human-moves`; owner review pending): Maia's most likely
  move next to the engine's best, to show traps and "natural but wrong" moves.
  - Status: a Maia profile runs next to the analysis engine (`useHumanMoves`, Lc0
    VerboseMoveStats policy from `go nodes 1`) and the panel shows "maia-1500: Nf6 33% · Bc5 21%
    · h6 13%", starring the engine's choice and warning "Trap: most players play X, which loses
    N% winning chances" (`models/human.ts`). Settings: "Human moves in analysis" (automatic,
    off, or a profile).
  - Refactor: `startEngine(profile)` shared by analysis and human moves; `info string` lines are
    a separate UCI event; UCIEngine has tests with a fake process.
  - Known limits: a trap is only detected when the natural move is among the engine's MultiPV
    lines; otherwise the panel says the engine does not rank it.
- [x] **P2.6 Candidate-move trainer** and **P2.7 Guess the move** (`feature/guess-the-move`;
  owner review pending): commit to up to 3 candidates before the reveal; track how often the
  best move was among them.
  - Status: "Guess the move" in the game toolbar opens `/guess` for the file (pick the game and
    side; the side defaults to yours). Moving a piece adds a candidate (blue arrow); Reveal shows
    the game move, the engine's best and each candidate's score and loss (UCI `searchmoves`);
    a candidate within 2 win-% points of the best counts as finding it. The score line counts
    best and game moves found. `models/guess.ts`, `engine/search.ts` with tests.
  - Known limits: scores are kept for the session only (no history of training results);
    promotion candidates are always queens.
- [x] **P2.8 Reasons in chess terms** (requested by the owner 2026-10-25; research first;
  done 2026-10-26, merged; on `feature/reasons-pins-values` 2026-10-27: pins brought up to
  the bar and named, and SF17 piece values in the positional reasons ("improves the knight:
  Stockfish's piece values put it 2.1 higher on d5 than on e3"), see `docs/REASONS.md`).
  - Status 2026-10-26: research done, report in `docs/REASONS.md` (prior work, the kinds of
    reasons and how to compute each, a measuring harness `pnpm eval:reasons` against the
    Lichess puzzle themes with a baseline, and the plan R1–R5). Building starts with R1.
  - R1 done 2026-10-26: `src/reasons/motifs.ts` (mate and named mates, double check, fork,
    pin, skewer, discovered attack, hanging piece, promotion; ranking), tested, measured on
    40,000 puzzles: all but pin meet the bar or are right where the tags miss (see the report).
    Pins stay out of explanations until they improve. Next: R2 (threats prevented/created).
  - R2 done 2026-10-26: `src/reasons/threats.ts` (what a move stops and threatens, named with
    the motifs, in words) and `src/engine/threatsearch.ts` (the two short null-move searches),
    tested, checked by hand with Stockfish on real puzzles. Next: R3 (positional reasons), or
    R4 first to show R1–R2 in the app.
  - R4 done 2026-10-26 (before R3, by the owner's choice): explanations in the Engine section
    and the review's key moments name ideas ("It stops Qxf7#", "White answers Nxf7, a fork of
    …"); a background explainer engine runs the extra searches. Next: R3.
  - Moves and squares in explanations light up on the board when hovered (owner's request).
  - R3 done 2026-10-26: `src/reasons/positional.ts` (development, castling, centre, open files,
    passed pawns, outposts, activity, the king's pawn shield, isolated pawns), tested, checked
    against annotated games; good moves say what they build, quiet bad moves what they cost.
    SF17 piece values added 2026-10-27. Next: R5 (the tutor, P2.9).
  Say *why* a move is good or bad the way a coach would: "it stops the knight from reaching
  f7", "it pins the bishop and wins it next move", "after this the back rank is weak",
  instead of "it gives away 10% of winning chances". Today's explanations (P2.4a) give the
  verdict, static facts (hanging, pinned) and the refutation line, but rarely the idea.
  - Research to do (a short report in `docs/` before building):
    - What the move *prevents*: the opponent's threat before and after it (P2.2's null-move
      search), named ("Ng5 was threatening Nxf7, forking queen and rook").
    - What it *threatens or prepares*: the engine line's next moves, read for a motif.
    - The *motif* in a line: fork, pin, skewer, discovered attack, double check, back-rank
      mate, overloaded or removed defender, deflection, decoy, trapped piece, zwischenzug,
      promotion. Small, tested detectors over the positions of the engine's lines.
    - *Positional* reasons when there's no tactic: piece activity (mobility), king safety
      (attackers near the king, open files), pawn structure (passed, isolated, doubled,
      weak squares, outposts), development, space, exchanges that favour one side.
    - The *role* of the move: defence, prophylaxis, attack, development, simplification,
      improving the worst piece.
    - Prior work to read: move-by-move commentary generation (e.g. Jhamtani et al. 2018,
      "Learning to Generate Move-by-move Commentary for Chess Games"), concept probing of
      engines (McGrath et al. 2022 on AlphaZero), how human coaches and books phrase
      reasons, and the Lichess puzzle theme vocabulary.
  - A way to measure it: the Lichess puzzle set (P3.3) tags every puzzle with its themes
    (fork, pin, skewer, backRankMate, …). Run the detectors on the puzzles' solutions and
    compare with the tags (precision/recall) before trusting them in explanations.
  - Then: templates that turn detected reasons into sentences (extending `models/explain.ts`),
    shown in the Engine section and the review; optionally a model to phrase them better
    from the structured facts (P2.4b), never to calculate.
- [x] **P2.9 Tutor mode when playing** (requested by the owner 2026-10-25; done 2026-10-26,
  merged; owner testing pending): the engine plays
  at your level and coaches during the game.
  - Strength: "as bad as needed". Pick the engine's move by a target winning chance near
    your level (from the engine's MultiPV lines), sometimes a human-like mistake (Maia's
    policy, P2.5) rather than random blunders; your level from your games and puzzle rating,
    adjusted as you play.
  - Coaching, by what the position needs:
    - an immediate real threat against you: "Watch out: your queen is attacked" (P2.2);
    - a decisively good move available: "There's something strong here", then a hint on
      request (the piece, then the square), not the move outright;
    - your move drops a lot of winning chances: "Are you sure?" with the reason (P2.8)
      and "Take it back?";
    - the engine's own deliberate mistake: a chance for you to spot it.
  - Settings: level (or automatic), how chatty the tutor is, take-backs allowed; a short
    summary after the game (best moments, the mistakes, what to train).
  - Builds on P2.1–P2.5, P2.8 for the reasons, and the Play screen (no clocks in tutor mode).
  - Status 2026-10-26 (`feature/tutor`), steps T1–T3 done:
    - T1 `models/tutor.ts` (tested): the move for your level (a loss allowance and a target
      win chance from your rating, so it eases off when winning), deliberate believable
      mistakes (10–30% loss, never a collapse), when to ask about your move (by chattiness:
      only blunders / mistakes / every slip), a move that stands out, hints in steps (the
      piece, then the square).
    - T2 `components/game/useTutor.tsx`: plays the engine's moves from 6 candidate lines on
      the background explainer engine (the normal engine stays out of the game); judges your
      move from the same search; checks your turn for a standout move and the opponent's
      threat (null move).
    - T3 Play screen: Tutor switch, your level, what it asks about; the tutor's panel with
      "Are you sure about Ba6? It leaves the bishop on a6 undefended … Black answers Nxa6 …"
      and Take it back / Keep my move, "There's something strong here" with Hint / More,
      "Watch out: White threatens …", and "I've just made a mistake. Can you find how to take
      advantage of it?". No clock in tutor games; the opponent is "Tutor" with your rating.
    - T4 done: when a game ends (a result or a resignation) the tutor's panel sums it up:
      the result, your costliest moves and what they allowed, strong moves you found or
      missed, and buttons to train those themes (a Lichess puzzle of the theme near your
      puzzle rating). "Your level: Automatic" (setting `tutor.auto`, on by default) moves the
      level up 100 after a win (or a clean draw) and down 100 after a lost game with two or
      more mistakes (600–2200). Take-backs leave no trace in the summary.
    - Done 2026-10-27 (`feature/tutor-start-level`): until a tutor game has set it, the
      automatic level starts from the Lichess puzzle rating, 300 below it in steps of 100
      (puzzle ratings run above playing strength), once 20 puzzles have been tried (setting
      `tutor.levelFrom`: default, puzzles, games).
    - Left for later: starting the level from online games, and a tutor for the opening
      (repertoire) phase.
- [~] **P2.10 Opening training: principles, traps, reasons** (owner's question, 2026-12-08:
  "train on principles not only memory, train against traps, explain the reasoning behind
  moves"). Research, 2026-12: the repertoire tools (Chessable's MoveTrainer, Chessbook,
  Listudy, ChessBase's Openings Trainer, the Lichess repertoire builders) drill lines by spaced
  repetition, and Chessbook scores lines by Lichess statistics at the user's level; the reasons
  are the course author's prose, and Listudy says itself it "can only help with memorization".
  Trap training exists as fixed courses (Chessable, Listudy studies, ChessKid videos, Chess
  Opening Blunders) that teach one side only. Lichess bloggers mined the database for where
  club players' openings go wrong. None ties a move to the principle it follows or breaks.
  - Status 2026-12-08 (`feature/opening-trainer`):
    - [x] `models/openingprinciples.ts`: the rules of thumb per move of a line, no engine:
      develops, centre pawn, opens a bishop, castles; cautions for a knight on the rim, the
      queen out early, the same piece twice (not when it was attacked, captures or checks),
      the king moving without castling, the f-pawn before castling, a rook's pawn with pieces
      at home (not when it attacks a piece), a pawn grabbed two minors behind, the bishop in
      front of the d-pawn. Tested.
    - [x] Traps (`models/traps.ts`, `models/trapdata.ts`): 19 hand-written traps (Fool's and
      Scholar's Mate, Légal, Petrov, Damiano, Caro-Kann smothered mate, QGA b5, French
      Advance, Noah's Ark, Elephant, Lasker, Englund, Siberian, Stafford, Kieninger,
      Blackburne Shilling, Mortimer, London b2, Fishing Pole), each with the bait marked, the
      safe moves, the lesson and a note per key move. `traps.eval.ts` checks them with
      Stockfish (depth 16): every bait loses 2.3 pawns or more (most lose 5+ or get mated),
      every safe move is within 0.8 of the best, every punishing move is best or still wins
      by 3+. It found six mistakes in the first draft (two wrong baits, a wrong punishing
      move, several "safe" moves that lose), all fixed.
    - [x] Opening traps screen (`/openings`, Train → Opening traps): "Avoid the trap" (the
      line plays to the bait, you find a move that doesn't fall in; the bait plays out its
      punishment) and "Spring the trap" (you find the punishing moves). Every move shows
      its note and its principles; step through the whole line when done, or open it in
      Analysis with the notes as comments. Leitner boxes per trap and side, kept in settings
      (`openings.traps`). In Analysis, "About this position" names a known trap at the bait
      position and after it, with a link to train it.
    - [ ] Traps in the user's own openings: positions of their repertoire or games where the
      most played reply at their level (Lichess explorer by rating, or Maia, P2.5) loses
      against the engine's best: their own trap list, found instead of hand-written.
    - [ ] An opening report in the game review: development, castling and tempo by move 10-12
      for both sides, and the moves that broke a principle and cost something (engine loss),
      to learn the principle from one's own games.
    - [ ] Reasons in the repertoire trainer: after each move, its principles and (with an
      engine) `explainMoveFull`; after a wrong move, what it allows.
    - [ ] The tutor in Play for the opening (P2.9's "left for later"): comments on principles
      during the first moves, and warns before a bait from the trap list.
    - Known limits: in "Avoid the trap" only the listed safe moves count (another move that
      also holds is shown as "not one of the moves known to hold", without a verdict);
      principles are rules of thumb, shown next to the line's own notes, never as a verdict.

## Phase 3: databases and imports

- [x] **P3.1 Game database** for large PGN files (TWIC, Lichess elite, Lumbra), with search by
  player, opening and position. Decided 2026-10-24: SQLite for everything, SurrealDB removed.
  - [x] **P3.1a Move storage to SQLite** (`feature/sqlite`): puzzles and history in
    `rechess.sqlite`, versioned schema, weights computed on pick (same formula, no hourly cache);
    `tools/surreal-export` + one-time import keep old data (done for the owner's data: 1 game).
    The SurrealDB-only stubs and the `/db` test page are gone; no more LLVM to build.
  - [x] **P3.1b Game database** (`feature/game-database`; owner review pending): import large
    PGN files (.pgn, .pgn.zst) from the Databases page with progress; search by player, ECO,
    result, minimum Elo and position (first 30 plies indexed by Zobrist hash, with the next
    move for the explorer); open a game, Save copies it to `Library/From databases`; "Find this
    position" button next to the analysis switch. ~14,000 games/s, ~3 KB per game on disk
    (7,641 chess.com games: 0.54 s, 22 MB; a position search 7 ms).
    Known limits: comments and variations are not kept; Chess960 games are skipped; no
    cancel during an import; .zip files must be unpacked first.
- [x] **P3.2 Lichess puzzle database** (`feature/lichess-puzzles`; owner review pending): import
  by theme and rating range into the puzzle trainer.
  - Status: Puzzles page → "Download from Lichess" (or "Import file…"), popular puzzles
    (popularity ≥ 90: 3.3 M, ~720 MB, 11 s to import) or all (6.2 M, ~1.4 GB, 21 s). Train by
    theme within ±150 of your puzzle rating (Elo, K=32, first try only, as on Lichess); "Your
    weakest themes" from your attempts, each with a Train button; picking takes ~0.1 ms.
    Puzzles play in the puzzle screen (set-up move automatic, board facing the solver).
  - Known limits: only Lichess's exact solution is accepted (Lichess also accepts any mate in
    mate-in-1 puzzles); no cancel during download.
- [x] **P3.3 Opening explorer**: own database first, Lichess explorer online.
  - [x] Own databases (`feature/explorer`; owner review pending): Explorer tab next to Moves and
    Evaluation; moves played from the current position with counts, a White/draw/Black bar and
    average Elo, click to play; the games that reached the position underneath. Transpositions
    by hash; a game counts once per move. 5 ms at the start position for 7,641 games (grows
    linearly: about 0.5 s for a million). Only the first 30 plies of each game are indexed.
  - [x] Lichess explorer (`feature/secrets`; owner review pending): "Lichess: masters" and
    "Lichess: online games" in the Explorer's source list. Its API needs the user's personal
    Lichess token (401 without one since 2025-26), saved in Settings and kept by S.1.
- [x] **P3.4 Opening books** (`feature/opening-books`; owner review pending): Polyglot `.bin`
  support in analysis and as engine-play book. Settings → Opening books imports books into
  `<AppLocalData>/Books` (none shipped: licensing); each book is a source in the Explorer tab
  (moves with their weight share, click to play); Playing Settings → Opening book makes the
  engine play a weighted-random book move while the position is in the book. `books.rs` reads
  books with a binary search on disk (Polyglot keys = shakmaty Zobrist64; castling stored as
  king-takes-rook); checked on python-chess's performance.bin.
- [x] **P3.5 Endgame tablebase** lookups (`feature/tablebase`; owner review pending): with 7
  pieces or fewer, the analysis shows the exact result ("White wins: mate in 11", draws under
  the 50-move rule explained) and every move coloured win / draw / loss for the side playing it,
  click to play. Lichess tablebase (Syzygy, free, no token), cached per position; needs the
  network. `models/tablebase.ts` with tests.
- [x] **P3.6 Repertoire builder and trainer** (`feature/repertoire`; owner review pending):
  spaced repetition over your own lines (Chessable-style), fed from PGN.
  - Status: any Library PGN (all its games/chapters, with variations) becomes a repertoire via
    "Repertoire for White/Black" in its toolbar. Every position where it is your move is a card
    (any repertoire move there counts); Leitner boxes 1, 3, 7, 14, 30, 90 days, a mistake goes
    back to box 1. Training goes line by line: opponent moves play themselves, new moves are
    shown with an arrow, a wrong move shows the right one; lines with most due cards first.
    Repertoires page lists due/new counts. `models/repertoire.ts`, `repertoire.rs` with tests.
  - Known limits: cards are keyed by file path (renaming the file restarts its training); the
    editor is the normal game editor (no dedicated "add move to repertoire" mode yet).

## Phase 4: recognize positions

- [x] **P4.1 Paste a screenshot** (`feature/scan-position`; confirmed by the owner): Cmd+V or an
  image file → FEN → board editor for correction.
  - Status: fenshot 0.1.5 (MIT, CNN tile classifier, 1.3 MB) under onnxruntime-web 1.26,
    entirely local and single-threaded. Pasting an image anywhere outside a text field opens
    "Scan position"; the read lands in the board editor with warnings when unsure or illegal;
    then Analyze, Play from here or Find in databases. Boards seen from Black are turned round;
    the side at the bottom moves by default. Tested end to end on two real images (a diagram,
    a Lichess screenshot from Black's side) with the real model.
  - CSP: added `script-src 'self' 'wasm-unsafe-eval'` (WebAssembly) and `blob:` images.
  - Known limits: 2D boards only (no photos of real boards, no 3D sets).
- [x] **P4.1b Scan from screen** (`feature/screen-capture`; confirmed by the owner): "Capture from
  screen" on the Scan page; drag a rectangle over any board on screen (any app or website) and it
  opens recognized. macOS: the system region capture (`screencapture -i`) while ReChess hides;
  checks the Screen Recording permission first and explains how to grant it. Windows: later
  (Win+Shift+S and paste meanwhile). macOS keeps the permission only for signed builds
  (`pnpm build:mac`, see README); ad-hoc builds are new apps to it after every rebuild.
- [x] **P4.2 FEN / PGN from pasted text** (`feature/paste-text`; owner review pending): pasted
  anywhere outside a text field, a FEN (or a bare board) opens in analysis, a PGN (one or many
  games) opens in analysis with Save copying it to `Library/Pasted`, and a Lichess game link
  downloads that game (with clocks and evals when analysed). `src/paste/` with tests.
  chess.com game links are not supported (no public single-game API).
- [x] **P4.3 Books and PDFs** (`feature/scan-book`; owner review pending): detect diagrams on
  pages and batch-convert them into a puzzle collection.
  - Status: Scan → "Scan a whole book…": a PDF (pdf.js 6, rendered in the webview) or page
    images, a page range, then every diagram per page: square blobs of ink are found first and
    each is read on its own, scaled to ~520 px (fenshot's line search alone pairs one board's
    columns with another's rows on multi-diagram pages). Review cards (thumbnail, page,
    warnings, whose move, include); Save writes `Library/Scanned/<book>/pNNN-i.pgn`, optionally
    solved by the engine (best move) and registered as puzzles; "Train these puzzles".
  - Checked end to end in Node (pdf.js + @napi-rs/canvas + the real model) on generated A4
    PDFs: flat-coloured diagrams read at any render size 1400–2800 px; finely hatched
    diagrams only near their native size, so pages render at 2000 px with a fallback read at
    the rendered size.
  - Known limits: the side to move is a guess (the side at the bottom); the engine solution is
    one move; very ornate or 3D diagrams are not read.
- [x] **P4.4 Read PDFs in the app** (`feature/pdf-reader`; owner review pending; requested
  2026-10-25): keep chess PDFs in the Library and read them in a viewer.
  - Status: "Add PDF…" in a Library folder copies a PDF in; PDFs are listed (and in the
    sidebar tree) and open in `/reader`: pages render as they scroll into view (sharp on
    retina, dropped when far away), page number / previous / next, zoom, "Find in the book"
    (pages whose text matches), the last page read is remembered per book. Diagrams on visible
    pages are found in the background (one page at a time) and outlined (dashed when unsure);
    a click shows the position beside the page with whose move, Analyze, Play from here, Find
    in databases and Edit (the board editor now takes `?fen=`).
  - Known limits: scanned (image-only) PDFs have no text to find; pages are assumed to share
    the first page's shape for the placeholders.
  - Fix (`fix/book-diagrams`; confirmed by the owner 2026-10-25): framed book diagrams were
    missed or outlined a few pixels off with misread pieces; the board is now also taken from
    inside its frame. How recognition works and what to improve: `docs/SCANNING.md`.
  - Follow-ups (requested 2026-10-25):
    - [x] **P4.4a Remember the reading position** (`feature/reader-position`; owner review
      pending): the page, how far down it the view starts and the zoom, per book, in the
      `reader.places` setting (older `reader.pages` entries are still honoured). Zooming and
      resizing the window keep the same place at the top instead of jumping.
    - [x] **P4.4b Select text** (`feature/reader-text`; owner review pending): pdf.js's text
      layer (invisible, selectable text) over each visible page; Cmd/Ctrl+C copies. It scales
      with the page through `--total-scale-factor`, so zooming needs no redraw. Scanned
      (image-only) PDFs have no text to select.
    - [x] **P4.4d Edit the PGN associated with a position** (`feature/reader-notes`, reworked
      in `feature/reader-side-notes` after owner feedback 2026-10-25: notes beside the book,
      in the PGN editor): clicking a diagram opens its notes in the reader's side panel, in
      the same editor as PGN files (`GameManager` with `compact`: board above the moves). The
      notes are the diagram's own PGN (`Library/Scanned/<book>/pNNN-i.pgn`, the same file
      "Scan a whole book" writes), saved automatically once something is added; until then
      the side to move can be changed. Diagrams with notes get a corner mark. The app leaves
      the book only for Analyze (the notes file once there is one), Play from here, Find in
      databases and Edit. Known limits: notes are matched by page and diagram order on the
      page, so recognition that finds an extra diagram on a page shifts the numbering; a
      misread (illegal) position gets no notes until corrected.
    - [x] **P4.4c Copy text into annotations** (same branches): "Add selected text as a
      comment" adds the last text selected on the pages as a comment on the move shown in
      the notes, on one line (line-end hyphenation undone) with "(p. N)".
    - [x] **P4.4e Positions and moves from the text** — **needs work** (owner, 2026-10-25:
      "From the text" looks right so far, more testing to come) (`feature/reader-side-notes`;
      `src/models/booktext.ts` with tests): the side to move comes from the
      caption under the diagram ("White to play", "Black wins") or the first move number in
      the text below ("12...Nf6" → Black), falling back to the side at the bottom. Moves in
      the text below the diagram that can be played from it are shown ("From the text: 4.c3
      Nf6 5.d4") with "Add these moves"; "Add selected moves" plays a selected move sequence
      from the move shown in the notes (or from the diagram). SAN with figurines, castling
      with zeros, evaluation signs; bracketed side lines are left out; words between moves
      end a line, so squares in sentences aren't taken for moves. A selection shows what it
      would add as moves ("As moves: …", from the move shown in the notes) before "Add as
      moves" / "Add as a comment". Known limits: the "text below" is the diagram's column
      down to 30% of the page, so text continuing on the next column or page is not read.
    - [ ] **P4.4f Read piece icons in the text** (future improvement, owner 2026-10-25: "move
      reading has difficulties with icons"). Books print pieces with chess-font figurines,
      which reach the PDF's text as arbitrary characters, or not at all. Today a move after
      an unreadable symbol ("f3") is tried as each piece, the same symbol standing for
      the same piece throughout a line, and the reading that plays longest wins (ties stop
      the line). A dropped symbol can't be told from a pawn move ("2 Nf3" read as "2 f3").
      Ideas: learn each book's font mapping (the font name and glyph codes from pdf.js's text
      content, or confirm it once with the user); read the glyphs' shapes with the tile
      model; prefer the piece reading when a pawn move "fits" but breaks the line later.

## Integrations

- [x] **I.1 YouTube** (`feature/youtube`; owner review pending): attach a video with a timestamp
  to a position (PGN comment), play it in an embedded player. The YouTube button in the editor
  toolbar takes a link and a start time and adds `https://youtu.be/ID?t=123` as a comment on
  the move shown (a plain link, readable in any PGN tool). Any YouTube link in a comment, also
  in imported PGNs, shows as a "▶ 2:03" chip; a click plays it in a floating player
  (youtube-nocookie.com embed; CSP `frame-src https://www.youtube-nocookie.com` only) that
  stays open while you move through the game. "Open in browser" (Rust `open_youtube`, which
  builds the URL from a checked video id) is the fallback: YouTube may refuse to play embedded
  in an app not served over http(s) (macOS Tauri's `tauri://`). `models/youtube.ts` (tested),
  `components/video/`.
- [-] **I.2 Chessable**: no public API; courses only export to chess.com. Covered by P3.6 with
  PGNs the user owns.
- [ ] **I.3 "Open in ReChess" from the browser** (decided 2026-10-24: later): register a
  `rechess://` link (Tauri deep-link plugin) such as `rechess://analyze?fen=…`, plus a bookmarklet
  that reads the position Lichess / chess.com already keep as text in the page, so no image
  recognition is needed there.
- [-] **I.4 In-app web browser** for scanning boards: an external page cannot be given the app's
  access, most boards are drawn from page elements rather than images, and it would be a
  second-rate browser. Covered by P4.1b (scan from screen) and I.3.

- [x] **I.5 Chess sites in the app** (owner's request 2026-10-29, Chessable first; done the same
  day on `feature/sites`: `src-tauri/src/sites.rs`, `Views/Sites.tsx`, `models/sites.ts`,
  `components/shell/useSites.tsx`; the copy offer checked in the dev app with the Lichess
  window open; downloads and logins need a hand, TESTING.md): chess.com,
  Lichess and Chessable (and the user's bookmarks) in a ReChess window, and what the user takes
  from them saved to the Library. Unlike I.4 this is a browser for the user's own sites, not
  for scanning.
  - A site window: `WebviewWindow` on the https page, with no app permissions (capabilities are
    for the main window only, and remote pages get no IPC), its own login. Some sign-ins
    (Google) refuse embedded browsers; e-mail and password works.
  - Downloads: a PGN downloaded in the site window (a site's own export button: Chessable's
    export, chess.com's and Lichess's PGN downloads) is saved to `Library/Downloads` and
    announced in the app; other downloads go where they would.
  - Copy to Library: while a site window is open, a PGN, a move list or a FEN copied anywhere
    is offered as "Add to Library" (saved in `Library/Clipped`, a bare move list with an Event
    tag) or "Open". The clipboard is read by a Rust command that answers only while the site
    window is open (`site_clipboard`); the webview has no clipboard permission.
  - Bookmarks: any https page, in Settings (`sites.bookmarks`), shown after the three sites.
  - **Chessable, decided 2026-10-29**: its export (`/export?dl=1&bid=…&oid=…`, shown on
    variations marked exportable) covers only the courses the user made; purchased courses are
    not exportable, by Chessable's choice (against piracy, per its support). ReChess uses the
    official export through the site window, and does not read purchased courses out of
    Chessable's private JSON with the user's session: that would get around a publisher's
    protection of paid content. Its terms could not be read (the page needs JavaScript).
  - [x] **Pasted lessons** (`feature/chessable-json`, `src/paste/chessable.ts`): a lesson's
    JSON (`{"lesson": {"moves": [...]}}`) that the user has and pastes (⌘V) opens in Analysis
    as one game, and is offered for the Library while a site window is open. It keeps the
    start position (odds games, diagrams), comments (SAN markers and HTML removed), circles
    and arrows (`[%csl]`/`[%cal]`), move annotations (`$n`) and the result. Each move is checked,
    and the game stops at the first illegal one with a toast that names it. Nothing is fetched:
    the converter reads only what is pasted.

## Shared foundations

- [x] **S.1 Secret storage** (`feature/secrets`; owner review pending) for the Lichess token
  (P3.3) and model API keys (P2.4b): `secrets.rs` keeps them in the OS keychain (macOS Keychain,
  Windows Credential Manager, `keyring` 3.6). The webview can save, delete and ask whether one is
  set, never read one; Rust adds them to requests. Only named secrets (`lichess_token`; add the
  model key with P2.4b). Unsigned builds may get one keychain prompt per build.

## Other

- [x] **O.1 Eval graph** in analysis: done with P1.2, the clickable graph in the Evaluation
  tab (from the review's or the PGN's `[%eval]`).
- [x] **O.2 Keyboard-driven analysis** (`feature/keyboard`; owner review pending): ← → (or
  K J) previous/next move, ↑/Home start, ↓/End end of the line shown, Shift+↑/↓ previous/next
  variation, F flip the board (as the Flip Board button, saved in the PGN's `Orientation`;
  only the view while playing or in a puzzle), L engine on/off, X threat,
  Space play the engine's best move, ? the shortcuts dialog. Keys typed in text fields and
  keys with Cmd/Ctrl/Alt are left alone; moving through the game is off while playing the
  engine or solving a puzzle. In the PDF reader the notes take keys only after a click inside
  them. `models/shortcuts.ts` (tested) + `components/game/useShortcuts.tsx`.
- [x] **O.3 Arrows and highlights** saved to PGN (`[%cal]`, `[%csl]`): already done; shapes
  drawn on the board (right-drag) are stored on the move (`GameModel.updateShapes`).
- [x] **O.4 Clocks** and time controls when playing (`feature/clocks`; owner review pending):
  "Time control" on the Play page (no clock, 1+0, 3+2, 5+3, 10+5, 15+10, 30+20; setting
  `engine.playing.timeControl`) applies to the next game. Both clocks show above and below
  the board (the running one highlighted, red under ten seconds); Fischer increment; a flag
  fall ends the game (a draw if the other side cannot mate). The engine plays on its clock
  (`go wtime btime winc binc` instead of depth/movetime). The PGN gets `[TimeControl]` and
  `[%clk]` on every move, so History keeps the times. `models/clock.ts` (tested),
  `components/game/useGameClock.tsx`. Not yet: pausing, different times per side, the
  playing strength's own time limits (Maia/single-node profiles answer instantly anyway).
- [x] **O.5 Board image / GIF export** (`feature/board-export`; owner review pending): three
  buttons next to Flip Board: copy the board as an image, save it as a PNG (800 px), save the
  line shown as an animated GIF (400 px, a move a second, from the start through the move
  shown and on to the end of its line). Drawn on a canvas with the board and piece theme in
  use (read from a hidden board), last move highlighted. Files are written by a Rust command
  (`export.rs`, `export_save`) that opens the save dialog itself and takes the bytes raw, so
  the webview's fs scope stays as it is. `gifenc` (MIT) encodes GIFs. Pure parts tested
  (`models/boardframes.ts`, `export.rs`). Not yet: arrows/circles and coordinates on the
  image, choosing the GIF's size and speed.
- [x] **O.6 Backups** of Library and database (`feature/backups`; owner review pending;
  auto-update moved to the end of the roadmap, X.1, on 2026-10-25). Settings → Backups:
  "Back up now…" (a zip where you choose, PDFs and opening books included), "Restore from a
  backup…", "Open the Backups folder", and an automatic backup once a day (on by default,
  30 s after start, `<AppLocalData>/Backups/auto-*.zip`, the last seven kept, no PDFs or
  books). A backup has the Library, Themes and History folders, settings.json, and the
  user's own tables (puzzles, history, puzzle_attempts, repertoires, repertoire_cards) as a
  small SQLite file; imported game databases, the position index and the Lichess puzzle set
  are left out (re-importable, and large). Engines are never in a backup: `engines.json`
  names executables the app may run. Restoring backs up the current data first
  (`before-restore-*.zip`), replaces the tables, and copies the files over (files not in the
  backup are kept). Zip entries are confined to the known folders (no path escapes).
  `src-tauri/src/backup.rs` with tests, `components/settings/Backups.tsx`.
- [x] **O.7 CI** (`feature/rust-ci`): a `rust` job on macOS and Windows runs `cargo fmt
  --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test` (cached with
  rust-cache; the frontend is built first because Tauri embeds `dist`). Checked locally on
  macOS; Windows is confirmed by the first CI run. (Vitest runs in CI since P1.2.)
- [~] **O.8 Board vision** (requested 2026-12-12: a coordinates trainer like chess.com's, but
  on parts of the board and with longer sessions). Done (`feature/vision-trainer`; owner
  review pending): **Board vision** under Train (`/vision`). Three exercises: find a named
  square (click it), name a highlighted one (type file and rank, or buttons), and say a
  square's colour with the board covered (L/D). Squares: whole board, centre c3–f6, either
  wing, either half, the two long diagonals, the edges, or chosen files × ranks. Lengths:
  30 s / 1 / 2 / 5 min (score: right answers), 20 / 50 / 100 squares (score: time plus 2 s a
  miss), or no limit. Board from White, Black or either at random; coordinates hidden unless
  turned on. Best score per exercise, squares, length and side (`vision.best`); per-square
  stats per exercise (`vision.stats`) drive "more of the squares I miss or answer slowly"
  (weights in `squareWeights`) and the end board (missed red, slow yellow).
  `models/vision.ts` (tested), `Views/Vision.tsx`. Not yet: naming moves (chess.com's "Moves"
  mode: a piece's move shown, typed in SAN), a history of sessions over time.

## Known refactor targets (do them when touching the code)

- [x] Split `GameManager.tsx` (`feature/split-gamemanager`, 2026-10-27): puzzle mode in
  `usePuzzle`, the board config in `boardConfig.ts`, moves and promotion in `useMoveInput`,
  the parent API in `gameApi.ts`, the board column in `BoardArea.tsx`; GameManager keeps
  the state, the PGN sync, the engine, clock and tutor wiring (1117 → 675 lines).
- [x] `useChessEngine` as an explicit state machine (`feature/engine-state-machine`,
  2026-10-27): `engine/enginetask.ts` decides the one task (idle, review, refutation,
  threat, analysis, play) and its search, with tests; a bestmove is handled by the task its
  search was started for, so an engine move that arrives after the game stopped or the
  position changed is dropped.
- [x] Typed settings schema (`feature/typed-settings`, 2026-10-27): `getSettingValue` and
  `setSettingValue` take only paths of `AppSettings` and return or take that path's type
  (`SettingPath`, `SettingValue` in settings.ts); the casts at call sites are gone. Four keys
  in use were missing from the interface (`engine.threads`, the two movetimes,
  `layout.panel`); their defaults are now in DEFAULT, which fixes the move-time sliders
  showing 1 s on a fresh install while the engine used 10 s.
- [x] Split `components/common/utils.tsx` (`feature/split-utils`, 2026-10-27): chess helpers
  in `models/chessutil.ts` and formatting in `models/format.ts` (both tested), the board's
  base config and shapes in `common/boardShapes.ts`, the position shown in
  `game/gamePosition.ts`, loading a game in `game/gameInit.ts`, `useSplitter`, `editing.ts`
  (paste, select all), `figurines.tsx`, and `useFenTooltip` beside `useTooltip`. Unused
  helpers dropped (`toDests`, `toOrientation`).
- [x] Delete dead code listed in CLAUDE.md (already gone: `Views/obsoleted`, `GameEditView`,
  `components/Analysis.tsx`, `FENcoder.ts`, the Rust `greet`; checked 2026-10-27).

## UX overhaul (requested 2026-10-24, after the feature work above)

- [x] **U.1 UI overhaul for a better user experience** (steps 1–8 done and merged by
  2026-10-26, plan and log in `docs/UX.md`; still open: splitting `GameManager.tsx`, a contrast
  pass on the newest screens). Many features were added quickly, each
  in its own corner; this pass makes the app feel like one product. Proposed scope, to agree on
  before starting (a short design doc with mock-ups first):
  - **Information architecture**: a home/dashboard with what to do today (repertoire reviews
    due, mistakes to train, new synced games to review), and a sidebar grouped by purpose
    (Play · Train · Study · Games) instead of one flat list.
  - **One analysis screen**: engine lines, what-if, threats, facts, human moves and explorer
    as coherent, collapsible panels with sensible defaults, instead of stacked boxes.
  - **Consistency**: one design for toolbars, buttons, forms, empty states, loading and errors;
    toasts styled (also in builds); dark and light themes checked.
  - **Board**: responsive sizing everywhere (several pages size it by hand), drag-and-drop and
    click-to-move everywhere, move/arrow animations, sound settings.
  - **Resizable panels** (requested 2026-10-25): drag the dividers between panels (e.g. the
    PDF reader's pages and notes, board and moves) and remember the sizes per screen. The game
    editor's `useSplitter`/`VDivider` is a starting point.
  - **Discoverability**: onboarding for first start (engine setup, sync an account, import
    puzzles), tooltips/shortcuts help (with O.2), clear naming (e.g. "studies" vs files).
  - **Accessibility**: keyboard navigation, focus states, contrast, screen-reader labels.
  - **Cleanup on the way**: split `GameManager.tsx`, the old `Views/obsoleted` pages, unused
    routes and dead code.
- [x] **U.2 Drawing on the board with a touchpad** (owner's request 2026-10-28: right-click
  takes two fingers). A pen mode (a button by the board, or `D`): a one-finger drag draws an
  arrow, a tap a circle, moves wait until it is off; a small bar with the four colours (the
  choice kept), undo the last shape, clear the position's shapes. Shift + drag / click keeps
  working as a shortcut (chessground's own), and the four colours get keyboard modifiers
  without the right button. Shapes are saved as today (`[%cal]`, `[%csl]`, O.3).
  - Status 2026-10-28 (`feature/draw-mode`): the drawing bar in the bottom player's row
    (`DrawBar.tsx`: pen, colours, undo, clear; the colour in `themes.pen`), `D` in the
    shortcuts, and `common/chessboard.tsx` starting chessground's own drawing on a plain
    press in pen mode, or on Shift + press with Shift green, + Option blue, + Cmd red, + both
    yellow (`models/drawing.ts`). Not while playing the engine. Checked in the dev app with
    the driver's new `draw` command (arrows, circles, colours, undo, clear).
  - Fixed on the way: a circle was saved as an arrow to a1 (`[%cal Gc5a1]`): chessops writes
    a circle as a shape to its own square, ReChess passed none (square 0). Circles drawn by
    right-click before this were saved wrongly too; they show as arrows to a1 in old files.
  - Known limit: undo removes the last arrow first, then circles (PGN keeps circles and
    arrows apart, not the order they were drawn).
- [x] **U.3 Board and piece customization** (owner's request 2026-10-28; done 2026-10-29):
  - [x] Board colours: light and dark squares picked freely, plus presets; the board drawn by the
    app (no image, no licence question). Done 2026-10-29 (`feature/board-themes`):
    `models/boardtheme.ts` draws the board as an SVG from two colours and a highlight (last
    move, selected square, move dots; the coordinates in the other square colour); 11 presets
    (Classic, Blue, Green, Olive, Grey, Purple, Ice, Coral, Sand, Night, High contrast) next to
    the old Bluish and Brown, and "Custom colours" with three pickers in Settings →
    Appearance, starting from the preset chosen before (`themes.boardColours`). Colours from
    the settings file are checked before they reach the CSS.
  - [x] Textures (wood, marble, maple…): only images whose licence allows shipping them with a
    GPL app are bundled (each checked, listed in the README); others can be imported. Done
    2026-10-29 (`feature/board-textures`): 18 of Lichess's textures (AGPLv3+, credited in
    `public/boards/README.md`), in a "Textures" group of the Board menu (`texture:wood`…);
    each one's square colours measured on the image for the coordinates.
  - [x] Highlight colours (last move, check, selected square, arrows) and the coordinates' style.
    Done 2026-10-29: "Highlights: the board's own / my colour" over any board, also the old
    Bluish and Brown (`themes.highlight`), and "Coordinates: along the edges / on every square
    / none" for every board (`themes.coordinates`, applied in `common/chessboard.tsx`). Not
    done: the check stays red, and the arrows keep their PGN colours.
  - Known limit: in Settings' small preview board the edge coordinates are cut by its frame;
    the real boards show them right.
  - [x] More piece sets from Lichess's (about 40): each licence checked; non-commercial ones
    (CC BY-NC) only as optional downloads the user chooses, never bundled. Done 2026-10-29:
    14 sets added (MIT, Apache, GPL, AGPL, CC BY, CC BY-SA, CC0; list and licences in
    `src/assets/styles/pieces/README.md`), made with `tools/piece-css.mjs`; the app now lists
    every folder there (`import.meta.glob`) instead of naming each set.
  - [x] **Owner's decision** (2026-10-29): of the 18 sets shipped before, the 5 non-commercial
    ones (alpha, cardinal, fresca, staunty, tatiana) stay, ReChess being free; the 6
    "freeware" ones with no right to redistribute (cases, motif, pirat, regular, smart,
    traveller) leave the app and are downloaded on the user's request from sharechess
    (`feature/own-pieces`). A setting naming one of them shows Merida until it is downloaded.
  - [x] Your own pieces: a folder of 12 images named wK, wQ… (SVG or PNG) imported as a set.
    Done 2026-10-29 (`src-tauri/src/pieces.rs`): Settings → Appearance → More piece sets →
    "Add your own set…" (Lichess's names wK.svg or sharechess's kw.svg, SVG, PNG or WebP),
    sets kept in `<AppLocalData>/Themes/pieces` (in backups) and read through a command (no
    wider webview access), removable; a set that cannot be loaded falls back to Merida.
- [x] **U.4 App themes** (owner's request 2026-10-28): presets beyond light and dark (paper,
  high contrast, a Lichess-like dark), an accent colour, custom themes as a small file of
  `--rc-*` token values, theme packs (board + pieces + app colours together), and a live
  preview in Settings → Appearance.
  - Done 2026-10-29 (`feature/app-themes`), `models/uitheme.ts`: six presets (Paper, Forest,
    Club dark, Midnight, High contrast light and dark), each a light or dark base and a few of
    Bulma's variables, written under `:root[data-theme=…]` so they win over Bulma's own; an
    accent colour over any theme (Bulma's primary, with white or black text on it by its
    lightness); each preset suggests a board and pieces, offered by a "Use its board and
    pieces too" button (the pack), never forced; custom themes imported from a JSON file
    (`{"name", "mode", "vars": {"--bulma-…": …}}`) and the theme in use exported to one (a
    "json" kind for `export_save`). Only `--bulma-*` / `--rc-*` names with plain values reach
    the CSS. The preview is the app itself: changes apply at once.
  - Not checked by hand: import and export (file dialogs the dev driver cannot use).

- [x] **U.5 Help for users** (found missing 2026-10-29; done 2026-10-30 on `feature/help`):
  - `docs/GUIDE.md`: one section per screen, plus getting started, shortcuts and where data is
    kept. Each section carries a `<!-- help: <screen id> -->` line, and a test checks that every
    sidebar screen has one and that the guide's links lead somewhere.
  - The Help screen (`Views/Help.tsx`, `models/guide.ts`): the same text bundled, so it works
    offline, with contents and search. It is in the sidebar and ⌘K. Images are left out in the
    app; web links open in the site window.
  - Ways in: "?" in every screen header (`PageHeader`), F1 or ⌘? from anywhere (to the current
    screen's section), and a link in the shortcuts dialog. The README links to the guide.
  - Left: screenshots per screen. The two existing ones are used, because new ones would show
    the owner's own games and files.

## Owner feedback (2026-10-30)

Fixes and requests from using the app, in the order given. IDs are `F.n`.

- [x] **F.1 Rename the app to Plybook** (named by the owner 2026-10-31; `feature/plybook`; the
  owner renames the repository and folder later):
  - Renamed: `productName` and the window title, the app's texts and dialogs, backup file
    names, the Annotator of made PGNs, the site window's title, the web user agent, and the
    docs. Past entries in this roadmap keep the old name.
  - Kept (CLAUDE.md, Gotchas): the bundle identifier, so every user's data stays where it is,
    and the keychain service, the database file, the backup manifest (old backups restore),
    crate and package names, and the GitHub URLs.
  - When the repository is renamed: the URLs in the README, `net.rs`'s user agent and the
    updater feed in `tauri.conf.json`.
  - The packaged app is now `Plybook.app`. On Windows the installer's upgrade code follows the
    product name. Nothing has been released yet, so no installed copy is left behind.
- [~] **F.2 Evaluate Apple Intelligence on the Mac** ("Siri AI") as an explanation model
  (P2.4b). Evaluated 2026-10-31 (`feature/apple-model-eval`, `tools/fm-eval/main.swift`);
  **not built, waiting for the owner's decision**.
  - **What it is:** Apple's on-device Foundation Models framework (macOS 26+, Apple silicon,
    Apple Intelligence on). It is free, offline, needs no key, and nothing leaves the Mac.
    Windows and older Macs don't have it, so it would be one more provider beside Anthropic
    and OpenAI-compatible, never the only one.
  - **How it would be reached:** a Swift API, so from Rust either the third-party
    `foundation-models` crate (Swift behind a C interface) or a small Swift bridge of our own.
    macOS 27 also has `/usr/bin/fm`, but it needs a licence accepted with `sudo fm license`
    for every user of the Mac, so it is not something the app should depend on.
  - **Measured** on this Mac (macOS 27.0.1): available, about 1.5 s per explanation. Four
    explanations in the app's style (an endgame plan, a blunder with the better move, a fork,
    prophylaxis), with the app's own system prompt:
    - Default sampling: 2 of 4 changed the chess. In the blunder, "the queen is lost" became
      Black losing the queen; in the prophylaxis, "h3 stops Bg4" became "keeps the Bg4 from
      going to f3".
    - Greedy decoding: 1 of 4. The prophylaxis was right, the blunder still flipped who loses
      the queen.
    - The others were fine, if flatter ("forks" became "hits both", "the only good move"
      became "the best shot").
  - **Why it matters:** the rewording check (EXPLANATIONS.md) drops added moves, squares and
    claims, but not a changed meaning. These errors use only words already in the text, so
    they would reach the user.
  - **Options for the owner:** (a) don't add it; Anthropic or a larger local model via Ollama
    keep doing it well. (b) Add it as an opt-in "Apple (on this Mac), experimental"
    provider with greedy decoding and a note that it can misword. (c) Re-run the script when
    Apple updates the model, and decide then.
- [x] **F.3 Where a pasted PGN goes** (`feature/save-folder`, 2026-10-31):
  - Before: Save put a pasted game in `Library/Pasted` and a database game in
    `Library/From databases`, with no choice. A new analysis opened the system save dialog,
    which could put it outside the Library.
  - Now Save asks for a Library folder for any game without a file. The chooser
    (`components/common/FolderPicker.tsx`, `pickFolder()`) defaults to the folder used last
    this session, or the old folder for that kind of game, so Enter keeps the old one-step save.
  - Library → ⋯ → **Move to…** moves a file or folder with the same chooser. It never
    overwrites ("name (1)"), and a folder can't go into itself (`moveTargets`, tested).
  - Left: dragging files onto folders.
- [x] **F.4 Moves: alignment and indentation** (`feature/moves-layout`, 2026-10-31):
  - The cause: the move-number column was styled as each row's first cell, and a comment row's
    one cell is a first cell too, so comments were right-aligned and muted, in side lines as
    well.
  - Comments are now left-aligned under their move, at the moves' indent.
  - Side lines are running text ("3. Bc4 Qh4+ 4. Kf1", comments inline), as books and Lichess
    print them, rather than a two-column table squeezed into the panel. Each deeper side line
    is a block one step further in, with a rule on its left. The font no longer shrinks with
    depth.
  - In the main line a comment still splits a move pair ("1. e4 …" then "1. … e5"), as
    column views do; the "…" is now a quiet placeholder.
  - Dev driver: a `paste` command opens a PGN, FEN or lesson as ⌘V does.
  - Second cause, found by the owner after the merge (`feature/moves-columns`): the moves
    table is `table-layout: fixed`, which takes column widths from its first row. A game that
    opens with a comment (one cell over three columns) got three equal thirds, so the number
    column was a third of the panel and the moves sat right of centre. The columns are now
    declared in a `<colgroup>`.
- [x] **F.5 Font size settings** (`feature/font-sizes`, 2026-10-31): Settings → Appearance →
  Text has three sizes, 90–150% (`themes.textSize`):
  - **App:** the root font size; Bulma and the tokens are in rem, so everything scales.
  - **Moves:** the Moves list and its side lines, figurines and move icons included (their
    pixel sizes are now em).
  - **Comments:** in the main line and in side lines.
  - Moves and comments each multiply a fixed size, so changing one leaves the other alone.
  - Left: a choice of font, if wanted.
- [x] **F.6 Editing player names: how to finish** (`feature/quick-fixes`, 2026-10-31):
  - Enter, Tab or a click elsewhere saves, and Esc cancels; the first two worked already.
  - The board kept the field open: chessground prevents a press's default, so the focus
    stayed. A press on the board now ends typing (`chessboard.tsx`).
  - The name reads as plain text, and looks like a field only on hover and while typing.
  - `Editable` saves only a changed value, so clicking in and out no longer marks the game
    modified. This also covers Library renames and the game title.
- [x] **F.7 A more modern app icon and logo** (`feature/logo`, 2026-10-31):
  - Picked by the owner from three candidates (the original mark on a teal tile, on a dark
    tile, or an open book of chessboards), then from three warmer hues: **emerald**.
  - The icon (`tools/logo/icon.svg`): the original mark (two knights, a rook between them) in
    white on an emerald rounded tile (`#4fd884` → `#16884a`), on Apple's grid (824 on 1024), with
    a soft shine and shadow. The app icons are generated from it
    (`pnpm tauri icon ./tools/logo/icon.svg`).
  - Inside the app (`components/shell/Logo.tsx`): the same tile in the app's accent colour, as
    the owner asked, so it follows the theme and accent; at the top of the sidebar with the
    name, a link to Today.
  - `tools/Logo.svg`, `Logo.png` and the Affinity file stay as the original artwork.
- [x] **F.8 Captured pieces wrap under the board** (`feature/quick-fixes`, 2026-10-31). The
  open name field took its 20em minimum and squeezed the material until it wrapped. Now the
  material stays on one line, with pieces of a kind overlapping a little as on chess sites, and
  the name gives way first (an ellipsis). All 15 pieces fit beside a name.
- [x] **F.9 The PDF reader is slow to show pages** (reported 2026-10-31 with *My System*, a
  318-page scanned book; `feature/pdf-reader-speed`). Pages stayed dark for seconds:
  - Finding diagrams took up to 1.7 s a page on the main thread, and nothing could be painted
    meanwhile. Page scans now run in a Web Worker (`scan/scanworker.ts`, with the model in
    `scan/model.ts`), and wait until the visible pages are drawn.
  - Every page scrolled past was still drawn in full. Drawing now starts once a page has
    stayed in view for 120 ms and is cancelled when it leaves; the 12 pages seen last keep
    their image, so going back is instant.
  - Measured on an M4: a page now appears in 60–260 ms while scans continue in the worker.
- [-] **F.10 Selecting text in scanned PDFs.** Some books (*My System*) are images only (JBIG2
  scans, no text layer), so there is nothing to select, find or read moves from. **Not
  planned** (owner, 2026-10-31): scanned books are the minority, and users can add a text
  layer with an external OCR tool first.
- [x] **F.11 Diagrams at an intermediate position** (`feature/f11-diagram-moves`;
  `src/models/gamebefore.ts` with tests; owner's test book: Collins, *Understanding the Chess
  Openings*, an OCR'd scan). A book's diagram often shows the game after moves the text gives
  before it. The reader reads the numbered moves before the diagram (its page and the three
  before), OCR'd pieces and all, and searches for a sequence of them, in text order, that ends
  on the diagram's board; found, the notes offer "Game before the diagram: 1.e4 e5 …" with
  **Start the notes with it**, which makes the notes a game from the start with the diagram's
  move marked (comment and `DiagramPly` header) and opens them there. The diagram checks the
  reading, so nothing wrong is offered, but the line may be a transposition of the book's
  order. Details in SCANNING.md. Limits: a misread diagram square means no match; the text
  must be selectable (a text layer).

## Owner feedback (2026-10-31)

Second round, in the order given; bugs first when working through it.

- [x] **F.12 App versioning** (`feature/feedback-features`): `pnpm bump patch | minor | major
  | X.Y.Z` (`tools/bump-version.mjs`) writes `package.json` (which `tauri.conf.json` reads),
  `src-tauri/Cargo.toml` and the app's `Cargo.lock` entry, and prints the commit and tag
  commands for a release (DEVELOPMENT.md). The version shows in Help's header, besides
  Settings → Updates.
- [x] **F.13 Rename an open game** by editing its title (`feature/feedback-round-2`): the title
  of a Library file is editable and renames the file. The game reopens at its new path, and
  unsaved edits stay unsaved there.
- [x] **F.14 [Bug] Renaming a file to "Muhlock vs. Kostics, 1912" drops it from the Library**
  (`feature/feedback-round-2`). The rename took " Kostics, 1912" for the extension and added
  no `.pgn`, and the Library shows only `.pgn` and `.pdf` files. `renamedName` (tested) now
  keeps the file's own extension, replaces characters file systems refuse, and leaves folder
  names alone; a rename never overwrites another file.
  - Left: repertoire cards and puzzle scores are keyed by the file's path, so they don't follow
    a rename or a move (F.3's Move to… either).
- [x] **F.15 A button to open the Library folder** in Finder or Explorer
  (`feature/feedback-features`). It was in the header's ⋯ menu; now it is a button, "Show in
  Finder" ("Explorer" on Windows), for the folder being viewed.
- [x] **F.16 No sound in studies** (a Library study; `feature/feedback-answers`). Not by
  design, and not only studies: Vite inlines assets under 4 KB as `data:` URLs, which the CSP
  (`default-src`, no `media-src`) blocks for audio, so a built app played only the larger
  sounds (check, castling, game end) and was silent on ordinary moves and captures. Sounds
  are always files now (`assetsInlineLimit` in `vite.config.ts`). Dev builds have no CSP,
  which is why it never showed there.
- [x] **F.17 [Bug?] Guess the move is unclear** (`feature/feedback-answers`). Several
  candidates did work (checked by clicking and by dragging: e4, Nf3, d4), but nothing said
  so. A "How it works" at the top (open at the first move) says what it trains and how to
  enter candidates, and the message counts them ("1 candidate: move another piece…").
- [x] **F.18 Rename the project to Plybook throughout** (approved by the owner 2026-10-31,
  before any release; `feature/feedback-answers`). Bundle identifier `com.canna71.plybook`,
  keychain service, `plybook.sqlite`, backup manifest `plybook-backup.json`, crate `plybook`
  (`plybook_lib`), package `plybook`, dev tools (`tools/shot.sh` finds the `plybook` process,
  shots in `/tmp/plybook-shots`), bench variables `PLYBOOK_*`.
  - Data moves on the first start (`migrate.rs`, tested): the `com.canna71.rechess` folders
    (and the older `rechess` ones) into the new identifier's, and `rechess.sqlite` (with its
    WAL files) to `plybook.sqlite`. Secrets move from the old keychain service the first time
    each is read; old backups (`rechess-backup.json`) still restore (tested).
  - Done on the owner's Mac: 1.5 GB moved (Library, engines, 3.3 million puzzles, settings,
    accounts, both secrets); a clone of the old folder was kept as
    `com.canna71.rechess.before-plybook` until the owner confirms.
  - Left to the owner: renaming the repository and the project folder; then the GitHub URLs
    (README, `net.rs` user agent, updater feed in `tauri.conf.json`). macOS permissions
    (Screen Recording) and keychain approvals are asked again, as for a new app.
- [x] **F.19 Chessable paste: `"studyCol": "black"` sets the board's orientation**
  (`feature/feedback-features`): written as the PGN's `[Orientation]`, so it stays when saved.
  No sample had the field, so it is read at the top level, in `lesson` or on the first move.
- [x] **F.20 [Bug] Downloading Lichess puzzles** shows no progress and nothing is downloaded
  (`feature/feedback-round-2`). The progress bar appeared before the first numbers, and a
  `<progress>`'s `value` set to undefined throws, so the click handler stopped before asking
  for the download. The same bar was in Settings → Updates, the game review and the database
  import; all use `components/common/Progress.tsx` now, which shows a busy bar until a value
  is known. Checked in the dev app: 293 MB downloaded, 3,289,936 puzzles imported.
- [x] **F.21 A comment without a move** (`feature/feedback-features`): ⋯ → "Comment on the
  starting position" (on a move: "Add a comment to this move"). It is PGN's own place for it,
  the comment before the first move (`{ … } 1. e4`), which other programs show; the model
  already kept it and the Moves list showed it, but comments could only be added from a
  move's menu, and the Moves panel showed its hint instead of the list while there were no
  moves. The game's description (⋯ → Write a description, a `[Description]` tag) is the other
  place, for notes about the whole game.
- [x] **F.22 [Bug] PDF reader: the side-to-move dropdown sometimes disappears**
  (`feature/feedback-round-2`). It was hidden on purpose once the diagram had a notes file,
  which is written at the first change, so it seemed to vanish at random. It now stays: while
  the notes have no moves, changing it starts them again from the new side (comments kept,
  `restartedNotes`); once they have moves it is greyed out and says why. Reopened notes show
  their own side to move rather than the guess from the text.
- [x] **F.23 PDF reader: changing the side to move must not flip the board**
  (`feature/feedback-round-2`). A game's board faces the side to move unless its PGN says
  otherwise; a diagram's notes now carry the printed orientation (`[Orientation]`), and older
  notes get it when opened.
- [x] **F.24 PDF reader: a draggable divider** between the book and the diagram (within limits)
  (`feature/feedback-features`). The notes column keeps at least 300 px (the board) and the
  book 320 px; the width is kept for every book (`reader.sideWidth`), and a double-click
  goes back to the usual width.
- [x] **F.25 Navigation history** (`feature/feedback-features`): ← and → beside the name at
  the top of the sidebar, ⌘[ / ⌘] (Alt+← / Alt+→ on Windows). They use the webview's own
  history, so every way of getting somewhere counts; whether there is somewhere to go is read
  from the router's numbering of history entries (`components/shell/navHistory.ts`). Hidden in
  the collapsed sidebar, where the keys still work.
- [x] **F.26 Play the engine: items not aligned vertically** when they sit side by side
  (`feature/feedback-features`). The header's labels sat on the text baseline while Bulma's
  `.buttons` gave their dropdowns a bottom margin; "Engine plays" was in a row that was never
  made flex. Both are centred now, and Tutor and Time control have room between them.
- [x] **F.27 Play the engine: show whose turn it is** (`feature/feedback-features`): a "Your
  move" badge beside your name, and a pulsing "Thinking…" beside the engine's, from the game's
  last position (stepping back through the moves doesn't change it), gone when the game ends.
  The empty Moves panel no longer says to start a game once one has started.
- [x] **F.28 [Bug] Play the engine: no reply after castling** and **F.29 [Bug] Game review
  hangs** ("Analyzing position 19 of 20" after 10. O-O), one cause (`feature/feedback-round-2`).
  Since P2.4e the engine gets the game's moves, so repetitions count. chessops writes castling
  as the king taking its own rook (`e1h1`); Stockfish, not in Chess960 mode, takes that for an
  illegal move, drops the moves after it and searches an earlier position, for the wrong side.
  `historyFor` (the only way moves reach the engine) now writes castling as `e1g1` (tested).
  The reported game now reviews to the end.
  - Left: reading the log in a built app (the built app has no dev tools).
- [x] **F.30 Puzzles from chess.com** (`feature/feedback-answers`). chess.com has no puzzle
  download; its public API gives the daily puzzle (today's only) with FEN and solution
  (`online_chesscom_daily_puzzle` in `net.rs`). Pasting a shared result (the owner's: title,
  `chess.com/daily/2026-10-31` link, score and an emoji picture, which can't tell pieces
  apart) or the link opens it as a puzzle when it is today's, and says so otherwise; Puzzles
  has a "chess.com daily" button (`online/chesscomdaily.ts`, `models/chesscompuzzle.ts`,
  tested). Checked in the dev app with the owner's text: opened and solved. No score is
  kept for it (it has no file).

## Owner feedback (2026-11-01)

Third round, triaged: bugs first, then requests, then research.

- [x] **F.31 [Bug] A move in an explanation is read for the wrong side.** In a review's key
  moment ("5. Bb5 is a blunder … Only e5 kept the advantage … Better was e5"), the first e5
  is hovered as Black's e7–e5 and the second as White's e4–e5. Cause: `boardText`
  (`models/boardtext.ts`) reads each move after the last one found, to follow lines ("After
  Nxf7 Qe7"), so "e5" after "Bb5" is tried as Black's reply first. Fix: continue from the
  last move only when the moves follow each other in the text (a line), and otherwise read
  them in the positions given; a test with this sentence. Done (`feature/feedback-round-3`):
  a move continues a line only when nothing but spaces and move numbers stand before it.
- [x] **F.32 [Bug] The promotion chooser is offset from the promotion square** (seen in
  puzzles). `PiecesPopup` ignored the board's orientation (a board flipped for Black put it
  on the mirrored file and the wrong edge) and measured the container, not chessground's
  board. Done (`feature/feedback-round-3`): placed from `cg-board`'s box and the
  orientation, a column over the square running into the board, queen next to the square,
  without floating-ui. Seen in the dev app: White on g8, Black on b1, flipped and not.
- [x] **F.33 [Bug] Game review: clicking a move does not go to it** (after a game against the
  engine); ← and → work. The move list and the review ignored clicks on the whole Play
  screen (`playingEngine`), while the keys checked for a game in progress. Done
  (`feature/feedback-round-3`): clicks too are off only while the game is on.
- [x] **F.39 [Bug] The tablebase line keeps an earlier position's moves.** Seen in Analysis:
  after pasting a new position and promoting, "About this position" still listed g8=Q, Kb1…
  of the position pasted before. A Solid resource keeps its last value while the next one
  loads, and the verdict was worded with the new position's side to move. Done
  (`feature/feedback-round-3`): an answer shows only for the position it was asked for
  ("Tablebase…" meanwhile).
- [x] **F.40 [Bug] A reader link to a file that can't be opened stops the app.** The PDF's
  load error is unhandled (Solid `castError`), and after it no screen changes any more
  (seen with a wrong path in the dev app). Done (`feature/feedback-round-3-more`): a failed
  resource rethrows its error wherever it is read, so the reader reads the book through a
  guard and shows its "Could not open the PDF" message; and every screen is in an
  `ErrorBoundary` (`Layout.tsx`): a screen that throws says so, with Try again, and opening
  another screen works and resets it.
- [x] **F.41 Board editor: black pieces barely visible in their tray** in the dark theme
  (black on the dark tray). Done (`feature/feedback-round-3-more`): the trays are light in
  both themes, as the promotion chooser.
- [x] **F.42 [Bug] PDF reader: side to move against the caption.** Collins p. 13, diagram 1
  is marked "B" (Black to move, after 3.Bc4) but the notes said White to move. Gambit's
  books print a lone W or B left of the diagram, not a caption below it. Done
  (`feature/feedback-round-3-more`): `textNearDiagram` reads that letter (`marker`; an
  OCR'd B may be an 8, as on Collins's p. 12), after the caption and before the text that
  follows; and when neither the caption nor the letter says, the game before the diagram
  (F.11), checked against the board, sets the side by its length. Tested; p. 12's W seen
  right in the dev app; p. 13 confirmed by the owner (2026-11-01).
- [x] **F.34 PDF reader: the starting-position editor fits without its own scrolling.** It sits
  in a box with its own scroll bar inside the scrolling notes panel, so the board is never
  wholly visible. While editing, the editor takes the height it needs and only the panel
  scrolls. Done (`feature/feedback-round-3`): the notes' board area was kept square
  (`aspect-ratio`) with the editor a size container scrolling inside it; while editing
  (`editing` on `.pgnviewer-content`) the compact layout drops both. Seen in the dev app:
  board and both trays visible together, the panel scrolls.
- [x] **F.35 Delete games from History; a long history.** No way to delete a game yet (a
  `delete_history_game` command and a ⋯ → Delete… that asks first). Large histories:
  `history_list` reads every game's whole PGN at once (`SELECT *`) and History shows them
  all. Fix: list without the PGN (players, date, result, opening), page or virtualize the
  list, and load a game's PGN when it opens. Done (`feature/coach-history-toc`):
  `list_history` takes `limit`/`offset` and returns no PGN (`get_history_game` reads it when
  a game opens; Today asks for 3), History lists 100 at a time with Show more, and a bin on
  the row under the pointer deletes a game after asking (`delete_history_game`; cargo tests).
  Seen in the dev app: the list, and a game opening whole from it.
- [x] **F.36 "Say it as a coach" in the review too.** It is only under the Engine section's
  explanation (`WhatIf.tsx`), not under a key moment's explanation in Game review, for no
  good reason: the review has the same structured explanation to pass to the model. Done
  (`feature/coach-history-toc`): the button and its checks are `CoachWords.tsx`, used by both.
- [x] **F.37 Plybook does not explain well enough why a move was bad (research).** Done
  2026-11-01: EXPLANATIONS.md, "Why the explanations don't explain enough", with the owner's
  eight mistakes and what Plybook says about each, the five causes, and the plan (a)–(e),
  which are F.37a–e below. Research notes: The coach
  text reads much like the plain one: by design it only rewords the structured explanation
  (fixed system prompt, P2.4b), so it can't add understanding that isn't there. To research:
  what a human coach says that we don't (the plan behind the move, what the opponent wanted,
  the positional cost when no tactic decides, a comparison of the two resulting positions);
  which of it the engine and detectors can support (REASONS.md, EXPLANATIONS.md); and whether
  the model may add commentary from the evidence (the lines and board facts), marked as its
  own interpretation, rather than only reword. Outcome: a short plan with examples from the
  owner's games before any code.
  - [x] **F.37e Measure on the owner's games**: `src/reasons/owngames.eval.ts`, the mistakes of
    given games explained with their lines (the table in EXPLANATIONS.md), rerun after each
    step. First, as the yardstick. Done (`feature/explain-settled`): `STOCKFISH=…
    OWN_GAMES=a.pgn,b.pgn OWN_NAMES=Player,canna71 pnpm eval:reasons -t "own games"`.
  - [x] **F.37a Settle the line before reading it**: facts and material read where the
    exchange is over; a first-reply fact the next move undoes is dropped. Done
    (`feature/explain-settled`): the answer's attacks and pins are named only if they outlast
    the mover's next move in the line; "After …: wins material" stops at the last capture
    whose balance the engine's score bears out (`lineOutcome` gives the material after each
    move). Tested with three of the owner's positions.
  - [~] **F.37b A reason for the better move, always**: its threats and settled line, or the
    largest difference of F.37c. Done in part (`feature/explain-settled`): what the better
    move does that outlasts the answer to it; the answer to the played move that it stops
    (one that was there before the move and no longer works after the better one: "Better
    was Qh3: it stops Qxe3", "g6 … stops Qxf7#"); else its positional readings ("e5: it takes
    a share of the centre"). Left bare in the owner's games: a5, Bd6, Rf1, for F.37c. Then
    (`feature/explain-castled`): the better move's own threat searches (`explainThreats`,
    in the Engine section for a bad move and in the review for the open key moment), said
    when nothing else explains it ("Better was a5: it threatens …"; tested with a made-up
    threat, as the owner's games show none without the app's engine).
  - [~] **F.37c Compare the two futures**: material, kings, development, pawn weaknesses and
    piece values at the settled points of both lines; the largest difference as the cost
    (interpretation). New readings: queens traded when ahead in development; the centre
    opening with a king in it. Done in part (`feature/explain-settled`,
    `reasons/futures.ts`, tested): the queens coming off in the answer's line while the
    opponent's king is in the centre, and kept on in the better line (9.Re1, 12.e5,
    13.exd6); a file opened on a king in the centre by the better line (17.g3's Rf1). Then
    (`feature/explain-castled`): the better move guarding what the answer's line wins (a
    piece taken and not taken back, the line ending ahead), and doubled pawns the answer's
    line leaves (10…d5: "It lets White double Black's pawns on the b-file (Nxb6 cxb6)").
    Left: 11…dxe4's Bd6 (its line gives the e5 pawn back on f3, so nothing is said) and the
    better moves a5 and Bd6 themselves; piece activity would need Stockfish's piece values
    along the lines.
  - [x] **F.37d The coach sees the evidence**: the model gets the lines and facts, may say what
    they show, its moves and squares checked against them, labelled as the coach's reading.
    Done (`feature/explain-settled`): `coachBrief` (tested) sends the explanation, its
    evidence with each item's basis and the engine's lines in SAN; the system prompt in
    `model.rs` asks for what they show (not a rewording), readings said as likely; the check
    runs against the whole brief; "The coach's reading" above the text. Not yet tried with
    a model (needs the owner's key).
- [x] **F.38 PDF reader: a table of contents** to jump to chapters. From the PDF's outline
  where it has one (pdf.js `getOutline`); scanned books often have none, so perhaps the
  user's own bookmarks per book as a fallback. Done (`feature/coach-history-toc`): neither
  of the owner's books has an outline, so **Contents** (`components/reader/ReaderContents`)
  shows the outline (`bookOutline` in `scan/pdf.ts`), or else the headings found in the text
  layer by type size (`models/bookcontents.ts`, tested: chapters are the largest size on at
  least 5% of the pages, sections any larger size on two pages or more, so a title page is
  left out and an OCR'd book's sections in three sizes still count), and the reader's
  bookmarks per book (`reader.bookmarks`). Collins gives its 5 sections and 53 chapters;
  *My System* (images only) only bookmarks. Left: OCR gaps in titles ("Giuoco Pian o"),
  which can't be joined without a dictionary.
- [x] **F.43 The sidebar highlights Library for a game opened from History** (seen while
  checking F.35; History would be right). Done (`feature/coach-history-toc`): an owned route
  may carry a query (`/game?source=history` in History's `owns`), matched before the plain
  routes; Help (F1, the header's ?) follows the same screen. Tested.

- [x] **F.44 The Keychain asks at every start of a new build** (reported 2026-11-01, with
  the dialog: "plybook wants to use your confidential information stored in
  com.canna71.plybook"). Unsigned builds (dev ones after each Rust change) are strangers to
  the Keychain, and the app read it at start to say whether a model and a Lichess token are
  set. Done (`feature/keychain-on-demand`): `Secrets` keeps an index of what is set with a
  non-secret summary (the model's provider and endpoint) in
  `<AppLocalData>/secrets-index.json`, so status questions never read the Keychain (only
  once, for an entry saved before the index); values are read when used, once per run.
  cargo-tested with a store that counts reads.

- [x] **F.45 [Bug] Stockfish 19 prints no piece values, so their reasons were gone** (found
  2026-11-01 while trying piece activity for F.37c). Its `eval` no longer has the "NNUE
  derived piece values" table, so "improves the knight: Stockfish's piece values put it …"
  never appeared with the owner's engine. Done (`feature/explain-activity`): without the
  table, the explainer makes the values as Stockfish did, the NNUE evaluation less the one
  without each piece (kings and pawns left out, a position left illegal by it skipped:
  Stockfish may hang on one), scaled to the old table's sizes (`piecevalues.ts`, tested). On
  the Capablanca game (testdata/01.pgn): 15.Nd5 "puts it 4.3 higher on d5" (2.1 with
  Stockfish 17's table), and 10 of 91 moves get such a sentence. About 15 evaluations per
  position, milliseconds each.
- [-] **F.37c, piece activity: tried, not used** (2026-11-01). Neither mobility (squares the
  pieces reach) nor the piece values summed over a side tell the two futures apart in the
  owner's games: at the end of the answer's line, the worse one, the mover's pieces come out
  more active as often as not (10…d5: 35 squares against 32; values share 0.56 against
  0.49; 9.Re1: 0.60 against 0.44). Saying it would mislead; a5 and Bd6 stay without a reason.
- [x] **F.46 [Bug] Pasting a Chessable lesson hung the app** (owner, 2026-11-01: NN – Tarrasch,
  Munich 1932, nothing in the log). The conversion was fine (3 ms); the moves list was not.
  A comment of arrows or circles alone shows as an empty comment, and every empty comment
  took the focus, to open a new one for typing: with several, each took it from the last,
  whose blur saved the game, which drew the list again, for ever. Done
  (`feature/paste-hang`): only the comment just added takes the focus (`focusNewComment`
  in `Comments.tsx`, from "Add a comment" in the menu and on a move), and a blur that
  changed nothing saves nothing. Seen in the dev app: the lesson opens, its arrows show.
- [x] **F.47 [Bug] A game's title stayed in editing after a click outside** (owner,
  2026-11-01). It saves when it loses the focus, but WebKit keeps the focus on a click that
  lands on nothing focusable, and the board cancels its presses. Done
  (`feature/title-blur`): `Editable` (the title, a Library entry's name, the players in the
  board editor) ends the editing on any press outside it.

## Owner feedback (2026-12-12)

- [~] **F.48 Make a variation the main line** (owner, 2026-12-12: "after an alternate move is
  entered, it should be possible to turn it into the mainline"). Done
  (`feature/study-editor`), to try in the app: right-click a move in a side line →
  "Promote Variation" (first choice at its nearest branch, as Lichess does) or "Make Main
  Line" (at every branch). `GameModel.promoteVariation` reorders the PGN tree's children;
  paths are made of the moves, so the move shown stays selected. Tested.
- [~] **F.49 PGN tags in the main UI** (owner, 2026-12-12: "some PGN fields would be useful
  to be edited and displayed on the main UI, not only the PGN text editor"). Done
  (`feature/study-editor`), to try in the app: a **Game details** section above Moves
  (folded at first; its header sums up event, site, date, round and result) edits Event,
  Site, Date, Round, Result, White/Black Elo, ECO and Annotator (`models/pgnheaders.ts`,
  tested: dates written as PGN does, a cleared Seven Tag Roster tag writes its "?"), and the
  ratings show after the players' names by the board. Other tags stay in the PGN text.

## Last

- [~] **X.1 App auto-update** (moved here from O.6 by the owner, 2026-10-25). Tauri's updater
  plugin checks a release feed and installs signed updates. Decided 2026-10-27: releases on
  this repository's GitHub Releases (the repository becomes public), macOS signed with a
  Developer ID and notarized. **Status** (`feature/auto-update`): the updater plugin with the
  feed `releases/latest/download/latest.json`, Settings → Updates (version, check now, check
  on start, notes, install and restart with progress), a check 20 s after start in built apps,
  and `.github/workflows/release.yml` (a `v*` tag → draft release for macOS arm64/x64 and
  Windows, updater bundles and latest.json; `tauri.release.conf.json` turns the bundles on,
  so local builds need no key). The app's version comes from `package.json`. **Owner steps
  left** (README, Releases and updates): generate the key and put the public half in
  `tauri.conf.json`, add the secrets, make the repository public, release twice to try an
  update. Windows installers are not code-signed.
  The owner asked (2026-11-01) whether a Mac build made on their own Mac can be shared:
  only signed with a Developer ID and notarized (Apple Developer Program), which the release
  workflow does on GitHub's runners, Windows included, so no Windows machine is needed.

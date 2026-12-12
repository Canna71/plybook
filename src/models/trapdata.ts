// The opening traps (P2.10), hand-written: lines and ideas are chess knowledge in the public
// domain, the words are ours. Every claim is checked by Stockfish in traps.eval.ts (the bait
// loses, the safe moves hold, the punishment wins); run it after changing a line.

import { prepareTrap, Trap, TrapSpec } from "./traps";

export const TRAP_SPECS: TrapSpec[] = [
    {
        id: "fools-mate",
        name: "Fool's Mate",
        setter: "black",
        line: "f3 e5 g4?? Qh4#",
        safe: ["e4", "e3", "Nc3", "d4", "d3"],
        lesson: "Keep the king's diagonal closed",
        idea: "Two f- and g-pawn moves open the diagonal from h4 to the king on e1, and nothing can block or capture the queen. The fastest mate there is.",
        notes: {
            "1.f3": "Takes the f3 square from the knight and opens the e1–h4 diagonal. It does nothing for the centre.",
            "1...e5": "Takes the centre and opens the queen's diagonal to h4.",
            "2.g4": "The second pawn on that side: now nothing stands between h4 and e1.",
            "2...Qh4#":
                "Mate: nothing can block on g3, and f2, the king's only other square, is covered by the queen.",
        },
        level: 1,
    },
    {
        id: "scholars-mate",
        name: "Scholar's Mate",
        setter: "white",
        line: "e4 e5 Bc4 Nc6 Qh5 Nf6?? Qxf7#",
        safe: ["g6", "Qe7", "Qf6"],
        lesson: "Defend f7 before you develop",
        idea: "Queen and bishop both aim at f7, defended only by the king. Black must cover it (…g6, …Qe7 or …Qf6); developing the knight with a threat on the queen looks natural but ignores the mate.",
        notes: {
            "2.Bc4":
                "The bishop aims at f7, the weakest square in Black's camp: only the king defends it.",
            "3.Qh5":
                "Out early, aiming at f7 together with the bishop: Qxf7 is mate.",
            "3...Nf6":
                "Develops and attacks the queen, but does not stop the threat. Always ask what the opponent's last move threatens.",
            "4.Qxf7#":
                "Mate: the queen is protected by the bishop, and the king has no square.",
        },
        level: 1,
    },
    {
        id: "legals-mate",
        name: "Légal's Mate",
        setter: "white",
        line: "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1?? Bxf7+ Ke7 Nd5#",
        safe: ["dxe5", "Be6"],
        lesson: "A pin is only as strong as what it pins",
        idea: "Black's bishop pins the f3 knight to the queen, so the knight 'cannot' move. White moves it anyway: if Black takes the queen, three minor pieces mate the king, which is boxed in by its own pieces.",
        notes: {
            "3...Bg4":
                "Pins the knight to the queen: a natural developing move.",
            "4...g6":
                "Slow: a move on the kingside while Black trusts the pin on f3. Now the pin can be broken.",
            "5.Nxe5":
                "Breaks the pin and offers the queen. The knight now attacks f7.",
            "5...Bxd1":
                "Wins the queen, and loses the game. The bait: material with the king still in the centre. 5...dxe5 6.Qxg4 only costs a pawn.",
            "6.Bxf7+": "Drives the king out: e7 is its only square.",
            "7.Nd5#":
                "Mate by three minor pieces: the king's escape squares are taken by its own pieces and the knights.",
        },
        level: 1,
    },
    {
        id: "petrov-copycat",
        name: "Petrov's discovered check",
        setter: "white",
        line: "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6?? Nc6+ Be7 Nxd8",
        safe: ["Qe7"],
        lesson: "Don't leave the king on a file with the enemy queen",
        idea: "In the Petrov, copying White's capture with 3…Nxe4 walks into Qe2: the queen faces Black's king on the e-file with only White's knight between them. Retreating the knight lets the e5 knight move with a discovered check and take the queen.",
        notes: {
            "3...Nxe4":
                "Copies White's move, but White's knight on e5 is the more dangerous one. The book move is 3…d6 first.",
            "4.Qe2":
                "Attacks the knight and lines the queen up with Black's king.",
            "4...Nf6":
                "Looks natural, but now only White's knight on e5 stands between White's queen and Black's king. 4…Qe7 keeps Black's queen in front of the king.",
            "5.Nc6+":
                "Discovered check from the queen, and the knight attacks Black's queen.",
            "6.Nxd8": "The queen is gone.",
        },
        level: 1,
    },
    {
        id: "damiano",
        name: "Damiano's Defence trap",
        setter: "white",
        line: "e4 e5 Nf3 f6 Nxe5 fxe5?? Qh5+ Ke7 Qxe5+ Kf7 Bc4+ d5 Bxd5+ Kg6 h4",
        safe: ["Qe7", "Ne7"],
        lesson: "Don't weaken the king with the f-pawn",
        idea: "Defending e5 with …f6 opens the e8–h5 diagonal. When White sacrifices the knight, taking it lets the queen check on h5, and Black's king is dragged into the open.",
        notes: {
            "2...f6":
                "Defends e5, but blocks the knight's best square and opens the king's diagonal.",
            "3.Nxe5": "A sacrifice: White relies on the open diagonal to h5.",
            "3...fxe5":
                "Takes the knight, and opens the king. 3…Qe7 attacks the knight and keeps Black in the game.",
            "4.Qh5+":
                "The check the f-pawn move allowed. …g6 loses the rook on h8 after Qxe5+.",
            "5.Qxe5+": "A second pawn, with check, and the king must walk.",
            "6.Bc4+": "One more attacker: the king is chased up the board.",
            "8.h4": "Threatens h5+, and the king has no shelter: White's attack decides.",
        },
        level: 1,
    },
    {
        id: "caro-smothered",
        name: "Caro-Kann smothered mate",
        setter: "white",
        line: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6?? Nd6#",
        safe: ["Ndf6", "e6", "Qc7"],
        lesson: "Know what your own pieces block",
        idea: "After 5.Qe2 the queen stands behind the knight on the e-file. When Black develops the g8 knight to f6, e7 is still occupied by a pawn and d7 by the other knight: Nd6 is mate, the king smothered by its own pieces.",
        notes: {
            "5.Qe2":
                "Looks odd, but puts the queen on the e-file behind the knight.",
            "5...Ngf6":
                "The natural developing move, and the losing one: the knight left on d7 takes the king's last square, and nothing guards d6. 5…Ndf6 or 5…e6 first.",
            "6.Nd6#":
                "Double check, from the knight and from the queen behind it: the king must move, and its own pieces take every square.",
        },
        level: 1,
    },
    {
        id: "qga-b5",
        name: "Queen's Gambit Accepted: holding the pawn",
        setter: "white",
        line: "d4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5?? Qf3",
        safe: ["Nf6", "e6", "Bb7", "Qb6"],
        lesson: "Don't hold on to gambit pawns with pawn moves",
        idea: "Black tries to keep the extra pawn with …b5 and …c6. When Black takes back on b5, the long diagonal f3–a8 opens and the queen attacks the rook and the knight behind the empty c6 and d5 squares.",
        notes: {
            "2...dxc4":
                "Takes the gambit pawn: fine if Black gives it back in time.",
            "3...b5":
                "Holds the pawn, but weakens the queenside and develops nothing.",
            "4.a4": "Attacks the b5 pawn at once.",
            "4...c6": "Defends b5 again: dubious, but not lost yet.",
            "5...cxb5":
                "Takes back, the losing move: with the c- and d-pawns gone, the long diagonal from f3 to a8 is open. 5...Qb6 keeps the queen on the diagonal's defence.",
            "6.Qf3":
                "Attacks the rook on a8 down the open diagonal. Blocking with …Nc6 loses the knight to Qxc6+, and the rook still falls.",
        },
        level: 2,
    },
    {
        id: "french-advance",
        name: "French Advance: the d4 pawn",
        setter: "white",
        line: "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Nxd4?? Nxd4 Qxd4 Bb5+ Ke7 Qxd4",
        safe: ["Bd7"],
        lesson: "Look for checks before you take",
        idea: "Black wins the d4 pawn, but after the knights are exchanged the queen ends up on d4, the queen undefended in line with the king's diagonal. Bb5+ is a discovered attack: the queen on d1 hits d4 once the bishop leaves d3 with check.",
        notes: {
            "6.Bd3":
                "Develops, and leaves d4 under attack: it is a trap, not a mistake.",
            "7...Nxd4":
                "Wins a pawn, and loses: after the exchange on d4 the queen must take back, and Bb5+ uncovers the d1 queen. 7...Bd7 first keeps the pressure.",
            "8...Qxd4":
                "Takes back with the queen: the bishop on d3 hides the white queen's attack on d4.",
            "9.Bb5+":
                "Check, and the d1 queen now sees d4: Black cannot answer both.",
            "10.Qxd4": "The queen is lost.",
        },
        level: 2,
    },
    {
        id: "noahs-ark",
        name: "Noah's Ark Trap",
        setter: "black",
        line: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4?? c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4",
        safe: ["Bd5", "c3"],
        lesson: "Count the squares of your bishop",
        idea: "In the Ruy Lopez the white bishop on b3 has no squares once Black's pawns come to c5 and c4. Taking on d4 with the queen lets those pawn moves come with tempo, and the bishop is trapped.",
        notes: {
            "6.Bb3":
                "The bishop goes back, but a6, b5 and soon c5, c4 surround it.",
            "8.Qxd4":
                "Recaptures the pawn, and gives Black time: the queen will be hit by …c5.",
            "8...c5":
                "Attacks the queen; after it moves, …c4 shuts the bishop in.",
            "9...Be6": "Puts the question again: the queen must leave d5.",
            "11...c4": "The bishop on b3 has no way out: Black wins a piece.",
        },
        level: 2,
    },
    {
        id: "elephant",
        name: "Elephant Trap",
        setter: "black",
        line: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5?? Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8",
        safe: ["e3", "Nf3"],
        lesson: "A pinned piece can still move: check what it unpins",
        idea: "White thinks the f6 knight is pinned and grabs d5. But the knight takes back anyway: if White takes the queen, …Bb4+ wins White's queen back and Black ends a piece up.",
        notes: {
            "4...Nbd7":
                "Develops. It seems to leave the f6 knight pinned and d5 weak, but Black has a trick ready.",
            "6.Nxd5": "Wins a pawn on the pinned knight's square: the bait.",
            "6...Nxd5":
                "The 'pinned' knight takes: giving up the queen is the point.",
            "7.Bxd8": "Wins the queen…",
            "7...Bb4+":
                "…and the check wins White's queen back: d2 is the only block.",
            "9...Kxd8": "Black is a knight up.",
        },
        level: 2,
    },
    {
        id: "lasker-albin",
        name: "Lasker Trap (Albin Countergambit)",
        setter: "black",
        line: "d4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4?? exf2+ Ke2 fxg1=N+ Rxg1 Bg4+",
        safe: ["fxe3"],
        lesson: "Count every check and capture",
        idea: "Black's pawn on e3 is not just a pawn: after Bxb4 it takes on f2 with check and promotes to a knight with check, and then …Bg4+ wins the queen.",
        notes: {
            "4.e3": "Natural, but it lets the d4 pawn into White's camp. 4.Nf3 is the book move.",
            "6.Bxb4": "Wins a piece, and loses: the pawn on e3 is unstoppable.",
            "6...exf2+":
                "Check, and the pawn attacks g1. 7.Kxf2 loses the queen to …Qxd1 down the open d-file.",
            "7...fxg1=N+":
                "A knight, not a queen: the knight comes with check.",
            "8...Bg4+":
                "The bishop skewers king and queen: the queen on d1 is lost.",
        },
        level: 2,
    },
    {
        id: "englund",
        name: "Englund Gambit trap",
        setter: "black",
        line: "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3?? Bb4 Qd2 Bxc3 Qxc3 Qc1#",
        safe: ["Nc3"],
        lesson: "Don't let the queen's back rank empty",
        idea: "Black's queen raid on b2 looks reckless, but with White's queen and bishop tied up, Bc3 walks into a pin: after …Bb4 and the exchange, the back rank is empty and …Qc1 is mate.",
        notes: {
            "4...Qb4+": "Double attack on b2 and the bishop.",
            "5...Qxb2": "Attacks the rook on a1.",
            "6.Bc3":
                "Attacks the queen, the bait: after …Bb4 the bishop is pinned to the king.",
            "6...Bb4": "Pins the bishop to the king; the queen must defend it.",
            "8...Qc1#":
                "Mate on the back rank: White's queen has left d1, and every square around the king is blocked or covered.",
        },
        level: 2,
    },
    {
        id: "siberian",
        name: "Siberian Trap (Smith-Morra)",
        setter: "black",
        line: "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3?? Nd4 Nxd4 Qh2#",
        safe: ["Rd1", "g3", "Nb5", "Nd5"],
        lesson: "Before chasing a piece, check what it guards",
        idea: "Black's knight on g4 and queen on c7 both aim at h2. The natural h3 to chase the knight allows …Nd4!, attacking the queen; the knight on f3, the only guard of h2, takes and the queen mates.",
        notes: {
            "8...Ng4": "Eyes h2 together with the queen on c7.",
            "9.h3": "Chases the knight, the bait: h2 is still the target.",
            "9...Nd4": "Attacks the queen and lures away the f3 knight.",
            "10.Nxd4": "Takes, and h2 has no defender.",
            "10...Qh2#": "Mate, protected by the knight on g4.",
        },
        level: 2,
    },
    {
        id: "stafford",
        name: "Stafford Gambit: Bg5",
        setter: "black",
        line: "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5?? Nxe4 Bxd8 Bxf2+ Ke2 Bg4#",
        safe: ["Be2", "h3", "f3"],
        lesson: "Pins don't hold when the king is the target",
        idea: "Bg5 pins the f6 knight to the queen. Black moves it anyway: …Nxe4 gives up the queen, and the bishops mate the king, which is stuck on e2.",
        notes: {
            "3...Nc6":
                "The Stafford: a pawn for quick development and open lines to f2.",
            "5...Bc5": "Aims at f2, where White's king lives.",
            "6.Bg5": "Pins the knight, developing with a threat: the bait.",
            "6...Nxe4": "Breaks the pin and offers the queen.",
            "7...Bxf2+": "The king must go to e2.",
            "8...Bg4#":
                "Mate: the knight on e4 covers d2 and f2, the bishops the rest.",
        },
        level: 2,
    },
    {
        id: "kieninger",
        name: "Kieninger Trap (Budapest)",
        setter: "black",
        line: "d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4?? Nd3#",
        safe: ["Nxe5", "e3"],
        lesson: "A pinned piece leaves squares uncovered",
        idea: "Black's queen on e7 pins White's e2 pawn to the king, and the king is boxed in by its own pieces. When White grabs the bishop instead of dealing with the knight, …Nd3 is mate: nothing can take it.",
        notes: {
            "6.Nbd2":
                "Blocks the check; the knight is now pinned and the king boxed in.",
            "7.a3": "Attacks the bishop, expecting it to retreat.",
            "7...Ngxe5": "Leaves the bishop: the knight is heading for d3.",
            "8.axb4": "Wins a piece and allows mate.",
            "8...Nd3#":
                "The e2 pawn cannot take: it is pinned by the queen on e7. Every square around the king is taken.",
        },
        level: 3,
    },
    {
        id: "blackburne-shilling",
        name: "Blackburne Shilling Gambit",
        setter: "black",
        line: "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7?? Qxg2 Rf1 Qxe4+ Be2 Nf3#",
        safe: ["Bxf7+", "O-O"],
        lesson: "Don't get greedy while your king is exposed",
        idea: "Black's …Nd4 drops e5 on purpose. After Nxe5 Qg5 both the knight and g2 are attacked; taking on f7 forks queen and rook, but …Qxg2 and …Qxe4+ open White's king and the knight mates on f3.",
        notes: {
            "3...Nd4":
                "A dubious move with a trap behind it: e5 is left hanging.",
            "4.Nxe5":
                "Takes the pawn: good for now, but the knight is loose on e5.",
            "4...Qg5": "Attacks the knight and g2 at once.",
            "5.Nxf7":
                "Forks queen and rook, the bait: White's own king is the problem.",
            "5...Qxg2": "Attacks the rook on h1.",
            "6...Qxe4+": "Check, and the e2 square must be blocked.",
            "7...Nf3#": "Mate: the bishop and rook block the king.",
        },
        level: 2,
    },
    {
        id: "mortimer",
        name: "Mortimer Trap",
        setter: "black",
        line: "e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Ne7 Nxe5?? c6 Ba4 Qa5+",
        safe: ["d4", "Nc3", "O-O", "Bc4"],
        lesson: "A loose piece invites a double attack",
        idea: "Black's odd …Ne7 seems to drop e5. After Nxe5, …c6 hits the bishop, and …Qa5+ attacks the king and both loose pieces at once.",
        notes: {
            "4...Ne7":
                "Retreats a developed piece: suspicious, and the point is a trap.",
            "5.Nxe5": "Takes the free pawn: the bait.",
            "5...c6": "Hits the bishop, which has to leave its post.",
            "6...Qa5+":
                "Check, and the queen attacks the knight on e5 along the fifth rank: White loses a piece.",
        },
        level: 2,
    },
    {
        id: "london-b2",
        name: "London: the poisoned b2 pawn",
        setter: "white",
        line: "d4 d5 Bf4 c5 e3 Qb6 Nc3 Qxb2?? Nxd5",
        safe: ["e6", "Nf6"],
        lesson: "Don't send the queen pawn-hunting",
        idea: "Black's queen takes the b2 pawn with no piece out. White's Nxd5 takes a pawn and threatens Nc7+, forking king and rook with the bishop on f4 behind the knight, while Rb1 will trap the queen.",
        notes: {
            "3...Qb6": "Attacks b2: a common way against the London.",
            "4.Nc3": "Gives the b2 pawn: White develops instead of defending.",
            "4...Qxb2": "Grabs the pawn with no piece out: the bait.",
            "5.Nxd5":
                "Takes the centre pawn and threatens Nc7+ (knight and bishop both hit c7) and Rb1, which leaves the queen no square: Black cannot meet both.",
        },
        level: 3,
    },
    {
        id: "fishing-pole",
        name: "Fishing Pole Trap",
        setter: "black",
        line: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5 hxg4?? hxg4 Nxe5 Qh4 f3 g3",
        safe: ["d4", "c3", "d3", "Ba4"],
        lesson: "Opening the h-file in front of your king",
        idea: "Black leaves the knight en prise on g4. If White takes, the h-file opens toward White's king, and …Qh4 with …g3 mates on h2 or h1 unless White gives a lot back.",
        notes: {
            "4...Ng4": "The bait on a fishing pole: the knight is offered.",
            "5.h3": "Chases the knight.",
            "5...h5": "Leaves it there: if hxg4, the h-file opens.",
            "6.hxg4": "Takes the piece, and opens the file toward the king.",
            "7...Qh4": "Threatens Qh1 and Qh2 mate.",
            "8...g3":
                "Threatens …Qh2 mate, and there is no good defence: the open h-file decides.",
        },
        level: 2,
    },
];

let prepared: Trap[] | undefined;
/** All traps, played out (once) */
export const allTraps = () => (prepared ??= TRAP_SPECS.map(prepareTrap));

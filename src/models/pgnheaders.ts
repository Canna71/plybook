// The game's PGN tags shown and edited outside the PGN text: the details section of the
// analysis panel (Event, Site, Date, ...) and the ratings beside the players' names.

export type Headers = Map<string, string>;

export interface DetailField {
    tag: string;
    label: string;
    placeholder?: string;
}

/** The tags the details section edits, in its order (White and Black are edited on the board,
 * the Result has a list of its own). */
export const DETAIL_FIELDS: DetailField[] = [
    { tag: "Event", label: "Event" },
    { tag: "Site", label: "Site" },
    { tag: "Date", label: "Date", placeholder: "YYYY.MM.DD" },
    { tag: "Round", label: "Round" },
    { tag: "WhiteElo", label: "White Elo" },
    { tag: "BlackElo", label: "Black Elo" },
    { tag: "ECO", label: "ECO" },
    { tag: "Annotator", label: "Annotator" },
];

export const RESULTS = ["*", "1-0", "0-1", "1/2-1/2"];

/** The Seven Tag Roster's "unknown" values: the PGN standard wants these tags in every game,
 * so clearing one writes its placeholder rather than removing it. */
const UNKNOWN: Record<string, string> = {
    Event: "?",
    Site: "?",
    Date: "????.??.??",
    Round: "?",
    White: "?",
    Black: "?",
    Result: "*",
};

/** A tag's value for a field: empty when it is missing or unknown ("?", "????.??.??"). */
export function headerValue(headers: Headers, tag: string): string {
    const value = headers.get(tag)?.trim() ?? "";
    return value === "?" || value === "-" || value === UNKNOWN.Date
        ? ""
        : value;
}

/** "2024-05-01", "2024/5/1", "2024.5" or "2024" as PGN writes dates ("2024.05.01",
 * "2024.05.??"); anything else is kept as typed. */
export function normalizeDate(text: string): string {
    const m = text
        .trim()
        .match(
            /^(\d{4}|\?{4})(?:[.\-/](\d{1,2}|\?\?))?(?:[.\-/](\d{1,2}|\?\?))?$/,
        );
    if (!m) return text.trim();
    const part = (p: string | undefined) =>
        !p || p === "??" ? "??" : p.padStart(2, "0");
    return `${m[1]}.${part(m[2])}.${part(m[3])}`;
}

/** The value to write for a tag typed in a field; undefined removes the tag. */
export function normalizeHeader(tag: string, text: string): string | undefined {
    const value = text.trim();
    if (!value) return UNKNOWN[tag];
    if (tag === "Date") return normalizeDate(value);
    if (tag === "ECO") return value.toUpperCase();
    return value;
}

/** A date as people read it: "1994.??.??" is 1994, "1994.03.??" is 1994.03. */
export function displayDate(date: string): string {
    return date.replace(/(\.\?\?)+$/, "").replace(/^\?{4}$/, "");
}

/** One line for the folded section: "Linares, ESP · 1994 · Round 3". */
export function detailsSummary(headers: Headers): string {
    const place = [headerValue(headers, "Event"), headerValue(headers, "Site")]
        .filter((x) => x)
        .join(", ");
    const date = displayDate(headerValue(headers, "Date"));
    const round = headerValue(headers, "Round");
    return [place, date, round && `Round ${round}`]
        .filter((x) => x)
        .join(" · ");
}

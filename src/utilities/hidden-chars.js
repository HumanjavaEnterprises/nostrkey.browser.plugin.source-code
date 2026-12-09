/**
 * hidden-chars — characters that draw nothing but are still in the text: zero-width marks, direction controls,
 * invisible "tag" characters (which can spell out a whole hidden message), control characters and runs of
 * variation selectors. Text with them can say one thing on screen and another to whoever decodes it.
 *
 * Where text is about to be SIGNED, mark them (a signature covers the exact text, so what is shown must be what is
 * signed). Where text is only DISPLAYED or about to be published from a form, remove them.
 *
 * The character list follows the browser harness's untrusted-text policy (cleanChars). Kept on purpose:
 *  - ZWJ/ZWNJ (U+200C/D) between two visible non-ASCII characters (emoji, scripts that need them). Anywhere
 *    else, including next to ASCII or next to another hidden character, they count as hidden.
 *  - One variation selector after a character (emoji presentation); a run of them, or one at the start, counts.
 *  - Tag characters inside a subdivision flag (U+1F3F4 + tag letters + U+E007F, e.g. the England flag).
 *  - Hangul and Braille fillers draw as blank space; the prompt's blank-line handling deals with those.
 */

const DIRECTION = '\\u061C\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069';
const INVISIBLE = '\\u00AD\\u034F\\u180E\\u200B\\u2060-\\u2065\\u206A-\\u206F\\uFEFF\\uFFF9-\\uFFFB\\u{1D173}-\\u{1D17A}';
const CONTROLS = '\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F-\\u009F';
const TAGS = '\\u{E0000}-\\u{E007F}';
const VS = '[\\uFE00-\\uFE0F\\u{E0100}-\\u{E01EF}]';

// A joiner is kept only between two visible non-ASCII characters (emoji, Indic and Arabic scripts need it there).
const NEIGHBOUR = `[^\\x00-\\x7F${DIRECTION}${INVISIBLE}${CONTROLS}${TAGS}\\u200B-\\u200D]`;
const KEPT_JOINER = `(?<=${NEIGHBOUR})[\\u200C\\u200D](?=${NEIGHBOUR})`;

const FLAG = /\u{1F3F4}[\u{E0061}-\u{E007A}\u{E0030}-\u{E0039}]{2,6}\u{E007F}/gu;
// One alternation, so a run of mixed hidden characters is matched as a single run.
const ONE = `[${DIRECTION}${INVISIBLE}${CONTROLS}${TAGS}\\uD800-\\uDFFF]`
    + `|(?!${KEPT_JOINER})[\\u200C\\u200D]`
    + `|^${VS}|(?<=${VS})${VS}`;
const RUN = new RegExp(`(?:${ONE})+`, 'gu');
const TAG_ONLY = new RegExp(`^[${TAGS}]+$`, 'u');

const PROTECT = '\u{F0000}'; // private use, never in hidden lists; stands in for a flag while scanning
const hex = (c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;

function withFlagsProtected(text, fn) {
    const flags = [];
    const masked = text.replace(FLAG, (m) => { flags.push(m); return PROTECT; });
    let i = 0;
    return fn(masked).replace(/\u{F0000}/gu, () => flags[i++] ?? '');
}

/** How a run of hidden characters is drawn on a signing prompt. */
function mark(run) {
    const chars = [...run];
    if (TAG_ONLY.test(run)) {
        // Tag characters mirror ASCII (U+E0020..E007E); show the message they carry.
        const said = chars.map((c) => c.codePointAt(0) - 0xE0000).filter((n) => n >= 0x20 && n <= 0x7E)
            .map((n) => String.fromCharCode(n)).join('');
        return said ? `[hidden text: "${said}"]` : `[${chars.length} hidden characters]`;
    }
    if (chars.length === 1) return `[${hex(chars[0])}]`;
    const kinds = [...new Set(chars.map(hex))];
    const named = kinds.length <= 3 ? `: ${kinds.join(' ')}` : '';
    return `[${chars.length} hidden characters${named}]`;
}

/** Every hidden character drawn as a visible mark: "[U+200B]", "[80 hidden characters: U+200B U+200C]". */
export function markHidden(text) {
    const s = typeof text === 'string' ? text : String(text ?? '');
    return withFlagsProtected(s, (m) => m.replace(RUN, mark));
}

/** The text with every hidden character removed. */
export function stripHidden(text) {
    const s = typeof text === 'string' ? text : String(text ?? '');
    return withFlagsProtected(s, (m) => m.replace(RUN, ''));
}

/** How many hidden characters the text holds (code points). */
export function countHidden(text) {
    const s = typeof text === 'string' ? text : String(text ?? '');
    let n = 0;
    withFlagsProtected(s, (m) => m.replace(RUN, (run) => { n += [...run].length; return ''; }));
    return n;
}

/** Hidden characters in every string of a value (keys included), e.g. a whole event. */
export function countHiddenDeep(value) {
    let n = 0;
    const walk = (v) => {
        if (typeof v === 'string') n += countHidden(v);
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { n += countHidden(k); walk(x); }
    };
    walk(value);
    return n;
}

/** Plain-language warning, or '' when there are none. */
export function hiddenWarning(n, where = 'This event') {
    if (!n) return '';
    return `${where} contains ${n} hidden character${n === 1 ? '' : 's'}, shown below as marks in [brackets]. `
        + 'Hidden characters can carry a message you would not see.';
}

/**
 * relay-pool — the two lists the Relays component shows for one identity:
 *
 *   mine:   this identity's relays, each marked 'delete' (no other identity and
 *           no NostrKey list has it: removing it makes it disappear) or 'remove'
 *           (it is also used elsewhere: removing it puts it back in `across`).
 *   across: relays available to add, from the user's other identities, NostrKey's
 *           own relays and the recommended set, minus those already in `mine`.
 *
 * Delete vs Remove is decided by where a relay is used, not by how it was added,
 * so it stays right after a reload. Pure: no storage, no network.
 */
import { normaliseRelayUrl } from './relay-select.js';

/** Relays NostrKey uses for itself (keep in step with DEFAULT_BUNKER_RELAYS in background.js; a test checks). */
export const NOSTRKEY_RELAYS = Object.freeze([
    Object.freeze({ url: 'wss://relay.nostrkey.com', use: 'NostrKey remote signing and profiles' }),
]);

/**
 * Public directories other apps look up profiles and relay lists in. A saved profile (kind 0),
 * follow list (kind 3) or relay list (kind 10002) is also copied here. Copies only: never counted
 * as a save, never read from, never added to an identity's own relays.
 */
export const DIRECTORY_RELAYS = Object.freeze(['wss://purplepag.es']);
export const DIRECTORY_KINDS = Object.freeze(new Set([0, 3, 10002]));

/** One spelling per relay, so 'wss://Relay.x/' and 'wss://relay.x' are the same relay. */
export const relayKey = (url) => normaliseRelayUrl(typeof url === 'string' ? url : '', { strict: false });

const hrefOf = (r) => (typeof r === 'string' ? r : r instanceof URL ? r.href : r?.url);

/**
 * @param {object} o
 * @param {Array<{relays?: Array<{url:string, read?:boolean, write?:boolean}>}>} o.profiles
 * @param {number} o.index            the identity being edited
 * @param {Array<URL|string>} [o.recommended]
 * @param {ReadonlyArray<{url:string, use:string}>} [o.nostrkey]
 * @returns {{ mine: Array<{url:string, key:string, read:boolean, write:boolean, at:number,
 *             action:'delete'|'remove', usedBy:number}>,
 *             across: Array<{url:string, key:string, usedBy:number, nostrkey:string|null, recommended:boolean}> }}
 */
export function relayPool({ profiles, index, recommended = [], nostrkey = NOSTRKEY_RELAYS }) {
    const list = Array.isArray(profiles) ? profiles : [];
    const others = new Map(); // key -> { url, identities: Set<profile index> }
    list.forEach((p, i) => {
        if (i === index) return;
        for (const r of Array.isArray(p?.relays) ? p.relays : []) {
            const key = relayKey(r?.url);
            if (!key) continue;
            const o = others.get(key) ?? { url: key, identities: new Set() };
            o.identities.add(i);
            others.set(key, o);
        }
    });
    const nk = new Map();
    for (const r of nostrkey) { const key = relayKey(r.url); if (key) nk.set(key, r.use); }
    const rec = new Set();
    for (const r of recommended) { const key = relayKey(hrefOf(r)); if (key) rec.add(key); }

    const mine = [];
    const seen = new Set();
    const own = Array.isArray(list[index]?.relays) ? list[index].relays : [];
    own.forEach((r, at) => {
        const key = relayKey(r?.url);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const usedBy = others.get(key)?.identities.size ?? 0;
        const shared = usedBy > 0 || nk.has(key) || rec.has(key);
        mine.push({ url: r.url, key, read: !!r.read, write: !!r.write, at, action: shared ? 'remove' : 'delete', usedBy });
    });

    const across = [];
    const add = (key) => {
        if (seen.has(key)) return;
        seen.add(key);
        across.push({ url: key, key, usedBy: others.get(key)?.identities.size ?? 0, nostrkey: nk.get(key) ?? null, recommended: rec.has(key) });
    };
    // NostrKey's own first, then the user's other identities, then the recommended set.
    for (const key of nk.keys()) add(key);
    for (const key of others.keys()) add(key);
    for (const key of rec) add(key);
    return { mine, across };
}

/** Plain-language line for an `across` row. */
export function acrossNote(row) {
    const parts = [];
    if (row.nostrkey) parts.push(`Used by NostrKey: ${row.nostrkey}`);
    if (row.usedBy === 1) parts.push('Used by 1 other identity');
    else if (row.usedBy > 1) parts.push(`Used by ${row.usedBy} other identities`);
    if (row.recommended && !row.nostrkey && row.usedBy === 0) parts.push('Recommended');
    return parts.join(' · ');
}

# My Anki — Design

Date: 2026-12-02

## Intent

A small personal flashcard app in the spirit of Anki, for learning German
workshop vocabulary (welding, tank building, safety, everyday phrases at work).
Each entry has a German word or phrase, a Persian meaning, a Russian meaning,
and a German example sentence.

The user studies on a desktop at home and on a phone. The app must work offline
once loaded, and keep all data locally in the browser (IndexedDB). It is a
single-user tool; nobody else logs in.

## Goals

- Study cards with spaced repetition (Anki-style: Again / Hard / Good / Easy).
- Bulk-import entries in the user's existing format and split the "back" into
  Persian / Russian / example automatically.
- Display settings per deck: direction, which fields show, hints, limits.
- Installable PWA on desktop and phone; opens and works with no internet.
- Move data between devices with a backup file (export / import).
- German text-to-speech.

## Non-goals

- No automatic sync between devices, no accounts, no backend. (Chosen by the
  user: manual backup file. Data layout should not prevent adding sync later.)
- No Anki `.apkg` import/export, no images/audio files on cards, no rich-text
  card templates, no add-ons.
- No Persian UI. The interface is English; only card content is Persian /
  Russian / German.

## Anti-goals

- Losing study data silently (e.g. a restore that overwrites without asking,
  or a parser that drops lines without telling the user).
- Needing the internet to open or study.
- A cluttered review screen on the phone.

## Constraints

- React + TypeScript (user's request).
- All data in IndexedDB.
- Hosted on GitHub Pages (user has a GitHub account), so the app is static
  files and must work under a sub-path (`/<repo-name>/`).
- Mixed-direction text: UI is LTR English; Persian content renders RTL
  (`dir="rtl"`), Russian/German LTR. Use `dir="auto"` or explicit per field.

## Approaches considered

1. **Vite + React + TS + Dexie + vite-plugin-pwa + ts-fsrs** — chosen (builder's
   call, user handed over the stack). Static output fits GitHub Pages; Dexie
   gives a simple, reliable IndexedDB layer with schema versions; ts-fsrs is a
   maintained implementation of FSRS, the scheduler modern Anki uses.
2. Next.js — rejected: server features unused, static export adds friction.
3. Raw IndexedDB (or `idb`) without Dexie, hand-written SM-2 — rejected: more
   code and more room for bugs, for no gain.

Device sync options considered: manual backup file (**chosen by user**),
cloud sync via Supabase/Firebase, sync of cards only. Hosting options:
**GitHub Pages (chosen by user)**, Netlify/Cloudflare drag-and-drop, local only.

## Data model

```ts
Deck {
  id: string; name: string; createdAt: number;
  settings: DeckSettings;
}

DeckSettings {
  direction: 'de-to-meaning' | 'meaning-to-de' | 'both';
  showPersian: boolean;      // default true
  showRussian: boolean;      // default true
  showExample: boolean;      // default true (on the back)
  exampleAsHint: boolean;    // default false: show example on the front,
                             // with the target word blanked out ("___") when
                             // studying meaning→German so it doesn't give the
                             // answer away; shown as-is for German→meaning
  newPerDay: number;         // default 20
  reviewsPerDay: number;     // default 200
  autoPlayAudio: boolean;    // default false: speak German when it appears
}

Note {                       // one imported line / one entry
  id: string; deckId: string;
  german: string; persian: string; russian: string; example: string;
  createdAt: number; updatedAt: number;
}

Card {                       // scheduling unit; two per note
  id: string; noteId: string; deckId: string;
  direction: 'forward' | 'reverse';   // forward = German on front
  // FSRS fields as ts-fsrs Card: due, stability, difficulty, elapsed_days,
  // scheduled_days, reps, lapses, state, last_review
}

ReviewLog { id; cardId; rating; reviewedAt; ...ts-fsrs ReviewLog fields }

AppSettings { theme: 'light' | 'dark' | 'system'; fontScale: number }
```

*(Builder's call)* `Card` also carries `updatedAt`, so a merge-style restore
or sync could be added later without a data migration.

Every note always gets both a forward and a reverse card. The deck's
`direction` setting decides which of them are *active* in review and counts;
switching direction never deletes cards or their history.

Indexes: cards by `[deckId+due]`, by `noteId`; notes by `deckId`, and
`[deckId+german]` for duplicate detection.

IDs are random UUIDs (keeps a future sync possible).

## Import format and parsing

Input is pasted text (or a `.txt`/`.csv` file), one entry per line:

```
"die Schicht";"شیفتсменаDie Frühschicht fängt um sechs an."
```

- Fields separated by `;`, each field may be wrapped in `"`; `""` inside a
  quoted field is a literal quote. Empty lines are ignored.
- **Two fields** → German + combined back. The back is split by script:
  - Persian = text before the first Cyrillic letter (U+0400–U+04FF).
  - Russian = from the first Cyrillic letter up to the first Latin letter
    (A–Z, a–z, incl. ä ö ü ß and other Latin letters) that comes after it.
  - Example = the rest. *(Builder's call)* If the characters right before
    that Latin letter are an opening quote (`„ " « '`) or digits, they belong
    to the example, so an example like `„Achtung“ …` or `2 Stück …` isn't cut.
  - Known limit *(builder's call)*: a Russian meaning that itself contains
    Latin letters (e.g. "MAG-сварка") would be cut early. The editable preview
    is the fix for such rare lines; no extra rules.
  - Each part trimmed. Punctuation stays with the part it is in
    (e.g. `"مواظب! / خطر!"`, `"Внимание! / Осторожно!"`).
  - Fallbacks: no Cyrillic → Persian = text before the first Latin letter,
    Russian empty, example = rest. No Latin after Russian → example empty.
- **Four fields** → German; Persian; Russian; example taken as-is (lets the
  user import already-separated data).
- Any other field count, or an empty German field → the line is marked invalid.

Import flow: paste / choose file → pick target deck (or create one) → preview
table with the four columns, editable cells, per-row status (OK, Duplicate,
Invalid). Duplicates (same German text in the same deck, case-sensitive,
trimmed) default to "skip"; the user can switch a duplicate to "update existing
note" (keeps its review history). Nothing is saved until the user confirms. A
summary shows how many were added / updated / skipped / invalid.

All 90 lines in the user's sample must parse into four non-empty parts.
The sample was pasted in the design conversation; the builder saves it
verbatim (UTF-8) as a test fixture, e.g. `src/import/__fixtures__/sample.txt`.

File reading *(builder's call)*: decode as UTF-8, strip a BOM, accept `\r\n`.
A tab is accepted as a field separator too (so Anki "notes in plain text"
exports work); lines starting with `#` are ignored.

## What each card side shows *(builder's call)*

- **Forward (German → meaning)**: front = German (plus the example, if
  `exampleAsHint`). Back = front stays visible, then a divider, then the
  enabled fields: Persian, Russian, example.
- **Reverse (meaning → German)**: front = the enabled meanings (Persian and/or
  Russian), plus the example with the German word blanked, if `exampleAsHint`.
  Back = front stays visible, then German, then the example (if enabled).
- `showPersian` / `showRussian` apply to both sides. Deck settings don't let
  both be off. If a note's enabled meanings are all empty, the front falls
  back to whichever meaning field has text, so a front is never blank.

## Scheduling

- ts-fsrs with its default parameters, desired retention 0.9, learning steps
  as ts-fsrs defaults (short intervals for new / failed cards).
- Buttons: Again, Hard, Good, Easy, each labeled with its next interval.
- Daily limits per deck: `newPerDay` new cards introduced, `reviewsPerDay`
  reviews. The study day rolls over at 04:00 local time (like Anki).
- Queue order: due learning cards first, then due reviews, then new cards
  (new cards in import order). Forward and reverse cards of the same note are
  not shown in the same session (the second one is deferred to the next day),
  like Anki's "bury siblings".
- Undo last answer (one step) during a session.

## Screens

Mobile-first, responsive; bottom nav on phone, sidebar or top nav on desktop.

1. **Decks (home)** — list of decks with New / Due counts; Study button;
   create / rename / delete deck (delete asks for confirmation).
2. **Study** — front of card; Show answer; back shows the enabled fields
   (Persian RTL, Russian, example in italics) each on its own line; 🔊 next to
   German text; four rating buttons. Large touch targets. Keyboard on desktop:
   Space/Enter = show answer / Good, 1–4 = ratings, Ctrl+Z = undo.
   "Done for today" screen when the queue is empty.
3. **Add** — two tabs: single entry form (four fields) and bulk import
   (described above).
4. **Browse** — search across all four fields, filter by deck; edit a note,
   delete a note (and its cards), see per-card state (new / learning / review,
   next due date). Reset a card's progress.
5. **Deck settings** — the DeckSettings fields above.
6. **Settings** — theme, font size, backup/restore, storage status.
7. **Stats** (simple) — per deck: total cards, new, learning, mature (interval
   ≥ 21 days), reviews done today, due tomorrow.

## Text-to-speech

Web Speech API (`speechSynthesis`) with a `de-DE` voice. The 🔊 button speaks
the German word / phrase; another 🔊 speaks the example sentence. If the
device has no German voice, the buttons are hidden. No network required on
devices that ship offline voices.

## Backup / restore

- **Export**: downloads `my-anki-backup-YYYY-MM-DD.json` containing a format
  version and all tables (decks, notes, cards, review logs, app settings).
- **Import backup**: reads such a file, shows what it contains (deck and card
  counts, export date), and after an explicit confirmation **replaces all data
  on this device**. Validates the file first; a bad file changes nothing.
- Settings shows the date of the last export, and a gentle reminder if the
  last export is older than 7 days.

## Offline / PWA

- vite-plugin-pwa, `registerType: 'autoUpdate'`-style behavior but with a
  visible "New version available — reload" prompt so an update never
  interrupts a study session.
- App shell precached; works fully offline after first load.
- Web app manifest with name "My Anki", icons, `display: standalone`.
- On first run call `navigator.storage.persist()` to reduce the chance the
  browser evicts the data; Settings shows whether storage is persistent.
  (iOS Safari can clear data of sites not added to the Home Screen — the
  Settings page notes this and recommends installing + regular backups.)

## Deploy

- Git repository; GitHub Actions workflow builds and deploys to GitHub Pages on
  push to `main`. Vite `base` set to `/<repo-name>/`.
- The user creates the GitHub repo (or the builder does it with the user's
  `gh` login, if available) and enables Pages → "GitHub Actions" as source.

## Testing

- Unit tests (Vitest) for the import parser — including all 90 sample lines —
  and for queue building / daily limits / day rollover.
- Manual check in a browser: import sample, study a few cards, change deck
  settings, export → wipe → restore, reload offline.

## Left to the builder

- Styling approach and component structure (keep it light; no heavy UI kit
  required).
- Icons, colors, exact layout details, as long as the phone layout is clean.
- Exact Dexie schema/version numbering and file layout.
- Which ts-fsrs version, as long as it supports the behavior above.

export type GameKind =
  | 'riddle' | 'wordle' | 'song' | 'map' | 'quiz' | 'timeline' | 'anagram' | 'treasure'
  | 'morse' | 'zoom' | 'memory' | 'emoji' | 'hangman' | 'cipher' | 'hotcold'
  | 'truths' | 'chain' | 'suspects' | 'einstein' | 'wavelength' | 'unwrap' | 'postcard'
  | 'paintdoor' | 'doormemory' | 'wreath' | 'plate'
  | 'frost' | 'jigsaw' | 'spotdiff' | 'rebus' | 'higherlower' | 'lights' | 'thennow'
  | 'tent' | 'market' | 'radio' | 'bottles' | 'treelot' | 'bow' | 'breakfast' | 'nicolae'
  | 'oranges' | 'ornaments' | 'pinpoint' | 'procrastinate';

export const GAME_KINDS: { id: GameKind; label: string }[] = [
  { id: 'riddle', label: 'Riddle / question (type the answer)' },
  { id: 'wordle', label: 'Wordle (guess the word)' },
  { id: 'song', label: 'Song guess (melody or audio)' },
  { id: 'map', label: 'Map pin (where was it?)' },
  { id: 'quiz', label: 'Quiz (multiple choice)' },
  { id: 'timeline', label: 'Our timeline (put in order)' },
  { id: 'anagram', label: 'Anagram (unscramble the letters)' },
  { id: 'treasure', label: 'Treasure hunt (code / QR)' },
  { id: 'morse', label: 'Morse lights (decode the blinking)' },
  { id: 'zoom', label: 'Zoom reveal (guess the photo)' },
  { id: 'memory', label: 'Memory match (photo pairs)' },
  { id: 'emoji', label: 'Emoji riddle' },
  { id: 'hangman', label: 'Hangman (save the snowman)' },
  { id: 'cipher', label: 'Cipher wheel (decode the message)' },
  { id: 'hotcold', label: 'Hot & cold (find the spot in a photo)' },
  { id: 'truths', label: 'Two truths and a lie' },
  { id: 'suspects', label: 'The four suspects (who did it?)' },
  { id: 'einstein', label: 'Einstein puzzle (logic grid mystery)' },
  { id: 'wavelength', label: 'Wavelength (set the needle on a scale)' },
  { id: 'unwrap', label: 'Unwrap the chocolate (tear off the foil in time)' },
  { id: 'postcard', label: 'Stamp the postcard (don’t touch the lines)' },
  { id: 'paintdoor', label: 'Paint the door (colour it from memory)' },
  { id: 'doormemory', label: 'Door memory (open the doors in order)' },
  { id: 'wreath', label: 'Decorate the wreath' },
  { id: 'plate', label: 'Number plate riddle (what does the plate mean?)' },
  { id: 'frost', label: 'Breath on the window (rub off the frost, guess the photo)' },
  { id: 'jigsaw', label: 'Jigsaw (put your photo back together)' },
  { id: 'spotdiff', label: 'Spot the difference (in your photo)' },
  { id: 'rebus', label: 'Rebus (pictures + letters = a word)' },
  { id: 'higherlower', label: 'Higher or lower (guess the next number)' },
  { id: 'lights', label: 'Light up the tree (switch every bulb on)' },
  { id: 'thennow', label: 'Then and now (compare two photos)' },
  { id: 'tent', label: 'Hold down the wedding tent (storm!)' },
  { id: 'market', label: 'Christmas market crowd (Craiova)' },
  { id: 'radio', label: 'Find the station (night drive radio)' },
  { id: 'bottles', label: 'Mineral or still? (your bottle photos)' },
  { id: 'treelot', label: 'The perfect tree (before the shop closes)' },
  { id: 'bow', label: 'The jute bow (tie it step by step)' },
  { id: 'breakfast', label: 'Breakfast topics (what came up at the table?)' },
  { id: 'nicolae', label: 'Moș Nicolae’s boots (find the sweets)' },
  { id: 'oranges', label: 'Dried orange slices (slice, blot, oven)' },
  { id: 'ornaments', label: 'Decorate our tree (remember where everything hangs)' },
  { id: 'pinpoint', label: 'Common thread (what links the clue words?)' },
  { id: 'procrastinate', label: 'Overwhelmed (beat procrastination, one step at a time)' },
  { id: 'chain', label: 'Multi-step chain (several games in a row)' },
];

/** Answer stored for memory match (finishing the board is the solution). */
export const MEMORY_DONE = 'memory complete';
/** Answer stored for unwrap the chocolate (getting all the foil off is the solution). */
export const UNWRAP_DONE = 'chocolate unwrapped';
/** Answer stored for stamp the postcard (placing every stamp is the solution). */
export const STAMPS_DONE = 'postcard stamped';
/** Answers stored for door memory and the wreath (finishing the game is the solution). */
export const DOORS_DONE = 'doors remembered';
export const WREATH_DONE = 'wreath decorated';
export const JIGSAW_DONE = 'jigsaw complete';
export const SPOTDIFF_DONE = 'differences found';
export const HL_DONE = 'higher or lower complete';
export const LIGHTS_DONE = 'tree lit';
export const TENT_DONE = 'tent held';
export const MARKET_DONE = 'made it through the market';
export const RADIO_DONE = 'found the folk station';
export const BOTTLES_DONE = 'bottles sorted';
export const TREELOT_DONE = 'tree bought';
export const BOW_DONE = 'bow tied';
export const BREAKFAST_DONE = 'breakfast bingo';
export const NICOLAE_DONE = 'boots full of sweets';
export const ORANGES_DONE = 'oranges dried';
export const ORNAMENTS_DONE = 'tree decorated';
export const PROCRASTINATE_DONE = 'task done';

export interface GameContent {
  prompt?: string;
  /** wordle */
  length?: number;
  /** song: space-separated notes like "E5 E5 E5:2 -" */
  melody?: string;
  tempo?: number;
  audioUrl?: string;
  /** map: the player's starting view */
  center?: [number, number];
  zoom?: number;
  /** quiz */
  questions?: { q: string; options: string[] }[];
  /** timeline (shown shuffled) */
  items?: { id: string; text: string }[];
  /** anagram */
  letters?: string;
  /** morse: dots/dashes, letters separated by spaces, words by " / " */
  morse?: string;
  /** zoom / hotcold: storage path of the photo */
  image?: string;
  /** zoom: where the zoom starts (0–1) and how many steps to zoom out */
  focus?: { x: number; y: number };
  steps?: number;
  /** memory: storage paths of the photos (each becomes a pair) */
  images?: string[];
  /** emoji */
  emojis?: string;
  emojiHints?: string[];
  /** hangman: the answer with letters as "_" (spaces kept) */
  mask?: string;
  /** cipher: the encrypted message */
  cipher?: string;
  /** truths: three statements per round */
  rounds?: { statements: string[] }[];
  /** suspects: four people, each with one structured statement */
  suspects?: { name: string; says: { type: 'did' | 'didnt' | 'lying' | 'truthful'; target: number } }[];
  /** einstein: suspects, categories, structured clues and the question */
  einstein?: import('./einsteinLogic').EinsteinPuzzle;
  /** wavelength: the two ends of the scale and the clue */
  spectrum?: { left: string; right: string; clue: string };
  /** unwrap: taps allowed (3–12), tearer speed (1 slow – 3 fast), difficulty (1 very easy – 4 hard), text on the chocolate */
  foil?: { taps?: number; speed?: number; difficulty?: number; message?: string };
  /** postcard: stamps to place (2–5), speed (1 slow – 3 fast), difficulty (1 very easy – 4 hard), message written on it */
  postcard?: { stamps?: number; speed?: number; difficulty?: number; message?: string };
  /** paintdoor: which door, its colours per part, seconds to look (0 = always visible), an optional photo to match */
  paint?: { design?: number; colors?: Record<string, string>; show?: number; photo?: string };
  /** doormemory: doors on the street (4 or 6), rounds to win (2–8), speed (1 slow – 3 fast) */
  doors?: { count?: number; rounds?: number; speed?: number };
  /** wreath: how many of each decoration, and the message on the sign */
  wreath?: { bows?: number; cones?: number; oranges?: number; mistletoe?: number; message?: string };
  /** plate: the plate text (parts split at spaces), a clue per part, retro look, clues unlocked by wrong guesses */
  plate?: { text?: string; clues?: string[]; retro?: boolean; earnClues?: boolean };
  /** frost: how fast the window freezes over again (1 slow – 3 fast); the photo is `image` */
  frost?: { speed?: number };
  /** jigsaw: pieces per side (3–5), show a faint guide picture; the photo is `image` */
  jigsaw?: { size?: number; guide?: boolean };
  /** spotdiff: the differences marked on `image` */
  spots?: import('./SpotDiff').DiffSpot[];
  /** rebus: one rebus per line, e.g. "🐝 + LIEVE" (extra clues go in emojiHints) */
  rebus?: string;
  /** higherlower: the cards, the question, the button words, and whether to shuffle */
  hl?: { items?: import('./HigherLower').HLItem[]; question?: string; up?: string; down?: string; shuffle?: boolean };
  /** lights: difficulty (1 easy – 3 hard) */
  lights?: { difficulty?: number };
  /** thennow: the old and new photos (storage paths), their labels, and the question */
  thennow?: { then?: string; now?: string; thenLabel?: string; nowLabel?: string; question?: string };
  /** tent: seconds to hold on (15–60), pegs (4 or 5), difficulty (1–3), the toast at the end */
  tent?: { seconds?: number; pegs?: number; difficulty?: number; toast?: string };
  /** market: trips to the stall (1–3), difficulty (1–3), the stall's name */
  market?: { trips?: number; difficulty?: number; stall?: string };
  /** radio: the folk station's name and frequency, show names on the display, describe what's playing,
   *  and an optional uploaded recording (storage path) + its title for the folk station */
  radio?: { name?: string; freq?: number; names?: boolean; captions?: boolean; song?: string; songTitle?: string };
  /** bottles: the bottle photos (mineral or still), mistakes allowed (0–3) */
  bottles?: { items?: import('./Bottles').BottleItem[]; mistakes?: number };
  /** treelot: ceiling height and star (metres), seconds until the shop closes, difficulty (1–3) */
  treelot?: { ceiling?: number; topper?: number; seconds?: number; difficulty?: number };
  /** bow: difficulty (1–3), the message on the gift tag (`loops` is ignored: always a simple bow) */
  bow?: { loops?: number; difficulty?: number; message?: string };
  /** breakfast: the topics (talked about or not), mistakes allowed (0–2), say how many came up */
  breakfast?: { topics?: import('./Breakfast').BreakfastTopic[]; mistakes?: number; showCount?: boolean };
  /** nicolae: number of boots (3–5), difficulty (1–3), the note Moș Nicolae leaves */
  nicolae?: { boots?: number; difficulty?: number; note?: string };
  /** oranges: difficulty (1–3) */
  oranges?: { difficulty?: number };
  /** ornaments: difficulty (1–3); `image` (optional) is a photo of the real tree shown at the end */
  ornaments?: { difficulty?: number };
  /** pinpoint: up to five clue words, revealed one per wrong guess; `why` is shown once solved */
  pinpoint?: { words?: string[]; why?: string };
  /** procrastinate: the big task, its small steps (2–6), difficulty (1–3) */
  procrastinate?: { task?: string; steps?: string[]; difficulty?: number };
  /** chain: the games, in order */
  parts?: { kind: GameKind; content: GameContent }[];
}

export interface GameProps {
  day: number;
  content: GameContent;
  solved: boolean;
  /** Treasure hunt: a code that arrived via QR link. */
  code?: string;
  /** Set when this game is one step of a chain (0-based). */
  step?: number;
}

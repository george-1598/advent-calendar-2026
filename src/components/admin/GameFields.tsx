import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import QRCode from 'qrcode';
import type { GameContent, GameKind } from '../games/types';
import { parseMelody } from '../games/melody';
import { useMelodyPlayer } from '../games/Song';
import { TILE_ATTRIBUTION, TILE_URL, pinIcon } from '../games/MapPin';
import QuestImage, { uploadQuestAudio, uploadQuestImage } from '../games/QuestImage';
import { useEditorCalendar } from './editorCalendar';
import Dial from '../games/Dial';
import { WAVELENGTH_EXAMPLES } from '../games/wavelengthExamples';
import { CLAIMS, EXAMPLE_SUSPECTS, solve, statementText, type ClaimType, type Suspect } from '../games/suspectsLogic';
import { EXAMPLE_EINSTEIN, EXAMPLE_STORY, SIZE, autoNegative, clueText, questionText, setupProblem, solve as solveEinstein, type Clue, type EinsteinPuzzle, type Ref, type Relation } from '../games/einsteinLogic';
import { MAIN_CALENDAR } from '../../lib/calendars';
import { BOTTLES_DONE, BOW_DONE, BREAKFAST_DONE, NICOLAE_DONE, ORANGES_DONE, ORNAMENTS_DONE, PROCRASTINATE_DONE, DOORS_DONE, GAME_KINDS, TREELOT_DONE, HL_DONE, JIGSAW_DONE, LIGHTS_DONE, MARKET_DONE, RADIO_DONE, TENT_DONE, MEMORY_DONE, SPOTDIFF_DONE, STAMPS_DONE, UNWRAP_DONE, WREATH_DONE } from '../games/types';
import { DIFF_EFFECTS, DiffPhoto, type DiffSpot } from '../games/SpotDiff';
import { useImageUrl } from '../games/QuestImage';
import { usePhotoSize } from '../games/photoSize';
import { RebusLine } from '../games/Rebus';
import type { HLItem } from '../games/HigherLower';
import type { BottleItem } from '../games/Bottles';
import type { BreakfastTopic } from '../games/Breakfast';
import { DOORS, DoorDrawing, PALETTE, encodeColors } from '../games/doorArt';
import { RetroCar, plateParts } from '../games/Plate';
import { plain, toMorse } from '../games/morseCode';

interface Props {
  day: number;
  kind: GameKind;
  content: GameContent;
  answers: string[];
  onChange: (content: GameContent, answers: string[]) => void;
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const shuffled = <T,>(xs: T[], differentFrom?: string) => {
  for (let tries = 0; tries < 10; tries++) {
    const out = [...xs].sort(() => Math.random() - 0.5);
    if (!differentFrom || JSON.stringify(out) !== differentFrom || xs.length < 2) return out;
  }
  return [...xs].reverse();
};

const parseList = (a: string): string[] => {
  try {
    const v = JSON.parse(a);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

/** Tidy answers before saving (chains keep one JSON list per step). */
export function cleanAnswers(kind: GameKind, answers: string[]): string[] {
  if (kind === 'chain') return answers.map((a) => JSON.stringify(parseList(a).map((x) => x.trim()).filter(Boolean)));
  return answers.map((a) => a.trim()).filter(Boolean);
}

/** Returns an error message if the game isn't playable yet. */
export function validateGame(kind: GameKind, content: GameContent, answers: string[]): string | null {
  switch (kind) {
    case 'wavelength': {
      const sp = content.spectrum;
      if (!sp?.left.trim() || !sp?.right.trim()) return 'Write both ends of the scale.';
      if (!sp.clue.trim()) return 'Write the clue.';
      return /^\d+(\.\d+)?,\d+$/.test(answers[0] ?? '') ? null : 'Set the secret spot on the dial.';
    }
    case 'einstein': {
      const pz = content.einstein;
      if (!pz) return 'Set up the puzzle.';
      const problem = setupProblem(pz);
      if (problem) return problem;
      const r = solveEinstein(pz);
      if (!r.solutions) return 'No arrangement fits all the clues — one of them contradicts the others.';
      if (r.answer === null) return 'The clues allow more than one answer — add or change a clue.';
      return answers[0] === String(r.answer) ? null : 'The answer is out of date — change any field to refresh it.';
    }
    case 'suspects': {
      const sus = (content.suspects ?? []) as Suspect[];
      if (sus.length !== 4) return 'Add the four suspects.';
      if (sus.some((x) => !x.name.trim())) return 'Every suspect needs a name.';
      if (new Set(sus.map((x) => x.name.trim().toLowerCase())).size !== 4) return 'Give the suspects different names.';
      const fits = solve(sus);
      if (fits.length !== 1) return fits.length ? 'More than one suspect fits — change a statement.' : 'No suspect fits — change a statement.';
      return answers[0] === String(fits[0].culprit) ? null : 'The answer is out of date — change any field to refresh it.';
    }
    case 'truths': {
      const rounds = content.rounds ?? [];
      if (!rounds.length) return 'Add at least one round.';
      if (rounds.some((r) => r.statements.length !== 3 || r.statements.some((x) => !x.trim()))) return 'Every round needs three statements.';
      return null;
    }
    case 'chain': {
      const parts = content.parts ?? [];
      if (parts.length < 2) return 'A chain needs at least two steps.';
      for (let i = 0; i < parts.length; i++) {
        const problem = validateGame(parts[i].kind, parts[i].content ?? {}, cleanAnswers(parts[i].kind, parseList(answers[i] ?? '[]')));
        if (problem) return `Step ${i + 1}: ${problem}`;
      }
      return null;
    }
    case 'wordle':
      return /^[A-Za-z]{2,10}$/.test(answers[0] ?? '') ? null : 'The secret word must be 2–10 letters (no spaces or accents).';
    case 'song':
      if (!content.melody && !content.audioUrl) return 'Add a melody or an audio link.';
      if (content.melody && parseMelody(content.melody).errors.length) return 'The melody has notes I can’t read.';
      return answers.length ? null : 'Add at least one accepted song name.';
    case 'map':
      return answers[0] ? null : 'Tap the map to set the spot.';
    case 'quiz': {
      const qs = content.questions ?? [];
      if (!qs.length) return 'Add at least one question.';
      if (qs.some((q) => !q.q.trim() || q.options.filter((o) => o.trim()).length < 2)) return 'Every question needs text and at least two options.';
      return null;
    }
    case 'timeline':
      return (content.items ?? []).length >= 2 ? null : 'Add at least two moments.';
    case 'anagram':
      return answers[0]?.trim() ? null : 'Add the answer to scramble.';
    case 'morse':
      return content.morse ? null : 'Add the message to blink.';
    case 'zoom':
      if (!content.image) return 'Upload a photo.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'unwrap':
      return answers[0] === UNWRAP_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'postcard':
      return answers[0] === STAMPS_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'lights':
      return answers[0] === LIGHTS_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'bottles': {
      const n = (content.bottles?.items ?? []).filter((b) => b.image).length;
      if (n < 2) return 'Add at least two bottle photos.';
      return answers[0] === BOTTLES_DONE ? null : 'Change any setting to finish setting up the game.';
    }
    case 'breakfast': {
      const ts = (content.breakfast?.topics ?? []).filter((t) => t.text?.trim());
      if (ts.length < 3) return 'Add at least three topics.';
      if (!ts.some((t) => t.discussed)) return 'Mark at least one topic as talked about.';
      if (!ts.some((t) => !t.discussed)) return 'Add at least one topic that did not come up, or it’s too easy.';
      return answers[0] === BREAKFAST_DONE ? null : 'Change any setting to finish setting up the game.';
    }
    case 'oranges':
      return answers[0] === ORANGES_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'ornaments':
      return answers[0] === ORNAMENTS_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'pinpoint':
      if ((content.pinpoint?.words ?? []).filter((w) => w.trim()).length < 2) return 'Add at least two clue words.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'procrastinate':
      if ((content.procrastinate?.steps ?? []).filter((w) => w.trim()).length < 2) return 'Add at least two small steps.';
      return answers[0] === PROCRASTINATE_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'nicolae':
      return answers[0] === NICOLAE_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'treelot':
      return answers[0] === TREELOT_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'bow':
      return answers[0] === BOW_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'tent':
      return answers[0] === TENT_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'market':
      return answers[0] === MARKET_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'radio':
      return answers[0] === RADIO_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'thennow':
      if (!content.thennow?.then || !content.thennow?.now) return 'Upload both photos.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'rebus':
      if (!content.rebus?.trim()) return 'Write the rebus.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'higherlower': {
      const items = (content.hl?.items ?? []).filter((i) => i.label?.trim() && Number.isFinite(i.value));
      if (items.length < 3) return 'Add at least three cards, each with a name and a number.';
      return answers[0] === HL_DONE ? null : 'Change any setting to finish setting up the game.';
    }
    case 'frost':
      if (!content.image) return 'Upload a photo.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'jigsaw':
      if (!content.image) return 'Upload a photo.';
      return answers[0] === JIGSAW_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'spotdiff':
      if (!content.image) return 'Upload a photo.';
      if (!(content.spots ?? []).length) return 'Tap the photo to add at least one difference.';
      return answers[0] === SPOTDIFF_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'plate':
      if (!plateParts(content.plate?.text ?? '').length) return 'Type the number plate.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'doormemory':
      return answers[0] === DOORS_DONE ? null : 'Change any setting to finish setting up the game.';
    case 'wreath': {
      const w = content.wreath ?? {};
      if ((w.bows ?? 5) + (w.cones ?? 3) + (w.oranges ?? 2) + (w.mistletoe ?? 3) < 1) return 'Add at least one decoration.';
      return answers[0] === WREATH_DONE ? null : 'Change any setting to finish setting up the game.';
    }
    case 'paintdoor': {
      const design = DOORS[content.paint?.design ?? 0] ?? DOORS[0];
      const colors = { ...design.example, ...(content.paint?.colors ?? {}) };
      return answers[0] === encodeColors(design, colors) ? null : 'Change any setting to finish setting up the game.';
    }
    case 'memory':
      return (content.images ?? []).length >= 3 ? null : 'Upload at least 3 photos (each becomes a pair).';
    case 'emoji':
      if (!content.emojis?.trim()) return 'Add the emojis.';
      return answers.length ? null : 'Add at least one accepted answer.';
    case 'hangman':
      return plain(answers[0] ?? '').replace(/ /g, '').length >= 2 ? null : 'Add the word or phrase to guess.';
    case 'cipher':
      return content.cipher ? null : 'Add the secret message.';
    case 'hotcold':
      if (!content.image) return 'Upload a photo.';
      return answers[0] ? null : 'Tap the photo to hide the spot.';
    default:
      return answers.length ? null : 'Add at least one accepted answer.';
  }
}

export default function GameFields({ day, kind, content, answers, onChange }: Props) {
  const setContent = (patch: Partial<GameContent>) => onChange({ ...content, ...patch }, answers);
  const prompt = (label: string, placeholder: string, rows = 3) => {
    // Only real examples ("e.g. …"), not instructions like "What the player sees".
    const example = /^e\.g\./.test(placeholder) ? placeholder.replace(/^e\.g\.\s*/, '') : '';
    return (
      <label>
        <span className="admin-label-row">
          {label}
          {!content.prompt?.trim() && example && (
            <button type="button" className="admin-example" onClick={(e) => (e.preventDefault(), setContent({ prompt: example }))}>
              ✨ Use the example
            </button>
          )}
        </span>
        <textarea rows={rows} value={content.prompt ?? ''} onChange={(e) => setContent({ prompt: e.target.value })} placeholder={placeholder} />
      </label>
    );
  };
  const answerList = (label: string, placeholder: string) => (
    <label>
      <span>{label}</span>
      <textarea rows={3} value={answers.join('\n')} onChange={(e) => onChange(content, e.target.value.split('\n'))} placeholder={placeholder} />
      <small>One per line. Capitals, accents, spaces and punctuation are ignored.</small>
    </label>
  );

  switch (kind) {
    case 'wordle':
      return (
        <>
          {prompt('Text above the board (optional)', 'e.g. A word that describes our first trip', 2)}
          <label>
            <span>Secret word</span>
            <input
              value={answers[0] ?? ''}
              onChange={(e) => {
                const w = e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 10);
                onChange({ ...content, length: w.length || 5 }, [w]);
              }}
              placeholder="MERRY"
            />
            <small>{(answers[0] ?? '').length || 0} letters · players get 6 tries per board</small>
          </label>
        </>
      );
    case 'song':
      return <SongFields content={content} answers={answers} onChange={onChange} prompt={prompt} answerList={answerList} />;
    case 'map':
      return (
        <>
          {prompt('Question', 'e.g. Where did we have our first date?', 2)}
          <MapFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'quiz':
      return (
        <>
          {prompt('Intro (optional)', 'e.g. How well do you know us?', 2)}
          <QuizFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'timeline':
      return (
        <>
          {prompt('Intro (optional)', 'e.g. Put our adventures in order', 2)}
          <TimelineFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'anagram': {
      const answer = answers[0] ?? '';
      const scramble = (a: string) => shuffled([...a.replace(/\s+/g, '').toUpperCase()], JSON.stringify([...a.replace(/\s+/g, '').toUpperCase()])).join('');
      return (
        <>
          {prompt('Clue (optional)', 'e.g. Where we’re going in January ✈️', 2)}
          <label>
            <span>Answer</span>
            <input value={answer} onChange={(e) => onChange({ ...content, letters: scramble(e.target.value) }, [e.target.value])} placeholder="e.g. PARIS" />
          </label>
          <div className="admin-preview-row">
            <span>Letters they get:</span>
            <strong className="admin-letters">{content.letters || '—'}</strong>
            <button type="button" className="admin-link" onClick={() => setContent({ letters: scramble(answer) })} disabled={!answer}>
              Reshuffle
            </button>
          </div>
        </>
      );
    }
    case 'morse':
      return (
        <>
          {prompt('Text (optional)', 'e.g. The Christmas lights are trying to tell you something…', 2)}
          <label>
            <span>Message the lights blink</span>
            <input
              value={answers[0] ?? ''}
              onChange={(e) => onChange({ ...content, morse: toMorse(e.target.value) || undefined }, [e.target.value])}
              placeholder="e.g. LOOK IN THE OVEN"
            />
            <small>Letters and numbers only. Keep it short — Morse is slow to read!</small>
          </label>
          {content.morse && <p className="admin-morse">{content.morse.replace(/\./g, '•').replace(/-/g, '—')}</p>}
        </>
      );
    case 'zoom':
      return (
        <>
          {prompt('Question', 'e.g. Where was this photo taken?', 2)}
          <ImagePicker day={day} value={content.image} preview={false} onChange={(image) => setContent({ image })} />
          {content.image && (
            <FocusPicker
              path={content.image}
              point={content.focus ?? { x: 0.5, y: 0.5 }}
              label="Tap where the zoom should start"
              onPick={(focus) => setContent({ focus })}
            />
          )}
          <label>
            <span>Zoom steps</span>
            <input type="number" min={2} max={8} value={content.steps ?? 5} onChange={(e) => setContent({ steps: Math.max(2, Math.min(8, Number(e.target.value) || 5)) })} />
            <small>Each wrong guess (or “zoom out” tap) reveals one step more.</small>
          </label>
          {answerList('Accepted answers', 'e.g. Paris\nEiffel Tower')}
        </>
      );
    case 'memory': {
      const images = content.images ?? [];
      return (
        <>
          {prompt('Text (optional)', 'e.g. Match our favourite moments', 2)}
          <div className="admin-memory">
            {images.map((path, i) => (
              <figure key={path}>
                <QuestImage path={path} className="admin-thumb" />
                <button type="button" className="admin-link admin-link--danger" onClick={() => onChange({ ...content, images: images.filter((_, k) => k !== i) }, [MEMORY_DONE])}>
                  Remove
                </button>
              </figure>
            ))}
          </div>
          {images.length < 8 && (
            <ImagePicker day={day} label={`Add a photo (${images.length}/8)`} onChange={(p) => p && onChange({ ...content, images: [...images, p] }, [MEMORY_DONE])} />
          )}
          <small>3–8 photos. Each becomes a pair; finding every pair solves the day.</small>
        </>
      );
    }
    case 'emoji':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Which film is this?', 2)}
          <label>
            <span>Emojis</span>
            <input className="admin-emoji" value={content.emojis ?? ''} onChange={(e) => setContent({ emojis: e.target.value })} placeholder="🏠🎄👦🔫🪤" />
          </label>
          <label>
            <span>Extra emoji clues (one per line, revealed after each wrong guess)</span>
            <textarea rows={3} value={(content.emojiHints ?? []).join('\n')} onChange={(e) => setContent({ emojiHints: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder={'✈️👨‍👩‍👧\n😈😈'} />
          </label>
          {answerList('Accepted answers', 'Home Alone')}
        </>
      );
    case 'hangman':
      return (
        <>
          {prompt('Clue (optional)', 'e.g. Our favourite Christmas tradition', 2)}
          <label>
            <span>Word or phrase to guess</span>
            <input
              value={answers[0] ?? ''}
              onChange={(e) => onChange({ ...content, mask: plain(e.target.value).replace(/[a-z0-9]/g, '_') }, [e.target.value])}
              placeholder="e.g. HOT CHOCOLATE"
            />
            <small>Players see {content.mask ? content.mask.replace(/_/g, '▢') : 'one box per letter'}. 6 wrong letters melt the snowman.</small>
          </label>
        </>
      );
    case 'cipher': {
      const encode = (msg: string) => {
        const k = 3 + Math.floor(Math.random() * 20);
        const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        return plain(msg).toUpperCase().replace(/[A-Z]/g, (c) => A[(A.indexOf(c) + k) % 26]);
      };
      return (
        <>
          {prompt('Text (optional)', 'e.g. A secret message from Santa’s elves…', 2)}
          <label>
            <span>Secret message</span>
            <textarea rows={2} value={answers[0] ?? ''} onChange={(e) => onChange({ ...content, cipher: e.target.value.trim() ? encode(e.target.value) : undefined }, [e.target.value])} placeholder="e.g. Your gift is in the blue box" />
          </label>
          <div className="admin-preview-row">
            <span>Players see:</span>
            <strong className="admin-letters">{content.cipher || '—'}</strong>
            <button type="button" className="admin-link" onClick={() => setContent({ cipher: encode(answers[0] ?? '') })} disabled={!answers[0]}>
              New shift
            </button>
          </div>
        </>
      );
    }
    case 'hotcold': {
      const [x, y, r] = (answers[0] ?? '').split(',').map(Number);
      const target = answers[0] ? { x, y } : null;
      const radius = Number.isFinite(r) && r > 0 ? r : 0.06;
      return (
        <>
          {prompt('Question', 'e.g. Where’s the hidden reindeer?', 2)}
          <ImagePicker day={day} value={content.image} preview={false} onChange={(image) => setContent({ image })} />
          {content.image && (
            <FocusPicker
              path={content.image}
              point={target}
              radius={radius}
              label="Tap the spot players have to find"
              onPick={(p) => onChange(content, [`${p.x.toFixed(4)},${p.y.toFixed(4)},${radius}`])}
            />
          )}
          {target && (
            <label>
              <span>How big the spot is</span>
              <input
                type="range"
                min={0.03}
                max={0.15}
                step={0.01}
                value={radius}
                onChange={(e) => onChange(content, [`${x},${y},${e.target.value}`])}
              />
            </label>
          )}
        </>
      );
    }
    case 'truths':
      return (
        <>
          {prompt('Intro (optional)', 'e.g. How well do you really know me? 😏', 2)}
          <TruthsFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'bottles':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Do you know your water? Mineral or still? 💧', 2)}
          <BottlesFields day={day} content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'oranges': {
      const c = content.oranges ?? {};
      return (
        <>
          {prompt('Text (optional)', 'e.g. Time to make the dried orange slices for the tree 🍊', 2)}
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => onChange({ ...content, oranges: { ...c, difficulty: Number(e.target.value) } }, [ORANGES_DONE])}>
              <option value={1}>Easy (slow knife, 4 mistakes)</option>
              <option value={2}>Medium (3 mistakes)</option>
              <option value={3}>Hard (fast knife, 2 mistakes)</option>
            </select>
          </label>
          <small>Slice six even slices, pat them dry on paper towels, set a low oven and flip them when the timer dings. They end up on the tree.</small>
          <FixedAnswer answers={answers} value={ORANGES_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'ornaments': {
      const c = content.ornaments ?? {};
      return (
        <>
          {prompt('Text (optional)', 'e.g. Do you remember how we decorated our tree? 🎄', 2)}
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => onChange({ ...content, ornaments: { ...c, difficulty: Number(e.target.value) } }, [ORNAMENTS_DONE])}>
              <option value={1}>Easy (6 decorations)</option>
              <option value={2}>Medium (9 decorations)</option>
              <option value={3}>Hard (12 decorations)</option>
            </select>
          </label>
          <ImagePicker day={day} label="Photo of our real tree (optional, shown at the end)" value={content.image} onChange={(image) => onChange({ ...content, image }, [ORNAMENTS_DONE])} />
          <small>Players see the decorated tree for a few seconds, then hang the gold baubles, burlap bows, berries, straw stars and amber beads back in the same spots.</small>
          <FixedAnswer answers={answers} value={ORNAMENTS_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'pinpoint': {
      const words = content.pinpoint?.words ?? [];
      return (
        <>
          {prompt('Text (optional)', 'e.g. What do these words have in common? 🔗', 2)}
          <label>
            <span>Clue words (one per line, 2 to 5, hardest first)</span>
            <textarea rows={5} value={words.join('\n')} onChange={(e) => setContent({ pinpoint: { ...content.pinpoint, words: e.target.value.split('\n').slice(0, 5) } })} placeholder={'Needles\nLights\nStar\nAngel\nPresents'} />
            <small>Players see the first word; each wrong guess turns over the next one. Start vague, end obvious.</small>
          </label>
          <label>
            <span>Why these words? (optional, shown once solved)</span>
            <textarea rows={2} value={content.pinpoint?.why ?? ''} onChange={(e) => setContent({ pinpoint: { ...content.pinpoint, why: e.target.value } })} placeholder="I chose this word because it’s a prefix for words like …" />
          </label>
          {answerList('Accepted answers (the link)', 'e.g. Christmas tree\nTree')}
        </>
      );
    }
    case 'procrastinate': {
      const c = content.procrastinate ?? {};
      const set = (patch: Partial<NonNullable<GameContent['procrastinate']>>) => onChange({ ...content, procrastinate: { ...c, ...patch } }, [PROCRASTINATE_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. So much to do before Christmas… where do you even start? 😵‍💫', 2)}
          <label>
            <span>The big task</span>
            <input value={c.task ?? ''} maxLength={48} placeholder="Write the Christmas cards" onChange={(e) => set({ task: e.target.value })} />
          </label>
          <label>
            <span>Small steps (one per line, 2 to 6)</span>
            <textarea rows={4} value={(c.steps ?? []).join('\n')} onChange={(e) => set({ steps: e.target.value.split('\n').slice(0, 6) })} placeholder={'Find the cards\nMake the list\nWrite three cards\nBuy stamps'} />
          </label>
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (few distractions)</option>
              <option value={2}>Medium</option>
              <option value={3}>Hard (notifications everywhere)</option>
            </select>
          </label>
          <small>Distractions pop up and fill the overwhelm meter. Players wave them away, break the task into the small steps, and hold to focus on one step at a time.</small>
          <FixedAnswer answers={answers} value={PROCRASTINATE_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'nicolae': {
      const c = content.nicolae ?? {};
      const set = (patch: Partial<NonNullable<GameContent['nicolae']>>) => onChange({ ...content, nicolae: { ...c, ...patch } }, [NICOLAE_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. It’s the morning of 6 December… did Moș Nicolae come? 🥾', 2)}
          <label>
            <span>Boots by the door</span>
            <select value={c.boots ?? 4} onChange={(e) => set({ boots: Number(e.target.value) })}>
              <option value={3}>3 boots (1 with sweets)</option>
              <option value={4}>4 boots (2 with sweets)</option>
              <option value={5}>5 boots (2 with sweets)</option>
            </select>
          </label>
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (a few slow swaps)</option>
              <option value={2}>Medium</option>
              <option value={3}>Hard (lots of fast swaps)</option>
            </select>
          </label>
          <label>
            <span>Moș Nicolae’s note (shown when the boots are found)</span>
            <input value={c.note ?? ''} maxLength={28} placeholder="Ai fost cuminte! 🎅" onChange={(e) => set({ note: e.target.value })} />
          </label>
          <small>The other boots hold a nuieluşă (a little rod); picking one counts as a wrong try.</small>
          <FixedAnswer answers={answers} value={NICOLAE_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'breakfast':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Were you listening at breakfast this morning? ☕', 2)}
          <BreakfastFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'treelot': {
      const c = content.treelot ?? {};
      const set = (patch: Partial<NonNullable<GameContent['treelot']>>) => onChange({ ...content, treelot: { ...c, ...patch } }, [TREELOT_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. The tree shop closes at 8! Find one that fits our living room 🎄', 2)}
          <div className="admin-hl-words">
            <label>
              <span>Ceiling height (m)</span>
              <input type="number" min={2} max={3.2} step={0.05} value={c.ceiling ?? 2.5} onChange={(e) => set({ ceiling: Number(e.target.value) || 2.5 })} />
            </label>
            <label>
              <span>Star / topper (m)</span>
              <input type="number" min={0} max={0.5} step={0.05} value={c.topper ?? 0.2} onChange={(e) => set({ topper: Number(e.target.value) })} />
            </label>
          </div>
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (25 cm of room, two trees fit)</option>
              <option value={2}>Medium (15 cm of room)</option>
              <option value={3}>Hard (8 cm of room)</option>
            </select>
          </label>
          <label>
            <span>Seconds until the shop closes</span>
            <input type="number" min={30} max={180} value={c.seconds ?? 60} onChange={(e) => set({ seconds: Math.max(30, Math.min(180, Number(e.target.value) || 60)) })} />
            <small>Measuring a tree costs 10 seconds. The seller (1.80 m) stands next to the trees for comparison.</small>
          </label>
          <FixedAnswer answers={answers} value={TREELOT_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'bow': {
      const c = content.bow ?? {};
      const set = (patch: Partial<NonNullable<GameContent['bow']>>) => onChange({ ...content, bow: { ...c, ...patch } }, [BOW_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. Remember the jute bow we made for the tree? Make one again! 🎀', 2)}
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (4 mistakes allowed)</option>
              <option value={2}>Medium (3 mistakes allowed)</option>
              <option value={3}>Hard (2 mistakes, loops must match closely, fast scissors)</option>
            </select>
          </label>
          <label>
            <span>Message on the gift tag (optional)</span>
            <input value={c.message ?? ''} maxLength={16} placeholder="Made by us ❤️" onChange={(e) => set({ message: e.target.value })} />
          </label>
          <small>A simple two-loop bow for the tree. A floppy loop or wonky cut is redone, but too many mistakes ruin the ribbon and count as a wrong try.</small>
          <FixedAnswer answers={answers} value={BOW_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'tent': {
      const c = content.tent ?? {};
      const set = (patch: Partial<NonNullable<GameContent['tent']>>) => onChange({ ...content, tent: { ...c, ...patch } }, [TENT_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. Remember the wedding where the tent flew away? Don’t let it happen again! 🎪', 2)}
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (gentle gusts)</option>
              <option value={2}>Medium</option>
              <option value={3}>Hard (a proper storm)</option>
            </select>
          </label>
          <label>
            <span>Hold on for (seconds)</span>
            <input type="number" min={15} max={60} value={c.seconds ?? 30} onChange={(e) => set({ seconds: Math.max(15, Math.min(60, Number(e.target.value) || 30)) })} />
          </label>
          <label>
            <span>Pegs</span>
            <select value={(c.pegs ?? 4) >= 5 ? 5 : 4} onChange={(e) => set({ pegs: Number(e.target.value) })}>
              <option value={4}>4 pegs</option>
              <option value={5}>5 pegs (one more to watch)</option>
            </select>
          </label>
          <label>
            <span>The toast when the storm passes</span>
            <input value={c.toast ?? ''} maxLength={30} placeholder="Casă de piatră!" onChange={(e) => set({ toast: e.target.value })} />
          </label>
          <FixedAnswer answers={answers} value={TENT_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'market': {
      const c = content.market ?? {};
      const set = (patch: Partial<NonNullable<GameContent['market']>>) => onChange({ ...content, market: { ...c, ...patch } }, [MARKET_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. The Christmas market in Craiova is packed! Get us some mulled wine 🍷', 2)}
          <label>
            <span>Difficulty</span>
            <select value={c.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
              <option value={1}>Easy (a quiet evening)</option>
              <option value={2}>Medium</option>
              <option value={3}>Hard (Saturday night crowds)</option>
            </select>
          </label>
          <label>
            <span>Trips to the stall</span>
            <select value={c.trips ?? 2} onChange={(e) => set({ trips: Number(e.target.value) })}>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>
          <label>
            <span>The stall’s name</span>
            <input value={c.stall ?? ''} maxLength={24} placeholder="Vin fiert" onChange={(e) => set({ stall: e.target.value })} />
          </label>
          <small>Three bumps and the wine is spilled (a wrong try). When Santa flies over, the crowd stops to look up.</small>
          <FixedAnswer answers={answers} value={MARKET_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'radio': {
      const c = content.radio ?? {};
      const set = (patch: Partial<NonNullable<GameContent['radio']>>) => onChange({ ...content, radio: { ...c, ...patch } }, [RADIO_DONE]);
      return (
        <>
          {prompt('Text (optional)', 'e.g. Night drive home… find our station 📻', 2)}
          <div className="admin-hl-words">
            <label>
              <span>Station name</span>
              <input value={c.name ?? ''} maxLength={16} placeholder="EUROPA FM" onChange={(e) => set({ name: e.target.value })} />
            </label>
            <label>
              <span>Frequency (MHz)</span>
              <input type="number" min={87.5} max={108} step={0.1} value={c.freq ?? 103.2} onChange={(e) => set({ freq: Number(e.target.value) || 103.2 })} />
            </label>
          </div>
          <label className="admin-check">
            <input type="checkbox" checked={c.names !== false} onChange={(e) => set({ names: e.target.checked })} />
            <span>Show station names on the display (easier: look for the name)</span>
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={c.captions !== false} onChange={(e) => set({ captions: e.target.checked })} />
            <span>Describe what each station is playing (so it works with the sound off)</span>
          </label>
          <label>
            <span>Song on the folk station (optional)</span>
            <input value={c.songTitle ?? ''} maxLength={60} placeholder="e.g. Într-o nu știu care seară" onChange={(e) => set({ songTitle: e.target.value })} />
          </label>
          <AudioPicker day={day} value={c.song} onChange={(song) => set({ song })} />
          <small>
            Five other stations (pop, news, carols, classical, football) share the dial. Their music is made live in the browser; the folk
            station plays your recording if you upload one (MP3/M4A, up to 10 MB), otherwise a made-up horă.
          </small>
          <FixedAnswer answers={answers} value={RADIO_DONE} content={content} onChange={onChange} />
        </>
      );
    }
    case 'lights':
      return (
        <>
          {prompt('Text (optional)', 'e.g. The tree lights are all mixed up! Can you fix them? 🎄', 2)}
          <label>
            <span>Difficulty</span>
            <select value={content.lights?.difficulty ?? 2} onChange={(e) => onChange({ ...content, lights: { difficulty: Number(e.target.value) } }, [LIGHTS_DONE])}>
              <option value={1}>Easy (small tree, lightly mixed up)</option>
              <option value={2}>Medium</option>
              <option value={3}>Hard (well mixed up)</option>
            </select>
            <small>Every puzzle is mixed up from a fully lit tree, so it can always be solved.</small>
          </label>
          <FixedAnswer answers={answers} value={LIGHTS_DONE} content={content} onChange={onChange} />
        </>
      );
    case 'thennow': {
      const tn = content.thennow ?? {};
      const setTn = (patch: Partial<NonNullable<GameContent['thennow']>>) => setContent({ thennow: { ...tn, ...patch } });
      return (
        <>
          {prompt('Text (optional)', 'e.g. 20 years later… 📷', 2)}
          <div className="admin-thennow">
            <div className="admin-field">
              <span>Then (old photo)</span>
              <ImagePicker day={day} value={tn.then} onChange={(then) => setTn({ then })} />
              <input value={tn.thenLabel ?? ''} placeholder="e.g. 2004" aria-label="Label for the old photo" onChange={(e) => setTn({ thenLabel: e.target.value })} />
            </div>
            <div className="admin-field">
              <span>Now (new photo)</span>
              <ImagePicker day={day} value={tn.now} onChange={(now) => setTn({ now })} />
              <input value={tn.nowLabel ?? ''} placeholder="e.g. 2026" aria-label="Label for the new photo" onChange={(e) => setTn({ nowLabel: e.target.value })} />
            </div>
          </div>
          <small>Same place or people, taken from about the same spot, works best. Players drag a slider across to compare.</small>
          <label>
            <span>Question</span>
            <input value={tn.question ?? ''} placeholder="e.g. What’s missing from the garden now?" onChange={(e) => setTn({ question: e.target.value })} />
          </label>
          {answerList('Accepted answers', 'The old swing\nSwing')}
        </>
      );
    }
    case 'rebus':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Read the pictures 🧩', 2)}
          <label>
            <span>Rebus (one per line)</span>
            <textarea rows={3} value={content.rebus ?? ''} onChange={(e) => setContent({ rebus: e.target.value })} placeholder={'🐝 + LIEVE\n🎄 + -TREE + MAS'} />
            <small>Separate pieces with spaces. Emojis are pictures, words become letter tiles, “+” and “=” are signs, and “-ABC” (minus touching the letters) means “take away these letters”.</small>
          </label>
          {content.rebus?.trim() && (
            <div className="admin-rebus-preview">
              {content.rebus.split('\n').filter((l) => l.trim()).map((l, i) => (
                <RebusLine key={i} line={l} />
              ))}
            </div>
          )}
          <label>
            <span>Extra clues (one per line, one unlocks every 2 wrong guesses)</span>
            <textarea rows={2} value={(content.emojiHints ?? []).join('\n')} onChange={(e) => setContent({ emojiHints: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder="It’s something we say every Christmas" />
          </label>
          {answerList('Accepted answers', 'Believe')}
        </>
      );
    case 'higherlower':
      return (
        <>
          {prompt('Text (optional)', 'e.g. How well do you know our family? 📈', 2)}
          <HigherLowerFields day={day} content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'frost':
      return (
        <>
          {prompt('Question', 'e.g. Who’s waiting behind the frosty window? ❄️', 2)}
          <ImagePicker day={day} value={content.image} onChange={(image) => setContent({ image })} />
          <label>
            <span>Frost comes back</span>
            <select value={content.frost?.speed ?? 2} onChange={(e) => setContent({ frost: { speed: Number(e.target.value) } })}>
              <option value={1}>Slowly (easy)</option>
              <option value={2}>Medium</option>
              <option value={3}>Quickly (hard)</option>
            </select>
            <small>Players rub the frost off with a finger; it slowly freezes over again while they think.</small>
          </label>
          {answerList('Accepted answers', 'e.g. Grandma\nGranny')}
        </>
      );
    case 'jigsaw':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Put our favourite photo back together 🧩', 2)}
          <ImagePicker day={day} value={content.image} onChange={(image) => onChange({ ...content, image }, [JIGSAW_DONE])} />
          <label>
            <span>Pieces</span>
            <select value={content.jigsaw?.size ?? 3} onChange={(e) => onChange({ ...content, jigsaw: { ...content.jigsaw, size: Number(e.target.value) } }, [JIGSAW_DONE])}>
              <option value={3}>9 pieces (3 × 3)</option>
              <option value={4}>16 pieces (4 × 4)</option>
              <option value={5}>25 pieces (5 × 5)</option>
            </select>
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={content.jigsaw?.guide !== false} onChange={(e) => onChange({ ...content, jigsaw: { ...content.jigsaw, guide: e.target.checked } }, [JIGSAW_DONE])} />
            <span>Show a faint picture on the board as a guide</span>
          </label>
          <FixedAnswer answers={answers} value={JIGSAW_DONE} content={content} onChange={onChange} />
        </>
      );
    case 'spotdiff':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Something’s not right in the second photo… 🔍', 2)}
          <ImagePicker day={day} value={content.image} preview={false} onChange={(image) => onChange({ ...content, image, spots: [] }, [SPOTDIFF_DONE])} />
          {content.image && <SpotDiffFields content={content} onChange={onChange} />}
          <FixedAnswer answers={answers} value={SPOTDIFF_DONE} content={content} onChange={onChange} />
        </>
      );
    case 'plate': {
      const cfg = content.plate ?? {};
      const parts = plateParts(cfg.text ?? '');
      const setPlate = (patch: Partial<NonNullable<GameContent['plate']>>) => setContent({ plate: { ...cfg, ...patch } });
      return (
        <>
          {prompt('Question', 'e.g. This plate tells our story. What does it mean?', 2)}
          <label>
            <span>Number plate</span>
            <input className="admin-plate-input" value={cfg.text ?? ''} maxLength={12} placeholder="BV 24 DEC" onChange={(e) => setPlate({ text: e.target.value.toUpperCase() })} />
            <small>Spaces split it into parts (up to 12 characters). Romanian plates look like “BV 24 DEC”: county, numbers, letters.</small>
          </label>
          {parts.length > 0 && (
            <div className="admin-plate-preview">
              <RetroCar parts={parts} retro={Boolean(cfg.retro)} open={null} clues={parts.map((_, i) => Boolean(cfg.clues?.[i]?.trim()))} onPart={() => undefined} />
            </div>
          )}
          <label className="admin-check">
            <input type="checkbox" checked={Boolean(cfg.retro)} onChange={(e) => setPlate({ retro: e.target.checked })} />
            <span>Retro plate (no blue EU strip, like an old car)</span>
          </label>
          {parts.map((p, i) => (
            <label key={i}>
              <span>Clue for “{p}” (optional)</span>
              <input
                value={cfg.clues?.[i] ?? ''}
                placeholder={i === 0 ? 'e.g. The county where we met' : i === 1 ? 'e.g. The day we always celebrate' : 'e.g. Read it as a month'}
                onChange={(e) => {
                  const clues = parts.map((_, k) => cfg.clues?.[k] ?? '');
                  clues[i] = e.target.value;
                  setPlate({ clues });
                }}
              />
            </label>
          ))}
          {parts.length > 0 && (
            <label className="admin-check">
              <input type="checkbox" checked={Boolean(cfg.earnClues)} onChange={(e) => setPlate({ earnClues: e.target.checked })} />
              <span>Clues unlock one by one after wrong guesses (otherwise they can tap them any time)</span>
            </label>
          )}
          {answerList('Accepted answers', 'Brașov, 24 December\nChristmas Eve in Brașov')}
        </>
      );
    }
    case 'paintdoor':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Remember our blue door? Paint it from memory! 🎨', 2)}
          <PaintDoorFields day={day} content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'doormemory':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Knock on the doors in the right order 🚪', 2)}
          <DoorMemoryFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'wreath':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Help me finish the wreath for the door 🎄', 2)}
          <WreathFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'postcard':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Send a postcard from Viscri! 🏡', 2)}
          <PostcardFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'unwrap':
      return (
        <>
          {prompt('Text (optional)', 'e.g. Something sweet is hiding under the foil… 🍫', 2)}
          <UnwrapFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'wavelength':
      return (
        <>
          {prompt('Text above the clue (optional)', 'e.g. Are we on the same wavelength? 📻', 2)}
          <WavelengthFields content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'einstein':
      return (
        <>
          {prompt('Story', 'e.g. Four guests attended a mysterious Christmas Eve gathering…', 4)}
          <EinsteinFields content={content} onChange={onChange} />
        </>
      );
    case 'suspects':
      return (
        <>
          {prompt('Story (optional)', 'e.g. Someone ate the last gingerbread cookie 🍪…', 2)}
          <SuspectsFields content={content} onChange={onChange} />
        </>
      );
    case 'chain':
      return (
        <>
          {prompt('Intro (optional)', 'e.g. Three challenges stand between you and today’s gift…', 2)}
          <ChainFields day={day} content={content} answers={answers} onChange={onChange} />
        </>
      );
    case 'treasure':
      return (
        <>
          {prompt('Clue', 'e.g. Where the cold things sleep, behind the milk… 🧊', 3)}
          {answerList('Secret code(s) hidden at the spot', 'e.g. NORTHPOLE')}
          <TreasureQR day={day} codes={answers.map((a) => a.trim()).filter(Boolean)} />
        </>
      );
    default:
      return (
        <>
          {prompt('Riddle / question', 'What the player sees', 4)}
          {answerList('Accepted answers', 'snowman\na snowman')}
        </>
      );
  }
}

function SongFields({
  content,
  answers,
  onChange,
  prompt,
  answerList,
}: {
  content: GameContent;
  answers: string[];
  onChange: Props['onChange'];
  prompt: (l: string, p: string, r?: number) => JSX.Element;
  answerList: (l: string, p: string) => JSX.Element;
}) {
  const { play, playing } = useMelodyPlayer();
  const errors = content.melody ? parseMelody(content.melody).errors : [];
  return (
    <>
      {prompt('Text (optional)', 'e.g. Which song is this? 🎶', 2)}
      <label>
        <span>Melody</span>
        <textarea
          rows={3}
          value={content.melody ?? ''}
          onChange={(e) => onChange({ ...content, melody: e.target.value }, answers)}
          placeholder="E E E:2 E E E:2 E G C:1.5 D:0.5 E:4"
        />
        <small>
          Notes A–G (add # or b, and an octave like E4 — default 5). “:2” = 2 beats, “-” = a rest.
          {errors.length > 0 && <strong className="admin-bad"> Can’t read: {errors.join(' ')}</strong>}
        </small>
      </label>
      <div className="admin-row">
        <label>
          <span>Speed (beats per minute)</span>
          <input type="number" min={40} max={240} value={content.tempo ?? 110} onChange={(e) => onChange({ ...content, tempo: Number(e.target.value) || 110 }, answers)} />
        </label>
        <button type="button" className="admin-test" onClick={() => play(content.melody ?? '', content.tempo)} disabled={!content.melody || playing >= 0}>
          {playing >= 0 ? '♪' : '▶ Test'}
        </button>
      </div>
      <label>
        <span>Or an audio link (optional)</span>
        <input value={content.audioUrl ?? ''} onChange={(e) => onChange({ ...content, audioUrl: e.target.value.trim() || undefined }, answers)} placeholder="https://…/clip.mp3" />
        <small>A direct link to an audio file (mp3/m4a). Spotify/YouTube pages won’t play here.</small>
      </label>
      {answerList('Accepted song names', 'Jingle Bells')}
    </>
  );
}

function MapFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const circle = useRef<L.Circle | null>(null);
  const [lat, lng, r] = (answers[0] ?? '').split(',').map(Number);
  const hasTarget = Number.isFinite(lat) && Number.isFinite(lng) && answers[0];
  const radius = Number.isFinite(r) && r > 0 ? r : 300;
  const latest = useRef({ content, answers, radius });
  latest.current = { content, answers, radius };

  useEffect(() => {
    const m = L.map(el.current!).setView(hasTarget ? [lat, lng] : content.center ?? [48, 15], hasTarget ? 13 : content.zoom ?? 4);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => {
      const { content: c, radius: rr } = latest.current;
      onChange(c, [`${e.latlng.lat.toFixed(6)},${e.latlng.lng.toFixed(6)},${rr}`]);
    });
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
      circle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !hasTarget) return;
    if (marker.current) marker.current.setLatLng([lat, lng]);
    else marker.current = L.marker([lat, lng], { icon: pinIcon }).addTo(m);
    if (circle.current) circle.current.setLatLng([lat, lng]).setRadius(radius);
    else circle.current = L.circle([lat, lng], { radius, color: '#c8102e', weight: 2, fillOpacity: 0.12 }).addTo(m);
  }, [lat, lng, radius, hasTarget]);

  return (
    <div className="admin-map">
      <div ref={el} className="map-box map-box--admin" />
      <small>Tap the map to set the right spot. The red circle is how close counts as correct.</small>
      <div className="admin-row">
        <label>
          <span>Counts as correct within (metres)</span>
          <input
            type="number"
            min={20}
            step={10}
            value={radius}
            disabled={!hasTarget}
            onChange={(e) => onChange(content, [`${lat},${lng},${Math.max(20, Number(e.target.value) || 300)}`])}
          />
        </label>
      </div>
      <div className="admin-preview-row">
        <span>
          Starting view:{' '}
          <strong>{content.center ? `${content.center.map((x) => x.toFixed(2)).join(', ')} · zoom ${content.zoom}` : 'all of Europe'}</strong>
        </span>
        <button
          type="button"
          className="admin-link"
          onClick={() => {
            const m = map.current!;
            const c = m.getCenter();
            onChange({ ...content, center: [Number(c.lat.toFixed(4)), Number(c.lng.toFixed(4))], zoom: m.getZoom() }, answers);
          }}
        >
          Use the map’s current view
        </button>
      </div>
      <small>Tip: zoom out so the spot isn’t obvious before using the current view.</small>
    </div>
  );
}

function QuizFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const qs = content.questions ?? [];
  // The correct option per question is stored as the answer, e.g. "1,0,2".
  const [correct, setCorrect] = useState<number[]>(() => {
    const saved = (answers[0] ?? '').split(',').map(Number);
    return qs.map((_, i) => (Number.isInteger(saved[i]) ? saved[i] : 0));
  });
  const commit = (questions: { q: string; options: string[] }[], right: number[]) =>
    onChange({ ...content, questions }, [right.slice(0, questions.length).join(',')]);

  const update = (i: number, patch: Partial<{ q: string; options: string[] }>) => {
    const next = qs.map((q, k) => (k === i ? { ...q, ...patch } : q));
    commit(next, correct);
  };

  return (
    <div className="admin-quiz">
      {qs.map((q, i) => (
        <fieldset key={i} className="admin-quiz-q">
          <legend>Question {i + 1}</legend>
          <input value={q.q} onChange={(e) => update(i, { q: e.target.value })} placeholder="e.g. Where did we first meet?" />
          {q.options.map((o, oi) => (
            <div key={oi} className="admin-quiz-opt">
              <input
                type="radio"
                name={`correct-${i}`}
                checked={correct[i] === oi}
                onChange={() => {
                  const next = correct.map((c, k) => (k === i ? oi : c));
                  setCorrect(next);
                  commit(qs, next);
                }}
                aria-label={`Option ${oi + 1} is correct`}
              />
              <input value={o} onChange={(e) => update(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} placeholder={`Option ${oi + 1}`} />
            </div>
          ))}
          <div className="admin-actions">
            {q.options.length < 4 && (
              <button type="button" className="admin-link" onClick={() => update(i, { options: [...q.options, ''] })}>
                + option
              </button>
            )}
            <button
              type="button"
              className="admin-link admin-link--danger"
              onClick={() => {
                const nq = qs.filter((_, k) => k !== i);
                const nc = correct.filter((_, k) => k !== i);
                setCorrect(nc);
                commit(nq, nc);
              }}
            >
              Remove question
            </button>
          </div>
        </fieldset>
      ))}
      <small>Pick the correct option with the round button.</small>
      <button
        type="button"
        className="admin-link"
        onClick={() => {
          const nc = [...correct, 0];
          setCorrect(nc);
          commit([...qs, { q: '', options: ['', ''] }], nc);
        }}
      >
        + Add a question
      </button>
    </div>
  );
}

function TimelineFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  // Show the moments in the correct order (rebuilt from the saved answer).
  const items = content.items ?? [];
  const order = (answers[0] ?? '').split(',').filter(Boolean);
  const inOrder = order.length ? order.map((id) => items.find((x) => x.id === id)?.text ?? '') : items.map((x) => x.text);
  const [text, setText] = useState(inOrder.join('\n'));

  const commit = (value: string) => {
    setText(value);
    const texts = lines(value);
    const withIds = texts.map((t, i) => ({ id: String.fromCharCode(97 + i), text: t }));
    const correct = withIds.map((x) => x.id);
    const shown = shuffled(withIds, JSON.stringify(withIds));
    onChange({ ...content, items: shown }, [correct.join(',')]);
  };

  return (
    <label>
      <span>Moments, in the correct order (one per line)</span>
      <textarea rows={6} value={text} onChange={(e) => commit(e.target.value)} placeholder={'Our first date at the café\nThe trip to the mountains\nMoving in together'} />
      <small>Players see them shuffled and put them back in this order.</small>
    </label>
  );
}

function TreasureQR({ day, codes }: { day: number; codes: string[] }) {
  const calendarId = useEditorCalendar();
  const [qrs, setQrs] = useState<{ code: string; url: string; img: string }[]>([]);
  const key = codes.join('|');
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      codes.map(async (code) => {
        const prefix = calendarId === MAIN_CALENDAR ? '' : `/c/${calendarId}`;
        const url = `${window.location.origin}${import.meta.env.BASE_URL}#${prefix}/day/${day}/${encodeURIComponent(code)}`;
        return { code, url, img: await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#2b2b2b', light: '#ffffff' } }) };
      }),
    ).then((r) => !cancelled && setQrs(r));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, day, calendarId]);

  if (!qrs.length) return null;
  return (
    <div className="admin-qr">
      <span className="admin-qr-title">Print & hide — scanning it opens day {day} and solves it</span>
      {qrs.map((q) => (
        <figure key={q.code}>
          <img src={q.img} alt={`QR code for ${q.code}`} title={q.url} />
          <figcaption>
            <strong>{q.code}</strong>
            <a href={q.img} download={`day-${day}-${q.code}.png`}>
              Download
            </a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function ImagePicker({
  day,
  value,
  label,
  preview = true,
  onChange,
}: {
  day: number;
  value?: string;
  label?: string;
  /** Show the photo here (off when a picker below already shows it). */
  preview?: boolean;
  onChange: (path: string | undefined) => void;
}) {
  const calendarId = useEditorCalendar();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="admin-image">
      {preview && value && <QuestImage path={value} className="admin-photo" />}
      <label className="admin-upload">
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy(true);
            setError(null);
            try {
              onChange(await uploadQuestImage(day, file, calendarId));
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Upload failed');
            }
            setBusy(false);
          }}
        />
        <span>{busy ? 'Uploading…' : label ?? (value ? 'Replace photo' : 'Upload a photo')}</span>
      </label>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** Upload (or remove) an audio clip, with a player to check it. */
function AudioPicker({ day, value, onChange }: { day: number; value?: string; onChange: (path: string | undefined) => void }) {
  const calendarId = useEditorCalendar();
  const url = useImageUrl(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="admin-image">
      {value && url && <audio controls src={url} className="admin-audio" />}
      <div className="game-row">
        <label className="admin-upload">
          <input
            type="file"
            accept="audio/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy(true);
              setError(null);
              try {
                onChange(await uploadQuestAudio(day, file, calendarId));
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Upload failed');
              }
              setBusy(false);
            }}
          />
          <span>{busy ? 'Uploading…' : value ? 'Replace the recording' : '🎵 Upload a recording'}</span>
        </label>
        {value && (
          <button type="button" className="game-secondary" onClick={() => onChange(undefined)}>
            Remove
          </button>
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

/** Tap on a photo to pick a point (0–1 coordinates). */
function FocusPicker({
  path,
  point,
  radius,
  label,
  onPick,
}: {
  path: string;
  point: { x: number; y: number } | null;
  radius?: number;
  label: string;
  onPick: (p: { x: number; y: number }) => void;
}) {
  return (
    <div className="admin-focus">
      <small>{label}</small>
      <div
        className="admin-focus-frame"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onPick({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
        }}
      >
        <QuestImage path={path} className="admin-photo" />
        {point && (
          <span
            className="admin-focus-dot"
            style={{
              left: `${point.x * 100}%`,
              top: `${point.y * 100}%`,
              width: radius ? `${radius * 200}%` : undefined,
              aspectRatio: '1',
            }}
          />
        )}
      </div>
    </div>
  );
}

function TruthsFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const rounds = content.rounds ?? [];
  const [lies, setLies] = useState<number[]>(() => {
    const saved = (answers[0] ?? '').split(',').map(Number);
    return rounds.map((_, i) => (Number.isInteger(saved[i]) ? saved[i] : 0));
  });
  const commit = (next: { statements: string[] }[], l: number[]) => onChange({ ...content, rounds: next }, [l.slice(0, next.length).join(',')]);
  const setStatement = (ri: number, si: number, v: string) =>
    commit(rounds.map((r, k) => (k === ri ? { statements: r.statements.map((x, j) => (j === si ? v : x)) } : r)), lies);

  return (
    <div className="admin-quiz">
      {rounds.map((r, ri) => (
        <fieldset key={ri} className="admin-quiz-q">
          <legend>Round {ri + 1}</legend>
          {r.statements.map((st, si) => (
            <div key={si} className="admin-quiz-opt">
              <input
                type="radio"
                name={`lie-${ri}`}
                checked={lies[ri] === si}
                onChange={() => {
                  const l = lies.map((x, k) => (k === ri ? si : x));
                  setLies(l);
                  commit(rounds, l);
                }}
                aria-label={`Statement ${si + 1} is the lie`}
              />
              <input value={st} onChange={(e) => setStatement(ri, si, e.target.value)} placeholder={si === 0 ? 'e.g. I once ate 12 pancakes in one go' : `Statement ${si + 1}`} />
            </div>
          ))}
          <button
            type="button"
            className="admin-link admin-link--danger"
            onClick={() => {
              const l = lies.filter((_, k) => k !== ri);
              setLies(l);
              commit(rounds.filter((_, k) => k !== ri), l);
            }}
          >
            Remove round
          </button>
        </fieldset>
      ))}
      <small>Mark the lie with the round button — and mix up where it sits from round to round.</small>
      <button
        type="button"
        className="admin-link"
        onClick={() => {
          const l = [...lies, 0];
          setLies(l);
          commit([...rounds, { statements: ['', '', ''] }], l);
        }}
      >
        + Add a round
      </button>
    </div>
  );
}

function ChainFields({ day, content, answers, onChange }: { day: number; content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const parts = content.parts ?? [];
  const lists = parts.map((_, i) => parseList(answers[i] ?? '[]'));
  const commit = (nextParts: typeof parts, nextLists: string[][]) =>
    onChange({ ...content, parts: nextParts }, nextLists.map((l) => JSON.stringify(l)));
  const setPart = (i: number, part: (typeof parts)[number], list: string[]) =>
    commit(parts.map((p, k) => (k === i ? part : p)), lists.map((l, k) => (k === i ? list : l)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= parts.length) return;
    const np = [...parts];
    const nl = [...lists];
    [np[i], np[j]] = [np[j], np[i]];
    [nl[i], nl[j]] = [nl[j], nl[i]];
    commit(np, nl);
  };
  const kinds = GAME_KINDS.filter((k) => k.id !== 'chain');

  return (
    <div className="admin-chain-steps">
      {parts.map((part, i) => (
        <fieldset key={i} className="admin-chain-step">
          <legend>Step {i + 1}</legend>
          <div className="admin-row admin-row--step">
            <select value={part.kind} onChange={(e) => setPart(i, { kind: e.target.value as GameKind, content: {} }, [])}>
              {kinds.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
            <span className="admin-step-moves">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move step up">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === parts.length - 1} aria-label="Move step down">↓</button>
            </span>
          </div>
          <GameFields key={`${i}-${part.kind}`} day={day} kind={part.kind} content={part.content ?? {}} answers={lists[i]} onChange={(c, a) => setPart(i, { ...part, content: c }, a)} />
          <button type="button" className="admin-link admin-link--danger" onClick={() => commit(parts.filter((_, k) => k !== i), lists.filter((_, k) => k !== i))}>
            Remove step {i + 1}
          </button>
        </fieldset>
      ))}
      <button type="button" className="admin-link" onClick={() => commit([...parts, { kind: 'riddle', content: {} }], [...lists, []])}>
        + Add a step
      </button>
      <small>Players solve the steps in order; the gift appears after the last one. Progress is saved between visits.</small>
    </div>
  );
}

function SuspectsFields({ content, onChange }: { content: GameContent; onChange: Props['onChange'] }) {
  const suspects = (content.suspects as Suspect[] | undefined) ?? EXAMPLE_SUSPECTS;
  const commit = (next: Suspect[]) => {
    const fits = solve(next);
    // The answer (culprit's position) is worked out automatically when the puzzle has one solution.
    onChange({ ...content, suspects: next }, fits.length === 1 ? [String(fits[0].culprit)] : []);
  };
  // A new suspects game starts from the example (George, Gabii, Carla and Ade).
  useEffect(() => {
    if (!content.suspects) commit(EXAMPLE_SUSPECTS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (i: number, patch: Partial<Suspect> | { type?: ClaimType; target?: number }) =>
    commit(
      suspects.map((x, k) =>
        k !== i ? x : 'name' in patch ? { ...x, name: (patch as Suspect).name } : { ...x, says: { ...x.says, ...(patch as { type?: ClaimType; target?: number }) } },
      ),
    );
  const fits = solve(suspects);

  return (
    <div className="admin-suspects">
      <small>Each suspect says one thing. Players know exactly one statement is true and must find the culprit.</small>
      {suspects.map((x, i) => (
        <fieldset key={i} className="admin-suspect">
          <legend>Suspect {i + 1}</legend>
          <input value={x.name} onChange={(e) => set(i, { name: e.target.value })} placeholder={EXAMPLE_SUSPECTS[i].name} aria-label={`Suspect ${i + 1} name`} />
          <div className="admin-suspect-says">
            <span>says:</span>
            <select value={x.says.target} onChange={(e) => set(i, { target: Number(e.target.value) })} aria-label="About whom">
              {suspects.map((y, k) => (
                <option key={k} value={k}>
                  {k === i ? 'I (myself)' : y.name || `Suspect ${k + 1}`}
                </option>
              ))}
            </select>
            <select value={x.says.type} onChange={(e) => set(i, { type: e.target.value as ClaimType })} aria-label="Statement">
              {CLAIMS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <q className="admin-suspect-quote">{statementText(suspects, i)}</q>
        </fieldset>
      ))}
      {fits.length === 1 ? (
        <p className="form-info">
          ✓ Solvable: the culprit is <strong>{suspects[fits[0].culprit].name}</strong> (only {suspects[fits[0].truthTeller].name} tells the truth).
        </p>
      ) : (
        <p className="form-error">
          {fits.length === 0
            ? 'No suspect fits the rule “exactly one statement is true”. Change a statement.'
            : `${fits.map((f) => suspects[f.culprit].name).join(' and ')} would all fit. Change a statement so only one does.`}
        </p>
      )}
      <button type="button" className="admin-link" onClick={() => commit(EXAMPLE_SUSPECTS)}>
        Reset to the example
      </button>
    </div>
  );
}

const RELATIONS: { id: Relation; label: string }[] = [
  { id: 'is', label: 'is the same person as' },
  { id: 'not', label: 'is not' },
  { id: 'neither', label: 'is neither … nor …' },
  { id: 'next', label: 'is right next to' },
];
const refKey = (r: Ref) => `${r[0]}:${r[1]}`;
const parseRef = (v: string): Ref => v.split(':').map(Number) as Ref;

function EinsteinFields({ content, onChange }: { content: GameContent; onChange: Props['onChange'] }) {
  const pz = content.einstein ?? EXAMPLE_EINSTEIN;
  const commit = (next: EinsteinPuzzle, extra: Partial<GameContent> = {}) => {
    const r = setupProblem(next) ? null : solveEinstein(next);
    onChange({ ...content, ...extra, einstein: next }, r && r.solutions && r.answer !== null ? [String(r.answer)] : []);
  };
  // A new Einstein puzzle starts from the Christmas Eve example.
  useEffect(() => {
    if (!content.einstein) commit(EXAMPLE_EINSTEIN, content.prompt ? {} : { prompt: EXAMPLE_STORY });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const verdict = setupProblem(pz) ?? null;
  const result = verdict ? null : solveEinstein(pz);

  const setPerson = (i: number, v: string) => commit({ ...pz, people: pz.people.map((x, k) => (k === i ? v : x)) });
  const setCat = (ci: number, patch: Partial<EinsteinPuzzle['categories'][number]>) =>
    commit({
      ...pz,
      categories: pz.categories.map((c, k) => (k === ci ? { ...c, ...patch } : patch.row ? { ...c, row: false } : c)),
    });
  const setClue = (i: number, patch: Partial<Clue>) => commit({ ...pz, clues: pz.clues.map((c, k) => (k === i ? { ...c, ...patch } : c)) });
  const moveClue = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= pz.clues.length) return;
    const next = [...pz.clues];
    [next[i], next[j]] = [next[j], next[i]];
    commit({ ...pz, clues: next });
  };

  // Everything a clue can talk about: the suspects, then each category's options.
  const refOptions = (
    <>
      <optgroup label="Suspects">
        {pz.people.map((n, i) => (
          <option key={i} value={refKey([-1, i])}>
            {n || `Suspect ${i + 1}`}
          </option>
        ))}
      </optgroup>
      {pz.categories.map((c, ci) => (
        <optgroup key={ci} label={c.name || `Category ${ci + 1}`}>
          {c.values.map((v, vi) => (
            <option key={vi} value={refKey([ci, vi])}>
              {v || `Option ${vi + 1}`}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );

  return (
    <div className="admin-einstein">
      <fieldset className="admin-suspect">
        <legend>Suspects</legend>
        <div className="admin-ein-grid">
          {pz.people.map((n, i) => (
            <input key={i} value={n} onChange={(e) => setPerson(i, e.target.value)} placeholder={EXAMPLE_EINSTEIN.people[i]} aria-label={`Suspect ${i + 1}`} />
          ))}
        </div>
      </fieldset>

      {pz.categories.map((c, ci) => (
        <fieldset key={ci} className="admin-suspect">
          <legend>Category {ci + 1}</legend>
          <input value={c.name} onChange={(e) => setCat(ci, { name: e.target.value })} placeholder={EXAMPLE_EINSTEIN.categories[ci].name} aria-label="Category name" />
          <div className="admin-ein-grid">
            {c.values.map((v, vi) => (
              <input key={vi} value={v} onChange={(e) => setCat(ci, { values: c.values.map((x, k) => (k === vi ? e.target.value : x)) })} placeholder={EXAMPLE_EINSTEIN.categories[ci].values[vi]} aria-label={`Option ${vi + 1}`} />
            ))}
          </div>
          <div className="admin-ein-wording">
            <label>
              <span>“Alice …”</span>
              <input value={c.verb} onChange={(e) => setCat(ci, { verb: e.target.value })} placeholder={EXAMPLE_EINSTEIN.categories[ci].verb} />
            </label>
            <label>
              <span>“the person …”</span>
              <input value={c.noun} onChange={(e) => setCat(ci, { noun: e.target.value })} placeholder={EXAMPLE_EINSTEIN.categories[ci].noun} />
            </label>
            <label className="admin-ein-neg">
              <span>“Alice … (not)”: change it if it reads oddly</span>
              <input value={c.neg ?? ''} onChange={(e) => setCat(ci, { neg: e.target.value })} placeholder={autoNegative(c.verb) ?? 'e.g. did not live in the'} />
            </label>
          </div>
          <small>
            Reads as: “{pz.people[0] || 'Alice'} {c.verb.trim()} {c.values[0]}” and “the person {c.noun.trim()} {c.values[0]}”.
          </small>
          <label className="admin-check">
            <input type="checkbox" checked={Boolean(c.row)} onChange={(e) => setCat(ci, { row: e.target.checked })} />
            <span>These are in a row, in this order (allows “right next to” clues)</span>
          </label>
        </fieldset>
      ))}

      <fieldset className="admin-suspect">
        <legend>Clues ({pz.clues.length})</legend>
        <small>Players reveal them one at a time, in this order.</small>
        <ol className="admin-ein-clues">
          {pz.clues.map((c, i) => (
            <li key={i}>
              <div className="admin-ein-clue">
                <select value={refKey(c.a)} onChange={(e) => setClue(i, { a: parseRef(e.target.value) })} aria-label="Who or what">
                  {refOptions}
                </select>
                <select
                  value={c.rel}
                  onChange={(e) => {
                    const rel = e.target.value as Relation;
                    const b2: Ref | undefined = rel === 'neither' ? [c.b[0], (c.b[1] + 1) % SIZE] : undefined;
                    setClue(i, { rel, b2 });
                  }}
                  aria-label="Relation"
                >
                  {RELATIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <select value={refKey(c.b)} onChange={(e) => setClue(i, { b: parseRef(e.target.value), b2: c.rel === 'neither' ? [parseRef(e.target.value)[0], (parseRef(e.target.value)[1] + 1) % SIZE] : undefined })} aria-label="Who or what (2)">
                  {refOptions}
                </select>
                {c.rel === 'neither' && (
                  <select value={c.b2 ? refKey(c.b2) : ''} onChange={(e) => setClue(i, { b2: parseRef(e.target.value) })} aria-label="Nor">
                    {refOptions}
                  </select>
                )}
              </div>
              <div className="admin-ein-clue-foot">
                <q>{clueText(pz, c)}</q>
                <span className="admin-step-moves">
                  <button type="button" onClick={() => moveClue(i, -1)} disabled={i === 0} aria-label="Move clue up">↑</button>
                  <button type="button" onClick={() => moveClue(i, 1)} disabled={i === pz.clues.length - 1} aria-label="Move clue down">↓</button>
                  <button type="button" onClick={() => commit({ ...pz, clues: pz.clues.filter((_, k) => k !== i) })} aria-label="Remove clue">✕</button>
                </span>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="admin-link" onClick={() => commit({ ...pz, clues: [...pz.clues, { a: [-1, 0], rel: 'not', b: [0, 0] }] })}>
          + Add a clue
        </button>
      </fieldset>

      <label>
        <span>The question</span>
        <select value={refKey(pz.question)} onChange={(e) => commit({ ...pz, question: parseRef(e.target.value) })}>
          {pz.categories.map((c, ci) => (
            <optgroup key={ci} label={c.name}>
              {c.values.map((v, vi) => (
                <option key={vi} value={refKey([ci, vi])}>
                  Who {c.verb.trim()} {v}?
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {verdict ? (
        <p className="form-error">{verdict}</p>
      ) : !result?.solutions ? (
        <p className="form-error">No arrangement fits all the clues: one of them contradicts the others.</p>
      ) : result.answer === null ? (
        <p className="form-error">The clues allow more than one answer to “{questionText(pz)}”. Add or change a clue.</p>
      ) : (
        <p className="form-info">
          ✓ Solvable: <strong>{pz.people[result.answer]}</strong> is the answer to “{questionText(pz)}”
          {result.solutions === 1 ? ' (the clues pin down everything).' : ' (the clues don’t pin down everything else, but the answer is certain).'}
        </p>
      )}
      <button type="button" className="admin-link" onClick={() => commit(EXAMPLE_EINSTEIN, { prompt: EXAMPLE_STORY })}>
        Reset to the Christmas Eve example
      </button>
    </div>
  );
}

const PRECISION = [
  { tol: 10, label: 'Generous (wide target)' },
  { tol: 7, label: 'Normal' },
  { tol: 4, label: 'Tight (needs a good guess)' },
];

function WavelengthFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const sp = content.spectrum ?? { left: '', right: '', clue: '' };
  const [c0, t0] = (answers[0] ?? '').split(',').map(Number);
  const center = Number.isFinite(c0) ? c0 : 50;
  const tol = Number.isFinite(t0) ? t0 : 7;
  const commit = (next: typeof sp, c = center, t = tol) => onChange({ ...content, spectrum: next }, [`${Math.round(c)},${t}`]);
  // New wavelength games start from a random example (the spot still needs setting).
  useEffect(() => {
    if (!content.spectrum) commit(WAVELENGTH_EXAMPLES[Math.floor(Math.random() * WAVELENGTH_EXAMPLES.length)], 50, 7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const roll = () => {
    const others = WAVELENGTH_EXAMPLES.filter((e) => e.clue !== sp.clue);
    commit(others[Math.floor(Math.random() * others.length)]);
  };
  return (
    <div className="admin-wavelength">
      <div className="admin-ein-wording">
        <label>
          <span>Left end</span>
          <input value={sp.left} onChange={(e) => commit({ ...sp, left: e.target.value })} placeholder="e.g. Quiet place" />
        </label>
        <label>
          <span>Right end</span>
          <input value={sp.right} onChange={(e) => commit({ ...sp, right: e.target.value })} placeholder="e.g. Loud place" />
        </label>
      </div>
      <label>
        <span>The clue</span>
        <input value={sp.clue} onChange={(e) => commit({ ...sp, clue: e.target.value })} placeholder="e.g. Our living room on Christmas morning" />
      </label>
      <button type="button" className="admin-link" onClick={roll}>
        🎲 Suggest another example
      </button>
      <span className="admin-wl-label">Drag the needle to the secret spot</span>
      <Dial value={center} onChange={(v) => commit(sp, v)} target={{ center, tol }} left={sp.left} right={sp.right} label="Secret spot" />
      <label>
        <span>Precision</span>
        <select value={tol} onChange={(e) => commit(sp, center, Number(e.target.value))}>
          {PRECISION.map((p) => (
            <option key={p.tol} value={p.tol}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <small>The blue middle band solves it. Players hear “so close” in orange, “getting warm” in yellow, and never which way to move.</small>
    </div>
  );
}

function UnwrapFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const foil = content.foil ?? {};
  const set = (patch: Partial<NonNullable<GameContent['foil']>>) => onChange({ ...content, foil: { ...foil, ...patch } }, [UNWRAP_DONE]);
  // The answer is fixed (finishing the game solves it): store it as soon as this type is picked.
  useEffect(() => {
    if (answers[0] !== UNWRAP_DONE) onChange(content, [UNWRAP_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <label>
        <span>Difficulty</span>
        <select value={foil.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
          <option value={1}>Very easy: wide tears, leftover slivers fall off</option>
          <option value={2}>Easy</option>
          <option value={3}>Medium</option>
          <option value={4}>Hard: narrow tears, every sliver counts</option>
        </select>
        <small>How wide each tear is and how forgiving the game is with thin strips of foil left behind.</small>
      </label>
      <label>
        <span>Taps allowed</span>
        <input type="number" min={3} max={12} value={foil.taps ?? 6} onChange={(e) => set({ taps: Math.max(3, Math.min(12, Number(e.target.value) || 6)) })} />
        <small>Fewer taps means wider tears (each tap covers more of the bar), so it doesn’t get harder, just shorter.</small>
      </label>
      <label>
        <span>Speed</span>
        <select value={foil.speed ?? 2} onChange={(e) => set({ speed: Number(e.target.value) })}>
          <option value={1}>Slow</option>
          <option value={2}>Medium</option>
          <option value={3}>Fast</option>
        </select>
      </label>
      <label>
        <span>Written on the chocolate (optional)</span>
        <input value={foil.message ?? ''} maxLength={24} placeholder="e.g. Love you! ❤️" onChange={(e) => set({ message: e.target.value })} />
        <small>Shows up as the foil comes off.</small>
      </label>
    </>
  );
}

function PostcardFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const card = content.postcard ?? {};
  const set = (patch: Partial<NonNullable<GameContent['postcard']>>) => onChange({ ...content, postcard: { ...card, ...patch } }, [STAMPS_DONE]);
  // The answer is fixed (stamping the whole card solves it): store it as soon as this type is picked.
  useEffect(() => {
    if (answers[0] !== STAMPS_DONE) onChange(content, [STAMPS_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <label>
        <span>Difficulty</span>
        <select value={card.difficulty ?? 2} onChange={(e) => set({ difficulty: Number(e.target.value) })}>
          <option value={1}>Very easy: small stamps, grazing a line is fine</option>
          <option value={2}>Easy</option>
          <option value={3}>Medium</option>
          <option value={4}>Hard: big stamps, nothing may touch</option>
        </select>
        <small>How big the stamp is and how forgiving the game is when it just grazes a line.</small>
      </label>
      <label>
        <span>Stamps to place</span>
        <input type="number" min={2} max={5} value={card.stamps ?? 3} onChange={(e) => set({ stamps: Math.max(2, Math.min(5, Number(e.target.value) || 3)) })} />
        <small>2–5. On Hard, 3 or fewer is kinder: the card fills up fast.</small>
      </label>
      <label>
        <span>Speed</span>
        <select value={card.speed ?? 2} onChange={(e) => set({ speed: Number(e.target.value) })}>
          <option value={1}>Slow</option>
          <option value={2}>Medium</option>
          <option value={3}>Fast</option>
        </select>
      </label>
      <label>
        <span>Written on the postcard (optional)</span>
        <input value={card.message ?? ''} maxLength={50} placeholder="e.g. Wish you were here! ❤️" onChange={(e) => set({ message: e.target.value })} />
        <small>Appears in handwriting on the address lines once the card is done.</small>
      </label>
    </>
  );
}

function PaintDoorFields({ day, content, answers, onChange }: { day: number; content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.paint ?? {};
  const design = DOORS[cfg.design ?? 0] ?? DOORS[0];
  const colors = { ...design.example, ...(cfg.colors ?? {}) };
  // The answer is the door's colours: kept in step with every change.
  const commit = (next: NonNullable<GameContent['paint']>) => {
    const d = DOORS[next.design ?? 0] ?? DOORS[0];
    onChange({ ...content, paint: next }, [encodeColors(d, { ...d.example, ...(next.colors ?? {}) })]);
  };
  useEffect(() => {
    const expected = encodeColors(design, colors);
    if (answers[0] !== expected) onChange(content, [expected]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <label>
        <span>Door</span>
        <select value={cfg.design ?? 0} onChange={(e) => commit({ ...cfg, design: Number(e.target.value), colors: {} })}>
          {DOORS.map((d, i) => (
            <option key={d.name} value={i}>{d.name}</option>
          ))}
        </select>
      </label>
      <div className="admin-paint">
        <svg viewBox="0 0 100 130" className="admin-paint-preview" aria-label="The door players must paint">
          <DoorDrawing design={design} colors={colors} />
        </svg>
        <div className="admin-paint-parts">
          {design.regions.map((r) => (
            <label key={r.id}>
              <span>{r.label}</span>
              <select value={colors[r.id]} onChange={(e) => commit({ ...cfg, colors: { ...colors, [r.id]: e.target.value } })}>
                {PALETTE.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
      <label>
        <span>Time to look</span>
        <select value={cfg.show ?? 5} onChange={(e) => commit({ ...cfg, show: Number(e.target.value) })}>
          <option value={0}>Always visible (easiest)</option>
          <option value={10}>10 seconds</option>
          <option value={5}>5 seconds</option>
          <option value={3}>3 seconds (hard)</option>
        </select>
        <small>Players see the painted door for this long, then paint it from memory. After a wrong try they get one more look.</small>
      </label>
      <div className="admin-field">
        <span>Photo to match (optional)</span>
        <ImagePicker day={day} value={cfg.photo} onChange={(photo) => commit({ ...cfg, photo })} />
        <small>Show your own photo of the real door instead of the painted drawing. Pick the colours above to match it.</small>
      </div>
    </>
  );
}

function DoorMemoryFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.doors ?? {};
  const set = (patch: Partial<NonNullable<GameContent['doors']>>) => onChange({ ...content, doors: { ...cfg, ...patch } }, [DOORS_DONE]);
  useEffect(() => {
    if (answers[0] !== DOORS_DONE) onChange(content, [DOORS_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <label>
        <span>Doors on the street</span>
        <select value={cfg.count === 6 ? 6 : 4} onChange={(e) => set({ count: Number(e.target.value) })}>
          <option value={4}>4 doors</option>
          <option value={6}>6 doors (harder)</option>
        </select>
      </label>
      <label>
        <span>Rounds to win</span>
        <input type="number" min={2} max={8} value={cfg.rounds ?? 5} onChange={(e) => set({ rounds: Math.max(2, Math.min(8, Number(e.target.value) || 5)) })} />
        <small>Round 1 opens 2 doors, and each round adds one more. 5 rounds ends with 6 doors in a row.</small>
      </label>
      <label>
        <span>Speed</span>
        <select value={cfg.speed ?? 2} onChange={(e) => set({ speed: Number(e.target.value) })}>
          <option value={1}>Slow</option>
          <option value={2}>Medium</option>
          <option value={3}>Fast</option>
        </select>
      </label>
    </>
  );
}

function WreathFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.wreath ?? {};
  const set = (patch: Partial<NonNullable<GameContent['wreath']>>) => onChange({ ...content, wreath: { ...cfg, ...patch } }, [WREATH_DONE]);
  useEffect(() => {
    if (answers[0] !== WREATH_DONE) onChange(content, [WREATH_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const count = (key: 'bows' | 'cones' | 'oranges' | 'mistletoe', label: string, fallback: number) => (
    <label>
      <span>{label}</span>
      <input type="number" min={0} max={10} value={cfg[key] ?? fallback} onChange={(e) => set({ [key]: Math.max(0, Math.min(10, Number(e.target.value) || 0)) })} />
    </label>
  );
  return (
    <>
      <div className="admin-wreath-counts">
        {count('bows', 'Red bows', 5)}
        {count('cones', 'Pine cones', 3)}
        {count('oranges', 'Orange slices', 2)}
        {count('mistletoe', 'Mistletoe', 3)}
      </div>
      <label>
        <span>Message on the wooden sign</span>
        <input value={cfg.message ?? ''} maxLength={42} placeholder="e.g. Merry Christmas from Viscri" onChange={(e) => set({ message: e.target.value })} />
        <small>Burnt into the sign in the middle once every decoration is on the wreath.</small>
      </label>
    </>
  );
}

/** Stores a game's fixed answer as soon as its type is picked (games solved by finishing them). */
function FixedAnswer({ answers, value, content, onChange }: { answers: string[]; value: string; content: GameContent; onChange: Props['onChange'] }) {
  useEffect(() => {
    if (answers[0] !== value) onChange(content, [value]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function SpotDiffFields({ content, onChange }: { content: GameContent; onChange: Props['onChange'] }) {
  const url = useImageUrl(content.image);
  const size = usePhotoSize(url);
  const spots = content.spots ?? [];
  const set = (next: DiffSpot[]) => onChange({ ...content, spots: next }, [SPOTDIFF_DONE]);
  if (!url || !size) return <p className="admin-muted">Loading the photo…</p>;
  const ratio = size.h / size.w;
  const add = (x: number, y: number) => {
    if (spots.length >= 10) return;
    // New spots take turns between colour, disappear, mirror and grow.
    const cycle: DiffSpot['effect'][] = ['color', 'gone', 'flip', 'bigger'];
    set([...spots, { x, y, r: 0.07, effect: cycle[spots.length % cycle.length] }]);
  };
  return (
    <>
      <small>Tap the photo to mark each difference (up to 10). The second photo shows what players will see.</small>
      <div className="admin-spotdiff">
        <DiffPhoto url={url} ratio={ratio} spots={spots} altered={false} onTap={add} className="admin-spotdiff-photo is-editing">
          {spots.map((s, i) => (
            <g key={i}>
              <circle cx={s.x * 1000} cy={s.y * 1000 * ratio} r={s.r * 1000} className="admin-spot" />
              <text x={s.x * 1000} y={s.y * 1000 * ratio + 14} textAnchor="middle" className="admin-spot-num">{i + 1}</text>
            </g>
          ))}
        </DiffPhoto>
        <DiffPhoto url={url} ratio={ratio} spots={spots} altered className="admin-spotdiff-photo" />
      </div>
      {spots.map((s, i) => (
        <div key={i} className="admin-spot-row">
          <strong>{i + 1}</strong>
          <select value={s.effect} onChange={(e) => set(spots.map((x, k) => (k === i ? { ...x, effect: e.target.value as DiffSpot['effect'] } : x)))}>
            {DIFF_EFFECTS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
          <input type="range" min={0.03} max={0.16} step={0.005} value={s.r} aria-label="Size" onChange={(e) => set(spots.map((x, k) => (k === i ? { ...x, r: Number(e.target.value) } : x)))} />
          <button type="button" className="admin-link admin-link--danger" onClick={() => set(spots.filter((_, k) => k !== i))}>
            Remove
          </button>
        </div>
      ))}
    </>
  );
}

function HigherLowerFields({ day, content, answers, onChange }: { day: number; content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.hl ?? {};
  const items: HLItem[] = cfg.items ?? [];
  const set = (patch: Partial<NonNullable<GameContent['hl']>>) => onChange({ ...content, hl: { ...cfg, ...patch } }, [HL_DONE]);
  const setItem = (i: number, patch: Partial<HLItem>) => set({ items: items.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  useEffect(() => {
    if (answers[0] !== HL_DONE) onChange(content, [HL_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <label>
        <span>Question (optional)</span>
        <input value={cfg.question ?? ''} placeholder="e.g. Older or younger?" onChange={(e) => set({ question: e.target.value })} />
      </label>
      <div className="admin-hl-words">
        <label>
          <span>“Higher” button</span>
          <input value={cfg.up ?? ''} placeholder="Higher" onChange={(e) => set({ up: e.target.value })} />
        </label>
        <label>
          <span>“Lower” button</span>
          <input value={cfg.down ?? ''} placeholder="Lower" onChange={(e) => set({ down: e.target.value })} />
        </label>
      </div>
      <small>For example “Older” / “Younger”, “Further” / “Closer”, “More” / “Fewer”.</small>
      {items.map((it, i) => (
        <div key={i} className="admin-hl-item">
          <strong>{i + 1}</strong>
          <input className="admin-hl-emoji" value={it.emoji ?? ''} maxLength={4} placeholder="🐶" aria-label="Emoji" onChange={(e) => setItem(i, { emoji: e.target.value })} />
          <input value={it.label} placeholder="e.g. Our dog Rex" aria-label="Name" onChange={(e) => setItem(i, { label: e.target.value })} />
          <input type="number" value={Number.isFinite(it.value) ? it.value : ''} placeholder="7" aria-label="Number" onChange={(e) => setItem(i, { value: e.target.value === '' ? NaN : Number(e.target.value) })} />
          <input value={it.unit ?? ''} placeholder="years" aria-label="Unit" onChange={(e) => setItem(i, { unit: e.target.value })} />
          <button type="button" className="admin-link admin-link--danger" onClick={() => set({ items: items.filter((_, k) => k !== i) })} aria-label="Remove card">✕</button>
          <div className="admin-hl-photo">
            <ImagePicker day={day} value={it.image} label="Photo (optional)" onChange={(image) => setItem(i, { image })} />
          </div>
        </div>
      ))}
      {items.length < 12 && (
        <button type="button" className="admin-link" onClick={() => set({ items: [...items, { label: '', value: NaN }] })}>
          + Add a card
        </button>
      )}
      <label className="admin-check">
        <input type="checkbox" checked={Boolean(cfg.shuffle)} onChange={(e) => set({ shuffle: e.target.checked })} />
        <span>Shuffle the cards each game (otherwise they come in this order)</span>
      </label>
    </>
  );
}

function BreakfastFields({ content, answers, onChange }: { content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.breakfast ?? {};
  const topics: BreakfastTopic[] = cfg.topics ?? [];
  const set = (patch: Partial<NonNullable<GameContent['breakfast']>>) => onChange({ ...content, breakfast: { ...cfg, ...patch } }, [BREAKFAST_DONE]);
  const setTopic = (i: number, patch: Partial<BreakfastTopic>) => set({ topics: topics.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  useEffect(() => {
    if (answers[0] !== BREAKFAST_DONE) onChange(content, [BREAKFAST_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const talked = topics.filter((t) => t.discussed && t.text?.trim()).length;
  return (
    <>
      <small>
        {topics.length} topic{topics.length === 1 ? '' : 's'} · {talked} talked about. Players see them shuffled on a bingo card and tick the ones that came up.
      </small>
      {topics.map((t, i) => (
        <div key={i} className="admin-topic">
          <input className="admin-topic-emoji" value={t.emoji ?? ''} maxLength={4} placeholder="☕" aria-label="Emoji" onChange={(e) => setTopic(i, { emoji: e.target.value })} />
          <input value={t.text} maxLength={40} placeholder="e.g. The weather" aria-label="Topic" onChange={(e) => setTopic(i, { text: e.target.value })} />
          <div className="admin-bottle-kind" role="radiogroup" aria-label="Talked about?">
            <button type="button" className={t.discussed ? 'is-on' : ''} onClick={() => setTopic(i, { discussed: true })}>✓ Talked about</button>
            <button type="button" className={!t.discussed ? 'is-on is-no' : ''} onClick={() => setTopic(i, { discussed: false })}>✗ Not</button>
          </div>
          <button type="button" className="admin-link admin-link--danger" onClick={() => set({ topics: topics.filter((_, k) => k !== i) })}>Remove</button>
        </div>
      ))}
      {topics.length < 16 && (
        <button type="button" className="admin-link" onClick={() => set({ topics: [...topics, { text: '', discussed: true }] })}>
          + Add a topic
        </button>
      )}
      <label>
        <span>Mistakes allowed</span>
        <select value={cfg.mistakes ?? 0} onChange={(e) => set({ mistakes: Number(e.target.value) })}>
          <option value={0}>None: the card must be exactly right</option>
          <option value={1}>1 (a wrong tick or a missed topic)</option>
          <option value={2}>2</option>
        </select>
      </label>
      <label className="admin-check">
        <input type="checkbox" checked={cfg.showCount !== false} onChange={(e) => set({ showCount: e.target.checked })} />
        <span>Tell players how many topics came up (easier)</span>
      </label>
      <small>A wrong card counts as a wrong try; players see how many topics they got right, but not which.</small>
    </>
  );
}

function BottlesFields({ day, content, answers, onChange }: { day: number; content: GameContent; answers: string[]; onChange: Props['onChange'] }) {
  const cfg = content.bottles ?? {};
  const items: BottleItem[] = cfg.items ?? [];
  const set = (patch: Partial<NonNullable<GameContent['bottles']>>) => onChange({ ...content, bottles: { ...cfg, ...patch } }, [BOTTLES_DONE]);
  const setItem = (i: number, patch: Partial<BottleItem>) => set({ items: items.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  useEffect(() => {
    if (answers[0] !== BOTTLES_DONE) onChange(content, [BOTTLES_DONE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {items.map((b, i) => (
        <div key={i} className="admin-bottle">
          <strong>{i + 1}</strong>
          <ImagePicker day={day} value={b.image} label="Bottle photo" onChange={(image) => setItem(i, { image })} />
          <div className="admin-bottle-kind" role="radiogroup" aria-label="Mineral or still">
            <button type="button" className={b.sparkling ? 'is-on' : ''} onClick={() => setItem(i, { sparkling: true })}>🫧 Mineral</button>
            <button type="button" className={!b.sparkling ? 'is-on' : ''} onClick={() => setItem(i, { sparkling: false })}>💧 Still</button>
          </div>
          <input value={b.label ?? ''} maxLength={24} placeholder="Name (optional), e.g. Borsec" aria-label="Name" onChange={(e) => setItem(i, { label: e.target.value })} />
          <button type="button" className="admin-link admin-link--danger" onClick={() => set({ items: items.filter((_, k) => k !== i) })}>Remove</button>
        </div>
      ))}
      {items.length < 12 && (
        <button type="button" className="admin-link" onClick={() => set({ items: [...items, { sparkling: items.length % 2 === 0 }] })}>
          + Add a bottle
        </button>
      )}
      <label>
        <span>Mistakes allowed</span>
        <select value={cfg.mistakes ?? 1} onChange={(e) => set({ mistakes: Number(e.target.value) })}>
          <option value={0}>None: every bottle right</option>
          <option value={1}>1</option>
          <option value={2}>2</option>
          <option value={3}>3</option>
        </select>
        <small>Players see the bottles in a random order. Too many mix-ups counts as a wrong try.</small>
      </label>
    </>
  );
}

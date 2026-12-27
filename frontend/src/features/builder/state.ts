import { atom, type WritableAtom } from "jotai";
import { atomWithStorage, type RESET } from "jotai/utils";

import type { Build, Game, GrantedSkill, Lockable, SavedSet } from "@/features/builder/types";

const EMPTY_BUILD: Build = {
  pieces: { head: null, chest: null, arms: null, waist: null, legs: null },
  charmId: null,
  weapon: null,
};

// The game on screen. Everything below is kept once per game: World's under the keys it has
// always had, so a hunter's set from before Wilds is still there, and Wilds' under `wilds:`.
export const gameAtom = atomWithStorage<Game>("game", "mhw", undefined, { getOnInit: true });

type Action<T> = T | ((prev: T) => T) | typeof RESET;

// One stored atom per game, read and written through the one for the game on screen, so no
// caller has to know there are two. getOnInit avoids a flash of empty.
function perGame<T>(key: string, initial: T): WritableAtom<T, [Action<T>], void> {
  const stored = {
    mhw: atomWithStorage<T>(key, initial, undefined, { getOnInit: true }),
    wilds: atomWithStorage<T>(`wilds:${key}`, initial, undefined, { getOnInit: true }),
  };
  return atom(
    (get) => get(stored[get(gameAtom)]),
    (get, set, update: Action<T>) => set(stored[get(gameAtom)], update),
  );
}

// kept in localStorage so a refresh doesn't throw the set away
export const buildAtom = perGame<Build>("build", EMPTY_BUILD);

// what the set search aims for: most important skill first, `level` is the target
export const wantedAtom = perGame<GrantedSkill[]>("wanted", []);

// monsters (ids) not slain yet: the set search leaves out the armor that needs their materials
export const unslainAtom = perGame<string[]>("unslain", []);

// the rows the set search has to keep as they are: the piece, and the jewels on it
export const lockedAtom = perGame<Lockable[]>("locked", []);

// the sets kept under a name, newest first: this browser's only, like everything here
export const savedSetsAtom = perGame<SavedSet[]>("sets", []);

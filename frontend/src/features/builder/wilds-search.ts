// The set search for Wilds: World's `recommend` over the whole set, armor, talisman and weapon
// ranked together. What it has to be told is that Wilds has two kinds of jewel, one for a
// weapon's slots and one for armor's, and `recommend` knows one. No skill has a jewel of both
// kinds, so the weapon's part can be settled before the search: for each talisman there is one
// best way to fill the weapon's few slots, whatever the armor. The talisman is handed to
// `recommend` with the skills of that filling on it, and the armor jewels are the only ones it
// places. A talisman that carries a weapon skill thus frees a weapon slot for another.
import { appraisedFor, charmOf, lightest } from "./appraised.ts";
import { recommend, type Locked } from "./recommend.ts";
import { keyOf } from "./saved.ts";
import type {
  Build,
  Catalog,
  Charm,
  Decoration,
  EquippedWeapon,
  GrantedSkill,
} from "./types.ts";

// How many other ways to fill the weapon are offered beside the best one, and how many sets that
// need an appraised talisman are offered ahead of the sets that need none.
const TRADES = 3;
const APPRAISED = 3;

const NO_CHARM = "no-charm"; // the id of wearing none, while the filling rides on the charm

export function recommendWilds(
  wanted: GrantedSkill[],
  catalog: Catalog,
  limit = 10,
  weaponId: string | null = null,
  locked: Locked = {},
): Build[] {
  // read back from localStorage, as in `recommend`: skills the catalog lost go, levels stop at the cap
  const targets = wanted.flatMap(({ skill, level }) => {
    const max = catalog.skills.get(skill)?.max_level;
    return max ? [{ skill, level: Math.max(1, Math.min(level, max)) }] : [];
  });
  if (targets.length === 0) return [];
  const ways = waysToFill(targets, catalog, weaponId, locked.weapon);
  const levels = (charm: Charm | undefined) =>
    targets.map(({ skill }) => charm?.skills.find((s) => s.skill === skill)?.level ?? 0);
  const fill = (charm: Charm | undefined) => bestWay(ways, targets, levels(charm));

  const armorJewels = [...catalog.decorations].filter(([, jewel]) => jewel.kind !== "weapon");
  const search = (charms: (Charm | undefined)[], count: number) => {
    const loaded = charms.map((charm) => {
      const { reached } = fill(charm);
      const have = levels(charm);
      const skills = targets.map(({ skill }, i) => ({ skill, level: have[i] + reached[i] }));
      const id = charm?.id ?? NO_CHARM;
      return [id, { ...charm, id, skills: skills.filter((s) => s.level > 0) } as Charm] as const;
    });
    const side = { ...catalog, decorations: new Map(armorJewels), charms: new Map(loaded) };
    return recommend(targets, side, count, null, {
      pieces: locked.pieces,
      charmId: held ? held.id : null,
    }).map((set) => ({ ...set, charmId: set.charmId === NO_CHARM ? null : set.charmId }));
  };
  const withWeapon = (set: Build): Build => ({
    ...set,
    weapon: fill(charmOf(catalog, set.charmId)).weapon,
  });

  const held = charmOf(catalog, locked.charmId);
  const plain = search(held ? [held] : [undefined, ...catalog.charms.values()], limit);
  const best = withWeapon(plain[0]);
  const score = (set: Build) => {
    const have = targets.map(() => 0);
    const add = (skills: GrantedSkill[] = []) => {
      for (const { skill, level } of skills) {
        targets.forEach((target, i) => (have[i] += target.skill === skill ? level : 0));
      }
    };
    const jewels = (ids: (string | null)[]) =>
      ids.forEach((id) => add(catalog.decorations.get(id ?? "")?.skills));
    for (const piece of Object.values(set.pieces)) {
      if (!piece) continue;
      add(catalog.armors.get(piece.armorId)?.skills);
      jewels(piece.decoIds);
    }
    add(charmOf(catalog, set.charmId)?.skills);
    add(catalog.weapons.get(set.weapon?.weaponId ?? "")?.skills);
    jewels(set.weapon?.decoIds ?? []);
    return have.map((p, i) => Math.min(p, targets[i].level));
  };
  const reached = score(best);
  // A roll is asked for whole, and a skill on it can be one the set reaches without it. Those go:
  // the fewer it has to have, the likelier it is to be had.
  const lighten = (set: Build): Build => {
    const goal = score(set);
    let skills = charmOf(catalog, set.charmId)?.skills ?? [];
    const short = (less: GrantedSkill[]) =>
      compare(goal, score({ ...set, charmId: lightest(less, catalog.skills)?.id ?? null })) > 0;
    for (const granted of skills) {
      const less = skills.filter((other) => other !== granted);
      if (less.length > 0 && !short(less)) skills = less;
    }
    return { ...set, charmId: lightest(skills, catalog.skills)?.id ?? set.charmId };
  };
  // An appraised talisman is a matter of luck, so it is asked for only when the sets that need
  // none fall short, and only where it gets further.
  const lucky: Build[] =
    held || reached.every((p, i) => p >= targets[i].level)
      ? []
      : search(appraisedFor(targets, catalog.skills), APPRAISED)
          .map(withWeapon)
          .filter((set) => compare(score(set), reached) > 0)
          .map(lighten)
          .filter((set, i, all) => all.findIndex((other) => keyOf(other) === keyOf(set)) === i);

  // The trades come right after the best set, not behind nine twins of it.
  const trades = tradesOf(ways, targets, levels(charmOf(catalog, best.charmId))).map(({ weapon }) => ({ ...best, weapon }));
  return [...lucky, best, ...trades, ...plain.slice(1).map(withWeapon)].slice(0, limit);
}

// levels reached, compared first skill first
const compare = (a: number[], b: number[]) => {
  const at = a.findIndex((p, i) => p !== b[i]);
  return at < 0 ? 0 : a[at] - b[at];
};

// The skills that of all that can be forged only a weapon and its jewels bring: no armor, forged
// talisman or armor jewel has them. An appraised talisman can.
export function weaponOnly(catalog: Catalog): Set<string> {
  const ids = (rows: Iterable<{ skills?: GrantedSkill[] }>) =>
    [...rows].flatMap((row) => row.skills?.map(({ skill }) => skill) ?? []);
  const jewels = [...catalog.decorations.values()];
  const only = new Set(ids([...catalog.weapons.values(), ...jewels.filter((j) => j.kind === "weapon")]));
  const elsewhere = [
    ...catalog.armors.values(),
    ...catalog.charms.values(),
    ...jewels.filter((j) => j.kind !== "weapon"),
  ];
  for (const id of ids(elsewhere)) only.delete(id);
  return only;
}

interface Way {
  reached: number[]; // the level of each target, never past it
  used: number;
  weapon: EquippedWeapon | null;
}

// Every way to fill the weapon's empty slots that reaches something different: three slots at
// most, and only the jewels that bring a wanted skill. Of two that reach the same, the one with
// fewer jewels. A locked weapon keeps the jewels on it. Without a weapon, one way: nothing.
function waysToFill(
  targets: GrantedSkill[],
  catalog: Catalog,
  weaponId: string | null,
  locked?: EquippedWeapon | null,
): Way[] {
  const base = targets.map(() => 0);
  const weapon = catalog.weapons.get(weaponId ?? "");
  if (!weapon) return [{ reached: base, used: 0, weapon: null }];
  const kept = locked?.weaponId === weapon.id ? locked.decoIds : undefined;
  const decoIds = weapon.slots.map((_, at) => kept?.[at] ?? null);
  const open = weapon.slots.flatMap((level, at) => (decoIds[at] ? [] : [{ level, at }]));

  const index = new Map(targets.map(({ skill }, i) => [skill, i]));
  const add = (have: number[], granted: GrantedSkill[] = []) => {
    for (const { skill, level } of granted) {
      const i = index.get(skill);
      if (i !== undefined) have[i] = Math.min(have[i] + level, targets[i].level);
    }
  };
  add(base, weapon.skills);
  for (const id of decoIds) if (id) add(base, catalog.decorations.get(id)?.skills);

  const biggest = Math.max(0, ...open.map(({ level }) => level));
  const candidates: Decoration[] = [...catalog.decorations.values()].filter(
    (jewel) =>
      jewel.kind !== "armor" &&
      jewel.slot <= biggest &&
      jewel.skills.some(({ skill }) => index.has(skill)),
  );
  // the levels reached as the digits of one number, which tells two ways apart
  const radix = Math.max(...targets.map(({ level }) => level)) + 1;
  const ways = new Map<number, Way & { picks: (string | null)[] }>();
  const picks: (string | null)[] = open.map(() => null);
  const walk = (k: number, have: number[], used: number) => {
    if (k === open.length) {
      const key = have.reduce((total, p) => total * radix + p, 0);
      const known = ways.get(key);
      if (!known || used < known.used) {
        ways.set(key, { reached: have, used, weapon: null, picks: picks.slice() });
      }
      return;
    }
    picks[k] = null;
    walk(k + 1, have, used);
    for (const jewel of candidates) {
      if (jewel.slot > open[k].level) continue;
      const next = have.slice();
      add(next, jewel.skills);
      picks[k] = jewel.id;
      walk(k + 1, next, used + 1);
    }
    picks[k] = null;
  };
  walk(0, base, 0);
  return [...ways.values()].map(({ reached, used, picks }) => {
    const filled = decoIds.slice();
    picks.forEach((id, k) => (filled[open[k].at] = id));
    return { reached, used, weapon: { weaponId: weapon.id, decoIds: filled } };
  });
}

// The best of `ways` beside a talisman that already brings `have`, compared as the sets are, by
// the level reached of each skill first skill first, then by fewer jewels. It is asked once for
// every talisman, so it makes nothing it does not need.
function bestWay(ways: Way[], targets: GrantedSkill[], have: number[]): Way {
  let best = ways[0];
  for (const way of ways) {
    let by = 0;
    for (let i = 0; i < targets.length && by === 0; i++) {
      const goal = targets[i].level;
      by = Math.min(way.reached[i] + have[i], goal) - Math.min(best.reached[i] + have[i], goal);
    }
    if (by > 0 || (by === 0 && way.used < best.used)) best = way;
  }
  return best;
}

// Three slots are soon full, and the strict order then leaves the last skill at nothing for one
// more level of the first. So the best way is followed by up to `TRADES` others, the most levels
// in all first: each reaches more of some skill than any before it, and gives up some of another.
// When the best meets every target there are none.
function tradesOf(ways: Way[], targets: GrantedSkill[], have: number[]): Way[] {
  const reach = (way: Way) => way.reached.map((p, i) => Math.min(p + have[i], targets[i].level));
  const sum = (levels: number[]) => levels.reduce((total, p) => total + p, 0);
  const offered = [reach(bestWay(ways, targets, have))];
  const trades: Way[] = [];
  const others = ways
    .map((way) => ({ way, levels: reach(way) }))
    .sort(
      (a, b) =>
        sum(b.levels) - sum(a.levels) ||
        compare(b.levels, a.levels) ||
        a.way.used - b.way.used,
    );
  for (const { way, levels } of others) {
    if (trades.length === TRADES) break;
    if (offered.some((other) => other.every((p, i) => p >= levels[i]))) continue;
    offered.push(levels);
    trades.push(way);
  }
  return trades;
}

export function fillWeapon(
  wanted: GrantedSkill[],
  catalog: Catalog,
  weaponId: string | null,
  locked?: EquippedWeapon | null,
): EquippedWeapon | null {
  const targets = wanted.filter(({ skill }) => catalog.skills.has(skill));
  const ways = waysToFill(targets, catalog, weaponId, locked);
  return bestWay(ways, targets, targets.map(() => 0)).weapon;
}

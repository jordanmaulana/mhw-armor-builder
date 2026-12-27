// The set search for Wilds, which splits in two where World's is one. A Wilds jewel is for a
// weapon or for armor, never both, and the skills of the two kinds do not overlap: the weapon
// and its jewels bring weapon skills, the armor, its jewels and the talisman armor skills. So
// what goes on the weapon changes nothing the armor can reach, and the other way round: the
// armor is World's search with the armor jewels alone and no weapon, and the weapon, a given,
// has its few slots filled once, the same for every set but the trades (`fillWeapons`).
import { recommend, type Locked } from "./recommend.ts";
import type { Build, Catalog, Decoration, EquippedWeapon, GrantedSkill } from "./types.ts";

export function recommendWilds(
  wanted: GrantedSkill[],
  catalog: Catalog,
  limit = 10,
  weaponId: string | null = null,
  locked: Locked = {},
): Build[] {
  const armorJewels = [...catalog.decorations].filter(([, jewel]) => jewel.kind !== "weapon");
  const armorSide = { ...catalog, decorations: new Map(armorJewels) };
  const sets = recommend(wanted, armorSide, limit, null, {
    pieces: locked.pieces,
    charmId: locked.charmId,
  });
  const fills = fillWeapons(wanted, catalog, weaponId, locked.weapon);
  if (fills.length === 0) return sets.map((set) => ({ ...set, weapon: null }));
  const [first, ...others] = sets;
  if (!first) return [];
  // The trades come right after the best set, not behind nine twins of it.
  return [
    ...fills.map((weapon) => ({ ...first, weapon })),
    ...others.map((set) => ({ ...set, weapon: fills[0] })),
  ].slice(0, limit);
}

// The skills only a weapon and its jewels bring: no armor, talisman or armor jewel has them.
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

// How many other ways to fill the weapon are offered beside the best one.
const TRADES = 3;

// The weapon with its empty slots filled for `wanted`, every way tried: three slots at most, and
// only the jewels that bring a wanted skill. The best comes first, compared as the sets are, by
// the level reached of each skill (never past its target) first skill first, then by fewer
// jewels. A locked weapon keeps the jewels on it. Empty without a weapon.
//
// Three slots are soon full, and the strict order then leaves the last skill at nothing for one
// more level of the first. So the best is followed by up to `TRADES` others, the most levels in
// all first: each reaches more of some skill than any before it, and gives up some of another.
// When the best meets every target there are none.
export function fillWeapons(
  wanted: GrantedSkill[],
  catalog: Catalog,
  weaponId: string | null,
  locked?: EquippedWeapon | null,
): EquippedWeapon[] {
  const weapon = catalog.weapons.get(weaponId ?? "");
  if (!weapon) return [];
  const kept = locked?.weaponId === weapon.id ? locked.decoIds : undefined;
  const decoIds = weapon.slots.map((_, at) => kept?.[at] ?? null);
  const open = weapon.slots.flatMap((level, at) => (decoIds[at] ? [] : [{ level, at }]));

  const targets = wanted.filter(({ skill }) => catalog.skills.has(skill));
  const index = new Map(targets.map(({ skill }, i) => [skill, i]));
  const add = (have: number[], granted: GrantedSkill[] = []) => {
    for (const { skill, level } of granted) {
      const i = index.get(skill);
      if (i !== undefined) have[i] += level;
    }
  };
  const base = targets.map(() => 0);
  add(base, weapon.skills);
  for (const id of decoIds) if (id) add(base, catalog.decorations.get(id)?.skills);

  const biggest = Math.max(0, ...open.map(({ level }) => level));
  const candidates: Decoration[] = [...catalog.decorations.values()].filter(
    (jewel) =>
      jewel.kind !== "armor" &&
      jewel.slot <= biggest &&
      jewel.skills.some(({ skill }) => index.has(skill)),
  );
  // lexicographic, first skill first, as one number: each level a digit in base (max target + 1)
  const radix = Math.max(1, ...targets.map(({ level }) => level)) + 1;
  const score = (have: number[]) =>
    have.reduce((total, p, i) => total * radix + Math.min(p, targets[i].level), 0);

  // by score, which is as good as by levels reached: two ways that score alike reach the same
  interface Way {
    reached: number[];
    used: number;
    picks: (Decoration | null)[];
  }
  const ways = new Map<number, Way>();
  const picks: (Decoration | null)[] = open.map(() => null);
  const walk = (k: number, have: number[], used: number) => {
    if (k === open.length) {
      const total = score(have);
      const known = ways.get(total);
      if (!known || used < known.used) {
        const reached = have.map((p, i) => Math.min(p, targets[i].level));
        ways.set(total, { reached, used, picks: picks.slice() });
      }
      return;
    }
    picks[k] = null;
    walk(k + 1, have, used);
    for (const jewel of candidates) {
      if (jewel.slot > open[k].level) continue;
      const next = have.slice();
      add(next, jewel.skills);
      picks[k] = jewel;
      walk(k + 1, next, used + 1);
    }
    picks[k] = null;
  };
  walk(0, base, 0);

  const sum = (levels: number[]) => levels.reduce((total, p) => total + p, 0);
  const [best, ...rest] = [...ways].sort(([a], [b]) => b - a).map(([, way]) => way);
  const offered = [best];
  // the sort is stable, so of two with as many levels the one better by the list's order is first
  for (const way of rest.sort((a, b) => sum(b.reached) - sum(a.reached))) {
    if (offered.length > TRADES) break;
    const beaten = offered.some(({ reached }) => reached.every((p, i) => p >= way.reached[i]));
    if (!beaten) offered.push(way);
  }
  return offered.map((way) => {
    const filled = decoIds.slice();
    way.picks.forEach((jewel, k) => (filled[open[k].at] = jewel?.id ?? null));
    return { weaponId: weapon.id, decoIds: filled };
  });
}

// The set search for Wilds, which splits in two where World's is one. A Wilds jewel is for a
// weapon or for armor, never both, and the skills of the two kinds do not overlap: the weapon
// and its jewels bring weapon skills, the armor, its jewels and the talisman armor skills. So
// what goes on the weapon changes nothing the armor can reach, and the other way round: the
// armor is World's search with the armor jewels alone and no weapon, and the weapon, a given,
// has its few slots filled once, the same for every set.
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
  const weapon = fillWeapon(wanted, catalog, weaponId, locked.weapon);
  if (sets.length === 0 && weapon) {
    const pieces = { head: null, chest: null, arms: null, waist: null, legs: null };
    return [{ pieces: { ...pieces, ...locked.pieces }, charmId: locked.charmId ?? null, weapon }];
  }
  return sets.map((set) => ({ ...set, weapon }));
}

// The weapon with its empty slots filled for `wanted`, every way tried: three slots at most, and
// only the jewels that bring a wanted skill. Compared as the sets are, by the level reached of
// each skill (never past its target) first skill first, then by fewer jewels. A locked weapon
// keeps the jewels on it.
export function fillWeapon(
  wanted: GrantedSkill[],
  catalog: Catalog,
  weaponId: string | null,
  locked?: EquippedWeapon | null,
): EquippedWeapon | null {
  const weapon = catalog.weapons.get(weaponId ?? "");
  if (!weapon) return null;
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

  let best = { score: score(base), used: 0, picks: open.map(() => null as Decoration | null) };
  const picks: (Decoration | null)[] = open.map(() => null);
  const walk = (k: number, have: number[], used: number) => {
    if (k === open.length) {
      const total = score(have);
      if (total > best.score || (total === best.score && used < best.used)) {
        best = { score: total, used, picks: picks.slice() };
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
  best.picks.forEach((jewel, k) => (decoIds[open[k].at] = jewel?.id ?? null));
  return { weaponId: weapon.id, decoIds };
}

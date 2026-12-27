// Self-check for what Wilds does differently: a weapon's skills count, a set bonus and a group
// skill are skills whose level is the tiers reached, and a jewel goes on a weapon or on armor,
// never both. Run by `pnpm test` with node, like the others.
import { appraisedFor, charmOf, GROUPS, isAppraised } from "./appraised.ts";
import { computeTotals, describeWeapon } from "./totals.ts";
import type { Armor, Build, Catalog, Decoration, SetBonus, Skill, Weapon } from "./types.ts";
import { fillWeapon, recommendWilds, weaponOnly } from "./wilds-search.ts";

function check(what: string, actual: unknown, expected: unknown) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
const skill = (id: string, max_level: number): Skill => ({
  id,
  name: id,
  icon_url: "",
  description: "",
  max_level,
  secret_name: "",
  secret_max_level: null,
  levels: [],
});
const armor = (id: string, type: Armor["type"], over: Partial<Armor> = {}): Armor => ({
  id,
  name: id,
  type,
  rarity: 8,
  defense: 60,
  slots: [],
  fire_res: 0,
  water_res: 0,
  thunder_res: 0,
  ice_res: 0,
  dragon_res: 0,
  icon_url_male: "",
  icon_url_female: "",
  skills: [],
  set_bonus: null,
  group_skill: null,
  hunts: [],
  ...over,
});
const jewel = (id: string, kind: Decoration["kind"], slot: number, on: string, level = 1) => ({
  id,
  name: id,
  kind,
  slot,
  rarity: 5,
  skills: [{ skill: on, level }],
});

// weapon skills: attack (5), crit (5); armor skills: we (5), guard (3)
const tyranny: SetBonus = {
  id: "tyranny",
  name: "Gore Magala's Tyranny",
  icon_url: "",
  effects: ["Frenzy.", "Frenzy and attack."],
  tiers: [
    { pieces: 2, skill: "Black Eclipse I" },
    { pieces: 4, skill: "Black Eclipse II" },
  ],
  skill: "tyranny-skill",
};
const soul: SetBonus = {
  id: "soul",
  name: "Lord's Soul",
  icon_url: "",
  effects: ["Survive a lethal hit."],
  tiers: [{ pieces: 3, skill: "Guts (Tenacity)" }],
  skill: "soul-skill",
};
const blade: Weapon = {
  id: "blade",
  name: "blade",
  type: "long_sword",
  rarity: 8,
  attack: 693,
  affinity: 5,
  defense: 0,
  slots: [3, 2, 1],
  elements: [],
  element_hidden: false,
  skill: "",
  skills: [{ skill: "attack", level: 1 }],
};
const catalog: Catalog = {
  game: "wilds",
  skills: byId([
    skill("attack", 5),
    skill("crit", 5),
    skill("we", 5),
    skill("guard", 3),
    skill("tyranny-skill", 2),
    skill("soul-skill", 1),
  ]),
  setBonuses: byId([tyranny, soul]),
  armors: byId([
    armor("helm", "head", { slots: [3], set_bonus: "tyranny", group_skill: "soul" }),
    armor("mail", "chest", { set_bonus: "tyranny", group_skill: "soul", skills: [{ skill: "we", level: 2 }] }),
    armor("arms", "arms", { set_bonus: "tyranny", group_skill: "soul" }),
    armor("coil", "waist", { set_bonus: "tyranny", skills: [{ skill: "guard", level: 1 }] }),
  ]),
  decorations: byId([
    jewel("attack-3", "weapon", 3, "attack", 3),
    jewel("attack-1", "weapon", 1, "attack"),
    jewel("crit-2", "weapon", 2, "crit", 2),
    jewel("we-3", "armor", 3, "we"),
    jewel("guard-1", "armor", 1, "guard"),
  ]),
  charms: new Map(),
  monsters: new Map(),
  weapons: byId([blade]),
};

const build: Build = {
  pieces: {
    head: { armorId: "helm", decoIds: [null] },
    chest: { armorId: "mail", decoIds: [] },
    arms: { armorId: "arms", decoIds: [] },
    waist: { armorId: "coil", decoIds: [] },
    legs: null,
  },
  charmId: null,
  weapon: { weaponId: "blade", decoIds: ["attack-3", null, null] },
};
const totals = computeTotals(build, catalog);
const level = (id: string) => totals.skills.find((total) => total.skill.id === id);
check("the weapon's own skill counts, with its jewel's", level("attack")?.level, 4);
check("four pieces reach the set bonus's second tier", level("tyranny-skill"), {
  skill: catalog.skills.get("tyranny-skill"),
  points: 2,
  level: 2,
  bonus: 2,
});
check("three pieces of a group reach its skill", level("soul-skill")?.level, 1);
check(
  "the bonuses' skills come after the gear's, highest first",
  totals.skills.map((total) => total.skill.id),
  ["attack", "we", "guard", "tyranny-skill", "soul-skill"],
);
check(
  "both bonuses are listed with their pieces",
  totals.setBonuses.map(({ bonus, pieces }) => [bonus.id, pieces]),
  [["tyranny", 4], ["soul", 3]],
);
check(
  "a Wilds weapon's line ends in its skills",
  describeWeapon(blade, catalog.skills),
  "Affinity +5% · attack +1",
);

// the weapon's slots get weapon jewels, the best for the list: attack in the 3, crit in the 2
check(
  "the weapon is filled with weapon jewels only",
  fillWeapon([{ skill: "crit", level: 2 }, { skill: "we", level: 3 }, { skill: "attack", level: 5 }], catalog, "blade"),
  { weaponId: "blade", decoIds: ["attack-3", "crit-2", "attack-1"] },
);
check(
  "a locked weapon keeps its jewels, and a jewel takes the smallest slot it fits",
  fillWeapon([{ skill: "crit", level: 2 }], catalog, "blade", {
    weaponId: "blade",
    decoIds: [null, null, "attack-1"],
  }),
  { weaponId: "blade", decoIds: [null, "crit-2", "attack-1"] },
);
check("no weapon, nothing to fill", fillWeapon([{ skill: "crit", level: 2 }], catalog, null), null);

// More weapon skills than the slots hold: Guard 3, Guard Up 3, Offensive Guard 3 and Critical Eye
// 5 on a lance with three level 3 slots and no skill of its own. Order alone leaves Critical Eye
// at 0, so the trade that gives up one level of Guard for three of it has to be offered too.
const pair = (id: string, main: string) => ({
  ...jewel(id, "weapon", 3, main, 3),
  skills: [{ skill: main, level: 3 }, { skill: "guard", level: 1 }],
});
const crowded: Catalog = {
  ...catalog,
  skills: byId([skill("guard", 3), skill("up", 3), skill("offensive", 3), skill("eye", 5)]),
  decorations: byId([
    jewel("guard-3", "weapon", 3, "guard", 3),
    jewel("guard-1", "weapon", 1, "guard"),
    pair("up-guard", "up"),
    pair("offensive-guard", "offensive"),
    jewel("eye-3", "weapon", 3, "eye", 3),
  ]),
  armors: byId([armor("helm", "head"), armor("mail", "chest")]),
  weapons: byId([{ ...blade, slots: [3, 3, 3], skills: [] }]),
};
const four = [
  { skill: "guard", level: 3 },
  { skill: "up", level: 3 },
  { skill: "offensive", level: 3 },
  { skill: "eye", level: 5 },
];
const levels = (set: Build) => {
  const { skills } = computeTotals(set, crowded);
  return four.map(({ skill }) => skills.find((total) => total.skill.id === skill)?.level ?? 0);
};
const offered = recommendWilds(four, crowded, 10, "blade").map(levels);
check("the list's order decides the first set", offered[0], [3, 3, 3, 0]);
check("the trade that reaches the most levels is next", offered[1], [2, 3, 3, 3]);
check("a few trades and no more", offered.length, 4);
check(
  "no set offered is beaten on every skill by another",
  offered.some((a, i) => offered.some((b, j) => i !== j && b.every((p, k) => p >= a[k]))),
  false,
);
check("the limit holds", recommendWilds(four, crowded, 2, "blade").length, 2);
check("skills only the weapon brings", [...weaponOnly(catalog)].sort(), ["attack", "crit"]);

const [first] = recommendWilds(
  [{ skill: "we", level: 3 }, { skill: "crit", level: 2 }],
  catalog,
  10,
  "blade",
);
const jewels = [...Object.values(first.pieces), first.weapon].flatMap((piece) =>
  (piece?.decoIds ?? []).filter(Boolean),
);
check("armor slots hold armor jewels, the weapon's weapon jewels", jewels, ["we-3", "crit-2"]);
const reached = computeTotals(first, catalog).skills;
check(
  "the best set reaches both sides",
  ["we", "crit"].map((id) => reached.find((total) => total.skill.id === id)?.level),
  [3, 2],
);

// The same list with the skills' real names, which is what the appraised talismans go by. One
// with Critical Eye 2 and Guard 1 makes up what the weapon lacks, so all four are met at last.
const named = (id: string, name: string, max: number) => ({ ...skill(id, max), name });
const real: Catalog = {
  ...crowded,
  skills: byId([
    named("guard", "Guard", 3),
    named("up", "Guard Up", 3),
    named("offensive", "Offensive Guard", 3),
    named("eye", "Critical Eye", 5),
  ]),
};
const rolled = recommendWilds(four, real, 10, "blade");
const reach = (set: Build) => {
  const { skills } = computeTotals(set, real);
  return four.map(({ skill }) => skills.find((total) => total.skill.id === skill)?.level ?? 0);
};
check("weapon and talisman together meet all four", reach(rolled[0]), [3, 3, 3, 5]);
check("by an appraised talisman", isAppraised(rolled[0].charmId), true);
check(
  "with just the skills it needs",
  charmOf(real, rolled[0].charmId)?.skills,
  [{ skill: "eye", level: 2 }, { skill: "guard", level: 1 }],
);
check("the best set without one is still offered", rolled.some((set) => !set.charmId && reach(set).join() === "3,3,3,0"), true);
check(
  "a locked talisman is kept, and no other is asked for",
  recommendWilds(four, real, 10, "blade", { charmId: rolled[0].charmId }).every(
    (set) => set.charmId === rolled[0].charmId,
  ),
  true,
);
check(
  "a list met without one asks for none",
  recommendWilds(four.slice(0, 3), real, 10, "blade").some((set) => isAppraised(set.charmId)),
  false,
);
check("an appraised talisman of a lost skill is no talisman", charmOf(real, "appraised:7:gone-2"), undefined);
check(
  "Guard Up 3 and Critical Eye 1 can not be rolled together",
  appraisedFor([{ skill: "up", level: 3 }, { skill: "eye", level: 5 }], real.skills).some(
    ({ skills }) => skills.length === 2 && skills[0].level === 3,
  ),
  false,
);

// every skill the roll tables name is one of the dataset's, spelt its way
// (the path is a variable because the image build type-checks this file without the dataset)
const path = "../../../../.dataset/wilds/skills.json";
const { default: dataset }: { default: { name: string }[] } = await import(path, {
  with: { type: "json" },
});
const known = new Set(dataset.map(({ name }) => name));
check(
  "the roll tables' skills are in the dataset",
  Object.values(GROUPS).flat().filter(([name]) => !known.has(name)),
  [],
);

// Against a brute force over small random catalogs, where talismans carry weapon skills as well
// as armor skills: every piece, talisman, armor jewel and weapon jewel in every slot. The skills
// are not named as the roll tables name them, so no appraised talisman comes into it.
for (let seed = 1; seed <= 60; seed++) {
  let state = seed * 7919;
  const roll = (n: number) => (state = (state * 48271) % 2147483647) % n;
  const [w, a] = [["w1", "w2"], ["a1", "a2"]];
  const some = (pool: string[], most: number) =>
    pool.flatMap((id) => (roll(2) ? [{ skill: id, level: 1 + roll(most) }] : []));
  const pool: Catalog = {
    ...catalog,
    skills: byId([...w, ...a].map((id) => skill(id, 2 + roll(3)))),
    setBonuses: new Map(),
    armors: byId(
      (["head", "chest"] as const).flatMap((type) =>
        [0, 1, 2].map((n) =>
          armor(`${type}${n}`, type, {
            defense: 50 + roll(20),
            slots: roll(2) ? [1 + roll(3)] : [],
            skills: some(a, 2),
          }),
        ),
      ),
    ),
    decorations: byId([
      ...a.map((id) => jewel(`${id}-jewel`, "armor", 1 + roll(3), id)),
      ...w.map((id) => jewel(`${id}-jewel`, "weapon", 1 + roll(2), id)),
      { ...jewel("pair", "weapon", 3, "w1"), skills: [{ skill: "w1", level: 2 }, { skill: "w2", level: 1 }] },
    ]),
    charms: byId(
      [0, 1, 2].map((n) => ({ id: `t${n}`, name: `t${n}`, rarity: 5, icon_url: "", skills: some([...w, ...a], 2) })),
    ),
    weapons: byId([{ ...blade, slots: [3, 1 + roll(3)], skills: some(w, 1) }]),
  };
  const list = [...w, ...a]
    .map((id) => ({ id, order: roll(1000) }))
    .sort((x, y) => x.order - y.order)
    .map(({ id }) => ({ skill: id, level: 1 + roll(pool.skills.get(id)!.max_level) }));
  const rank = (set: Build) => {
    const totals = computeTotals(set, pool);
    return [
      ...list.map(({ skill, level }) =>
        Math.min(level, totals.skills.find((total) => total.skill.id === skill)?.level ?? 0),
      ),
      totals.defense,
    ];
  };
  const seat = (slots: number[], kind: string): (string | null)[][] =>
    slots.reduce<(string | null)[][]>(
      (sets, level) =>
        sets.flatMap((set) => [
          [...set, null],
          ...[...pool.decorations.values()]
            .filter((jewel) => jewel.kind === kind && jewel.slot <= level)
            .map((jewel) => [...set, jewel.id]),
        ]),
      [[]],
    );
  const pieces = (type: string) =>
    [...pool.armors.values()]
      .filter((piece) => piece.type === type)
      .flatMap((piece) => seat(piece.slots, "armor").map((decoIds) => ({ armorId: piece.id, decoIds })));
  let top: number[] = [];
  const beats = (x: number[], y: number[]) => {
    const at = x.findIndex((p, i) => p !== y[i]);
    return at >= 0 && x[at] > (y[at] ?? -1);
  };
  for (const head of pieces("head"))
    for (const chest of pieces("chest"))
      for (const charmId of pool.charms.keys())
        for (const decoIds of seat([3, pool.weapons.get("blade")!.slots[1]], "weapon")) {
          const score = rank({
            pieces: { head, chest, arms: null, waist: null, legs: null },
            charmId,
            weapon: { weaponId: "blade", decoIds },
          });
          if (beats(score, top)) top = score;
        }
  check(`seed ${seed}: the best of every set there is`, rank(recommendWilds(list, pool, 10, "blade")[0]), top);
}

console.log("wilds ok");

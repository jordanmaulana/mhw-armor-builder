// Self-check for what Wilds does differently: a weapon's skills count, a set bonus and a group
// skill are skills whose level is the tiers reached, and a jewel goes on a weapon or on armor,
// never both. Run by `pnpm test` with node, like the others.
import { computeTotals, describeWeapon } from "./totals.ts";
import type { Armor, Build, Catalog, Decoration, SetBonus, Skill, Weapon } from "./types.ts";
import { fillWeapon, recommendWilds } from "./wilds-search.ts";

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

console.log("wilds ok");

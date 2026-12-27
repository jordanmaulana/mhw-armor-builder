// Wilds' appraised talismans: the random ones, which unlike the forged ones can carry weapon
// skills. No list of them exists, only the rules they are rolled by, so one is written as its id,
// "appraised:<rarity>:<skill>-<level>,...", and names just the skills that are wanted of it.
//
// The rules are the game's, as Dtlnor's datamined "[MHWilds] Amulet Tables" has them (last
// updated 2025-08-20; docs.google.com/spreadsheets/d/1fpkamu1VzEpX8dZqecygW1GflKyvdY2975Y0d9SUt04),
// the groups' contents as monsterhunterhq.com's appraised talisman guide lists them. A talisman
// also rolls slots, which are not modelled.
import type { Catalog, Charm, GrantedSkill, Skill } from "./types.ts";

const all = (level: number, names: string) =>
  names.split(", ").map((name): [string, number] => [name, level]);

const WEAPON =
  "Artillery, Attack Boost, Ballistics, Blast Attack, Bludgeoner, Charge Master, Critical Draw, Critical Element, Critical Eye, Critical Status, Dragon Attack, Fire Attack, Focus, Guard, Guard Up, Handicraft, Ice Attack, Mind's Eye, Offensive Guard, Opening Shot, Paralysis Attack, Poison Attack, Power Prolonger, Protective Polish, Punishing Draw, Rapid Morph, Razor Sharp, Sleep Attack, Slugger, Stamina Thief, Tetrad Shot, Thunder Attack, Water Attack";
const WEAPON_TO_2 = "Horn Maestro, Load Shells, Special Ammo Boost, Speed Sharpening";
// the small armor skills, those in every group of them and those that go a level higher
const SMALL =
  "Antivirus, Bind Resistance, Blast Resistance, Bleeding Resistance, Bombardier, Divine Blessing, Dragon Resistance, Fire Resistance, Flinch Free, Free Meal, Geologist, Hunger Resistance, Ice Resistance, Intimidator, Iron Skin, Item Prolonger, Marathon Runner, Paralysis Resistance, Poison Resistance, Quick Sheathe, Recovery Speed, Recovery Up, Sleep Resistance, Speed Eating, Stun Resistance, Survival Expert, Thunder Resistance, Tremor Resistance, Water Resistance, Windproof";
const SMALL_TO_2 = "Adaptability, Aquatic-Oilsilt Mobility, Stench Resistance";
const SMALL_HIGH = "Botanist, Constitution, Defense Boost, Wide-Range";
const MIDDLE =
  "Ambush, Blight Resistance, Coalescence, Counterstrike, Earplugs, Evade Extender, Maximum Might, Mushroomancer, Partbreaker, Peak Performance, Resentment, Stamina Surge";
const MIDDLE_HIGH = "Evade Window, Heroics, Tool Specialist";

export const GROUPS: Record<number, [string, number][]> = {
  1: all(1, `${WEAPON}, ${WEAPON_TO_2}`),
  2: [
    ...all(2, `${WEAPON}, ${WEAPON_TO_2}`),
    ...all(
      1,
      "Airborne, Blast Functionality, Charge Up, Exhaust Functionality, Poison Duration Up, Poison Functionality",
    ),
  ],
  3: [
    ...all(3, WEAPON),
    ...all(
      1,
      "Master's Touch, Normal Shots, Para Functionality, Piercing Shots, Rapid Fire Up, Sleep Functionality, Spread-Power Shots",
    ),
  ],
  4: [
    ...all(
      2,
      "Attack Boost, Ballistics, Blast Attack, Critical Element, Critical Eye, Dragon Attack, Fire Attack, Guard, Guard Up, Handicraft, Ice Attack, Opening Shot, Paralysis Attack, Poison Attack, Protective Polish, Razor Sharp, Sleep Attack, Tetrad Shot, Thunder Attack, Water Attack",
    ),
    ...all(1, "Critical Boost"),
  ],
  5: [...all(1, `${SMALL}, ${SMALL_TO_2}`), ...all(2, SMALL_HIGH)],
  6: [...all(2, `${SMALL}, ${SMALL_TO_2}`), ...all(3, SMALL_HIGH)],
  7: [...all(3, SMALL), ...all(4, SMALL_HIGH)],
  8: [...all(1, MIDDLE), ...all(2, MIDDLE_HIGH)],
  9: [...all(2, MIDDLE), ...all(3, MIDDLE_HIGH)],
  10: all(
    1,
    "Adrenaline Rush, Agitator, Burst, Convert Element, Elemental Absorption, Flayer, Foray, Latent Power, Weakness Exploit",
  ),
};

// [rarity, the group of each of its skills], commonest rarity first. Rarity 8 rolls the same
// groups as 7 and differs in its slots alone, so it brings nothing here.
const ROLLS: [number, number[]][] = [
  [5, [1, 6, 6]],
  [5, [1, 7]],
  [5, [1, 8, 6]],
  [5, [1, 8, 8]],
  [5, [1, 9]],
  [5, [1, 10]],
  [6, [1, 1, 7]],
  [6, [1, 1, 10]],
  [6, [2, 6, 6]],
  [6, [2, 8, 6]],
  [6, [2, 8, 8]],
  [6, [2, 9]],
  [6, [2, 10]],
  [7, [2, 1, 7]],
  [7, [2, 1, 8]],
  [7, [2, 1, 10]],
  [7, [3, 6, 5]],
  [7, [3, 7]],
  [7, [3, 8, 5]],
  [7, [3, 10]],
  [7, [4, 1, 1]],
];

const PREFIX = "appraised:";
export const isAppraised = (id: string | null | undefined) => !!id?.startsWith(PREFIX);

const make = (rarity: number, skills: GrantedSkill[]): Charm => ({
  id: `${PREFIX}${rarity}:${skills.map(({ skill, level }) => `${skill}-${level}`).join(",")}`,
  name: `Appraised Talisman (rarity ${rarity})`,
  rarity,
  icon_url: "",
  skills,
});

// The charm of an id, the catalog's or an appraised one read back from the id itself.
export function charmOf(catalog: Catalog, id: string | null | undefined): Charm | undefined {
  if (!id || !isAppraised(id)) return catalog.charms.get(id ?? "");
  const [, rarity, list = ""] = id.split(":");
  const skills = list.split(",").map((part) => {
    const at = part.lastIndexOf("-");
    return { skill: part.slice(0, at), level: Number(part.slice(at + 1)) };
  });
  // a skill the catalog lost makes it a talisman of nothing: as a charm that is gone
  return skills.every(({ skill, level }) => catalog.skills.has(skill) && level > 0)
    ? make(Number(rarity), skills)
    : undefined;
}

// Every appraised talisman worth asking for: each roll the rules allow, less the skills nobody
// wants and the talismans another of no higher rarity matches on every skill.
export function appraisedFor(wanted: GrantedSkill[], skills: Map<string, Skill>): Charm[] {
  const byName = new Map(wanted.map(({ skill }) => [skills.get(skill)?.name, skill]));
  const useful = Object.fromEntries(
    Object.entries(GROUPS).map(([group, rows]) => [
      group,
      rows.flatMap(([name, level]) => {
        const skill = byName.get(name);
        return skill ? [{ skill, level }] : [];
      }),
    ]),
  );
  const found = new Map<string, Charm>();
  for (const [rarity, groups] of ROLLS) {
    const roll = (at: number, have: GrantedSkill[]) => {
      if (at === groups.length) {
        if (have.length === 0) return;
        const sorted = have.toSorted((a, b) => b.level - a.level || (a.skill < b.skill ? -1 : 1));
        const key = sorted.map(({ skill, level }) => `${skill}-${level}`).join();
        if (!found.has(key)) found.set(key, make(rarity, sorted));
        return;
      }
      roll(at + 1, have); // a skill nobody wants
      for (const granted of useful[groups[at]]) {
        if (!have.some(({ skill }) => skill === granted.skill)) roll(at + 1, [...have, granted]);
      }
    };
    roll(0, []);
  }
  const level = (charm: Charm, skill: string) =>
    charm.skills.find((granted) => granted.skill === skill)?.level ?? 0;
  const charms = [...found.values()];
  return charms.filter(
    (x) =>
      !charms.some(
        (y) =>
          y !== x &&
          y.rarity! <= x.rarity! &&
          x.skills.every((granted) => level(y, granted.skill) >= granted.level),
      ),
  );
}

// The commonest talisman that has all of `granted`, undefined when no roll has.
export function lightest(granted: GrantedSkill[], skills: Map<string, Skill>): Charm | undefined {
  let found: Charm | undefined;
  for (const charm of appraisedFor(granted, skills)) {
    const has = granted.every(({ skill, level }) =>
      charm.skills.some((other) => other.skill === skill && other.level >= level),
    );
    if (has && (!found || charm.rarity! < found.rarity!)) found = charm;
  }
  return found;
}

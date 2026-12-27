import { api } from "@/lib/api";
import type {
  Armor,
  Catalog,
  Charm,
  Decoration,
  Game,
  Monster,
  SetBonus,
  Skill,
  Weapon,
} from "@/features/builder/types";

// skipAuth: the catalog is public, and a logged-out visitor may still carry a dead token
const list = <T>(path: string) => api<T[]>(path, { skipAuth: true });
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

async function fetchWorld(): Promise<Catalog> {
  const [skills, setBonuses, armors, decorations, charms, monsters, weapons] = await Promise.all([
    list<Skill>("/skills/"),
    list<SetBonus>("/set-bonuses/"),
    list<Armor>("/armors/"),
    list<Decoration>("/decorations/"),
    list<Charm>("/charms/"),
    list<Monster>("/monsters/"),
    list<Weapon>("/weapons/"),
  ]);
  return {
    game: "mhw",
    skills: byId(skills),
    setBonuses: byId(setBonuses),
    armors: byId(armors),
    decorations: byId(decorations),
    charms: byId(charms),
    monsters: byId(monsters),
    weapons: byId(weapons),
  };
}

// The Wilds endpoints send what Wilds has. What only World has (icons, hunts, secrets, a
// weapon's one named skill) is filled in empty here, so the builder reads both alike. A
// talisman is World's charm, and Wilds has no monsters to mark as unslain.
type Missing<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

async function fetchWilds(): Promise<Catalog> {
  const [skills, setBonuses, armors, decorations, talismans, weapons] = await Promise.all([
    list<Missing<Skill, "icon_url" | "secret_name" | "secret_max_level">>("/wilds/skills/"),
    list<Missing<SetBonus, "icon_url">>("/wilds/set-bonuses/"),
    list<Missing<Armor, "icon_url_male" | "icon_url_female" | "hunts">>("/wilds/armors/"),
    list<Decoration>("/wilds/decorations/"),
    list<Missing<Charm, "icon_url">>("/wilds/talismans/"),
    list<Missing<Weapon, "skill">>("/wilds/weapons/"),
  ]);
  return {
    game: "wilds",
    skills: byId(
      skills.map((skill) => ({ icon_url: "", secret_name: "", secret_max_level: null, ...skill })),
    ),
    setBonuses: byId(setBonuses.map((bonus) => ({ icon_url: "", ...bonus }))),
    armors: byId(
      armors.map((armor) => ({ icon_url_male: "", icon_url_female: "", hunts: [], ...armor })),
    ),
    decorations: byId(decorations),
    charms: byId(talismans.map((talisman) => ({ icon_url: "", ...talisman }))),
    monsters: new Map(),
    weapons: byId(weapons.map((weapon) => ({ skill: "", ...weapon }))),
  };
}

export const fetchCatalog = (game: Game) => (game === "wilds" ? fetchWilds() : fetchWorld());

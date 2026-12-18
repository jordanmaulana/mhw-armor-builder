import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from wilds.models import (
    Armor,
    ArmorSkill,
    Decoration,
    DecorationSkill,
    SetBonus,
    Skill,
    Talisman,
    TalismanSkill,
    Weapon,
    WeaponSkill,
)

ARMOR_FIELDS = [
    "type",
    "rank",
    "series",
    "rarity",
    "defense",
    "slots",
    "fire_res",
    "water_res",
    "thunder_res",
    "ice_res",
    "dragon_res",
]
WEAPON_FIELDS = [
    "type",
    "rarity",
    "attack",
    "affinity",
    "defense",
    "slots",
    "elements",
    "element_hidden",
]


class Command(BaseCommand):
    help = (
        "Load the Monster Hunter Wilds catalog from .dataset/wilds/. Safe to re-run: upserts on "
        "name. A skill, set bonus or group skill a row names that is not in is an error."
    )

    def add_arguments(self, parser):
        parser.add_argument("path", nargs="?", default=settings.BASE_DIR / ".dataset" / "wilds")

    def read(self, name):
        return json.loads((Path(self.path) / f"{name}.json").read_text(encoding="utf-8"))

    @transaction.atomic
    def handle(self, *args, **options):
        self.path = options["path"]
        counts = {}

        for row in self.read("skills"):
            levels = row["levels"]
            Skill.objects.update_or_create(
                name=row["name"],
                defaults={
                    "kind": row["kind"],
                    "description": row["description"],
                    "max_level": max([line["level"] for line in levels] or [1]),
                    "levels": levels,
                },
            )
        counts["skills"] = len(self.read("skills"))

        # a bonus is a skill too, whose levels are its tiers: what the Summary and the info icon
        # read, the same as for any skill
        bonuses = {}
        for row in self.read("set_bonuses"):
            tiers = row["tiers"]
            skill, _ = Skill.objects.update_or_create(
                name=row["name"],
                defaults={
                    "kind": row["kind"],
                    "description": row["description"],
                    "max_level": len(tiers),
                    "levels": [
                        {"level": i + 1, "effect": f"{tier['name']}: {tier['effect']}"}
                        for i, tier in enumerate(tiers)
                    ],
                },
            )
            bonuses[row["name"]], _ = SetBonus.objects.update_or_create(
                name=row["name"],
                defaults={
                    "kind": row["kind"],
                    "skill": skill,
                    "tiers": [{"pieces": t["pieces"], "skill": t["name"]} for t in tiers],
                    "effects": [t["effect"] for t in tiers],
                },
            )
        counts["set bonuses"] = len(bonuses)
        skills = Skill.objects.in_bulk(field_name="name")

        def links(row, through, owner, **fk):
            out = []
            for granted in row["skills"]:
                if granted["name"] not in skills:
                    raise CommandError(f"{row['name']}: no skill {granted['name']!r}")
                out.append(through(skill=skills[granted["name"]], level=granted["level"], **fk))
            return out

        def bonus(row, key, kind):
            name = row[key]
            if not name:
                return None
            if name not in bonuses or bonuses[name].kind != kind:
                raise CommandError(f"{row['name']}: no {kind} bonus {name!r}")
            return bonuses[name]

        rows = []
        for row in self.read("armors"):
            armor, _ = Armor.objects.update_or_create(
                name=row["name"],
                defaults={
                    **{field: row[field] for field in ARMOR_FIELDS},
                    "set_bonus": bonus(row, "set_bonus", "set"),
                    "group_skill": bonus(row, "group_skill", "group"),
                },
            )
            armor.armor_skills.all().delete()
            rows += links(row, ArmorSkill, armor, armor=armor)
        ArmorSkill.objects.bulk_create(rows)
        counts["armor"] = len(self.read("armors"))

        rows = []
        for row in self.read("decorations"):
            decoration, _ = Decoration.objects.update_or_create(
                name=row["name"],
                defaults={"kind": row["kind"], "slot": row["slot"], "rarity": row["rarity"]},
            )
            decoration.decoration_skills.all().delete()
            rows += links(row, DecorationSkill, decoration, decoration=decoration)
        DecorationSkill.objects.bulk_create(rows)
        counts["decorations"] = len(self.read("decorations"))

        rows = []
        for row in self.read("talismans"):
            talisman, _ = Talisman.objects.update_or_create(
                name=row["name"], defaults={"rarity": row["rarity"]}
            )
            talisman.talisman_skills.all().delete()
            rows += links(row, TalismanSkill, talisman, talisman=talisman)
        TalismanSkill.objects.bulk_create(rows)
        counts["talismans"] = len(self.read("talismans"))

        rows = []
        for row in self.read("weapons"):
            weapon, _ = Weapon.objects.update_or_create(
                name=row["name"], defaults={field: row[field] for field in WEAPON_FIELDS}
            )
            weapon.weapon_skills.all().delete()
            rows += links(row, WeaponSkill, weapon, weapon=weapon)
        WeaponSkill.objects.bulk_create(rows)
        counts["weapons"] = len(self.read("weapons"))

        self.stdout.write(
            self.style.SUCCESS("wilds: " + ", ".join(f"{n} {k}" for k, n in counts.items()))
        )

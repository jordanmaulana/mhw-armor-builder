from io import StringIO

from django.core.management import call_command
from django.test import TestCase

from wilds.models import Armor, Decoration, SetBonus, Skill, Talisman, Weapon

# what each catalog list costs, however many rows: one query, and one more for the skills
QUERIES = {
    "skills": 1,
    "set-bonuses": 1,
    "armors": 2,
    "decorations": 2,
    "talismans": 2,
    "weapons": 2,
}


class LoadWildsTests(TestCase):
    # the real dataset, loaded once: it is what the site serves, and it is small enough
    @classmethod
    def setUpTestData(cls):
        call_command("load_wilds", stdout=StringIO())

    def test_loads_the_whole_dataset(self):
        self.assertEqual(Armor.objects.count(), 713)
        self.assertEqual(Decoration.objects.count(), 347)
        self.assertEqual(Talisman.objects.count(), 182)
        self.assertEqual(Weapon.objects.count(), 1146)
        self.assertEqual(SetBonus.objects.filter(kind="set").count(), 25)
        self.assertEqual(SetBonus.objects.filter(kind="group").count(), 17)

    def test_a_set_bonus_is_a_skill_whose_levels_are_its_tiers(self):
        bonus = SetBonus.objects.get(name="Gore Magala's Tyranny")
        self.assertEqual(bonus.skill.max_level, 2)
        self.assertEqual([t["pieces"] for t in bonus.tiers], [2, 4])
        self.assertTrue(bonus.skill.levels[1]["effect"].startswith("Black Eclipse II: "))

    def test_a_piece_carries_its_set_bonus_and_its_group_skill(self):
        armor = Armor.objects.get(name="Arkveld Helm Gamma")
        self.assertEqual(armor.set_bonus.name, "Arkveld's Hunger")
        self.assertEqual(armor.group_skill.name, "Lord's Soul")

    def test_jewels_are_for_a_weapon_or_for_armor(self):
        self.assertEqual(Decoration.objects.get(name="Attack Jewel II 2").kind, "weapon")
        self.assertEqual(Decoration.objects.get(name="Tenderizer Jewel 3").kind, "armor")

    def test_no_granted_level_is_past_the_skill_cap(self):
        for model, rows in [
            (Armor, "armor_skills"),
            (Decoration, "decoration_skills"),
            (Talisman, "talisman_skills"),
            (Weapon, "weapon_skills"),
        ]:
            for row in model.objects.prefetch_related(f"{rows}__skill"):
                for granted in getattr(row, rows).all():
                    self.assertLessEqual(granted.level, granted.skill.max_level, row.name)

    def test_loading_again_changes_nothing(self):
        before = (Skill.objects.count(), Armor.objects.first().armor_skills.count())
        call_command("load_wilds", stdout=StringIO())
        self.assertEqual(
            (Skill.objects.count(), Armor.objects.first().armor_skills.count()), before
        )

    def test_the_catalog_is_public_and_costs_the_same_however_long(self):
        for resource, queries in QUERIES.items():
            with self.subTest(resource=resource), self.assertNumQueries(queries):
                response = self.client.get(
                    f"/api/v1/wilds/{resource}/", HTTP_AUTHORIZATION="Token expired-or-bogus"
                )
            self.assertEqual(response.status_code, 200)
            self.assertGreater(len(response.json()), 0)

# Monster Hunter Wilds: a second catalog beside World's, in tables of its own. Its ids, skills
# and jewels are not World's, so nothing here links to the other apps.
from django.contrib.auth.models import User
from django.db import models

from core.models import BaseModel


class WildsModel(BaseModel):
    # World's models already take the reverse names on User (user.skill_set), so these take none
    actor = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta(BaseModel.Meta):
        abstract = True


class Skill(WildsModel):
    class Kind(models.TextChoices):
        WEAPON = "weapon"  # weapon jewels and weapons carry it
        ARMOR = "armor"
        SET = "set"  # a set bonus, its level the tiers reached
        GROUP = "group"  # a group skill, one level at 3 pieces

    name = models.CharField(max_length=100, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    description = models.TextField(blank=True)
    max_level = models.PositiveSmallIntegerField()
    levels = models.JSONField(default=list, blank=True)  # [{level, effect}], as World's Skill

    class Meta(WildsModel.Meta):
        ordering = ["name"]

    def __str__(self):
        return self.name


class SetBonus(WildsModel):
    # A set bonus (2 and 4 pieces of one monster's armor) or a group skill (3 pieces that share
    # it, whatever their set). Both are a skill of their own, whose level is the tiers reached:
    # Gore Magala's Tyranny 2 is Black Eclipse II.
    class Kind(models.TextChoices):
        SET = "set"
        GROUP = "group"

    name = models.CharField(max_length=100, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    skill = models.OneToOneField(Skill, on_delete=models.CASCADE, related_name="bonus")
    # [{pieces, skill}], lowest first, `skill` the tier's name; effects[i] describes tiers[i]
    tiers = models.JSONField(default=list, blank=True)
    effects = models.JSONField(default=list, blank=True)

    class Meta(WildsModel.Meta):
        ordering = ["name"]
        verbose_name_plural = "set bonuses"

    def __str__(self):
        return self.name


class Armor(WildsModel):
    class Type(models.TextChoices):
        HEAD = "head"
        CHEST = "chest"
        ARMS = "arms"
        WAIST = "waist"
        LEGS = "legs"

    class Rank(models.TextChoices):
        LOW = "low"
        HIGH = "high"

    name = models.CharField(max_length=100, unique=True)
    type = models.CharField(max_length=10, choices=Type.choices)
    rank = models.CharField(max_length=10, choices=Rank.choices)
    series = models.CharField(max_length=100, blank=True)  # "Arkveld Gamma Set"
    rarity = models.PositiveSmallIntegerField(null=True, blank=True)
    defense = models.PositiveSmallIntegerField()
    slots = models.JSONField(default=list, blank=True)  # slot levels, e.g. [3, 1]
    fire_res = models.SmallIntegerField()
    water_res = models.SmallIntegerField()
    thunder_res = models.SmallIntegerField()
    ice_res = models.SmallIntegerField()
    dragon_res = models.SmallIntegerField()
    skills = models.ManyToManyField(Skill, through="ArmorSkill", related_name="armors")
    set_bonus = models.ForeignKey(
        SetBonus, null=True, blank=True, on_delete=models.SET_NULL, related_name="set_pieces"
    )
    group_skill = models.ForeignKey(
        SetBonus, null=True, blank=True, on_delete=models.SET_NULL, related_name="group_pieces"
    )

    class Meta(WildsModel.Meta):
        ordering = ["name"]

    def __str__(self):
        return self.name


class ArmorSkill(WildsModel):
    armor = models.ForeignKey(Armor, on_delete=models.CASCADE, related_name="armor_skills")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="armor_skills")
    level = models.PositiveSmallIntegerField()

    class Meta(WildsModel.Meta):
        constraints = [
            models.UniqueConstraint(fields=["armor", "skill"], name="unique_wilds_armor_skill")
        ]


class Decoration(WildsModel):
    # a weapon jewel goes in a weapon's slots only, an armor jewel in armor's only
    class Kind(models.TextChoices):
        WEAPON = "weapon"
        ARMOR = "armor"

    name = models.CharField(max_length=100, unique=True)
    kind = models.CharField(max_length=10, choices=Kind.choices)
    slot = models.PositiveSmallIntegerField()  # slot level it needs, 1-3
    rarity = models.PositiveSmallIntegerField(null=True, blank=True)
    skills = models.ManyToManyField(Skill, through="DecorationSkill", related_name="decorations")

    class Meta(WildsModel.Meta):
        ordering = ["name"]

    def __str__(self):
        return self.name


class DecorationSkill(WildsModel):
    decoration = models.ForeignKey(
        Decoration, on_delete=models.CASCADE, related_name="decoration_skills"
    )
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="decoration_skills")
    level = models.PositiveSmallIntegerField()

    class Meta(WildsModel.Meta):
        constraints = [
            models.UniqueConstraint(
                fields=["decoration", "skill"], name="unique_wilds_decoration_skill"
            )
        ]


class Talisman(WildsModel):
    # World's charm: one skill, no slots. Only the forged ones: the frontend makes up the appraised
    name = models.CharField(max_length=100, unique=True)
    rarity = models.PositiveSmallIntegerField(null=True, blank=True)
    skills = models.ManyToManyField(Skill, through="TalismanSkill", related_name="talismans")

    class Meta(WildsModel.Meta):
        ordering = ["name"]

    def __str__(self):
        return self.name


class TalismanSkill(WildsModel):
    talisman = models.ForeignKey(Talisman, on_delete=models.CASCADE, related_name="talisman_skills")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="talisman_skills")
    level = models.PositiveSmallIntegerField()

    class Meta(WildsModel.Meta):
        constraints = [
            models.UniqueConstraint(
                fields=["talisman", "skill"], name="unique_wilds_talisman_skill"
            )
        ]


class Weapon(WildsModel):
    # the same 14 types and keys as World's
    name = models.CharField(max_length=100, unique=True)
    type = models.CharField(max_length=20)
    rarity = models.PositiveSmallIntegerField(null=True, blank=True)
    attack = models.PositiveSmallIntegerField()  # the number the game shows
    affinity = models.SmallIntegerField()
    defense = models.PositiveSmallIntegerField(default=0)
    slots = models.JSONField(default=list, blank=True)
    elements = models.JSONField(default=list, blank=True)  # [{type, damage}]
    element_hidden = models.BooleanField(default=False)
    # unlike World's, a Wilds weapon's skills count like armor's
    skills = models.ManyToManyField(Skill, through="WeaponSkill", related_name="weapons")

    class Meta(WildsModel.Meta):
        ordering = ["name"]

    def __str__(self):
        return self.name


class WeaponSkill(WildsModel):
    weapon = models.ForeignKey(Weapon, on_delete=models.CASCADE, related_name="weapon_skills")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="weapon_skills")
    level = models.PositiveSmallIntegerField()

    class Meta(WildsModel.Meta):
        constraints = [
            models.UniqueConstraint(fields=["weapon", "skill"], name="unique_wilds_weapon_skill")
        ]

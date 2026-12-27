from django.contrib import admin

from wilds import models


@admin.register(models.Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "max_level")
    list_filter = ("kind",)
    search_fields = ("name",)


@admin.register(models.SetBonus)
class SetBonusAdmin(admin.ModelAdmin):
    list_display = ("name", "kind")
    list_filter = ("kind",)
    search_fields = ("name",)


def inline(through):
    return type(
        f"{through.__name__}Inline",
        (admin.TabularInline,),
        {"model": through, "extra": 0, "autocomplete_fields": ("skill",)},
    )


@admin.register(models.Armor)
class ArmorAdmin(admin.ModelAdmin):
    list_display = ("name", "type", "rank", "rarity", "defense")
    list_filter = ("type", "rank", "rarity")
    search_fields = ("name",)
    inlines = (inline(models.ArmorSkill),)


@admin.register(models.Decoration)
class DecorationAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "slot", "rarity")
    list_filter = ("kind", "slot")
    search_fields = ("name",)
    inlines = (inline(models.DecorationSkill),)


@admin.register(models.Talisman)
class TalismanAdmin(admin.ModelAdmin):
    list_display = ("name", "rarity")
    search_fields = ("name",)
    inlines = (inline(models.TalismanSkill),)


@admin.register(models.Weapon)
class WeaponAdmin(admin.ModelAdmin):
    list_display = ("name", "type", "rarity", "attack")
    list_filter = ("type", "rarity")
    search_fields = ("name",)
    inlines = (inline(models.WeaponSkill),)

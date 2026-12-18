from django.urls import path

from api.v1 import auth_api, payments_api
from api.v1.armors_api import ArmorAPI
from api.v1.charms_api import CharmAPI
from api.v1.decorations_api import DecorationAPI
from api.v1.monsters_api import MonsterAPI
from api.v1.set_bonuses_api import SetBonusAPI
from api.v1.skills_api import SkillAPI
from api.v1.weapons_api import WeaponAPI
from api.v1.wilds_armors_api import WildsArmorAPI
from api.v1.wilds_decorations_api import WildsDecorationAPI
from api.v1.wilds_set_bonuses_api import WildsSetBonusAPI
from api.v1.wilds_skills_api import WildsSkillAPI
from api.v1.wilds_talismans_api import WildsTalismanAPI
from api.v1.wilds_weapons_api import WildsWeaponAPI

urlpatterns = [
    path("auth/google/", auth_api.google, name="api-v1-auth-google"),
    path("auth/register/", auth_api.register, name="api-v1-auth-register"),
    path("auth/login/", auth_api.login, name="api-v1-auth-login"),
    path("auth/logout/", auth_api.logout, name="api-v1-logout"),
    path("auth/me/", auth_api.me, name="api-v1-me"),
    path("payments/mayar/webhook/", payments_api.webhook, name="api-v1-mayar-webhook"),
    path("skills/", SkillAPI.as_view(), name="api-v1-skills"),
    path("set-bonuses/", SetBonusAPI.as_view(), name="api-v1-set-bonuses"),
    path("armors/", ArmorAPI.as_view(), name="api-v1-armors"),
    path("decorations/", DecorationAPI.as_view(), name="api-v1-decorations"),
    path("charms/", CharmAPI.as_view(), name="api-v1-charms"),
    path("monsters/", MonsterAPI.as_view(), name="api-v1-monsters"),
    path("weapons/", WeaponAPI.as_view(), name="api-v1-weapons"),
    # Monster Hunter Wilds
    path("wilds/skills/", WildsSkillAPI.as_view(), name="api-v1-wilds-skills"),
    path("wilds/set-bonuses/", WildsSetBonusAPI.as_view(), name="api-v1-wilds-set-bonuses"),
    path("wilds/armors/", WildsArmorAPI.as_view(), name="api-v1-wilds-armors"),
    path("wilds/decorations/", WildsDecorationAPI.as_view(), name="api-v1-wilds-decorations"),
    path("wilds/talismans/", WildsTalismanAPI.as_view(), name="api-v1-wilds-talismans"),
    path("wilds/weapons/", WildsWeaponAPI.as_view(), name="api-v1-wilds-weapons"),
]

"""What the shared log gets from Who."""

from __future__ import annotations

from homeassistant.core import HomeAssistant

from custom_components.cloudless_who.log import TEXTS, Names, describer

from .conftest import pid_of
from .test_devices import CLIENT, _cmd


async def test_log_for_the_shared_page(
    hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user, hass_read_only_access_token
) -> None:
    who = await setup_who()
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    admin = await hass_ws_client(hass)
    await _cmd(admin, "hello", client_id=CLIENT, name="Küche")
    who.log.add("pin_wrong", person=regina, device=CLIENT)
    who.log.add("switch", device=CLIENT, user=hass_admin_user.id, person_from=matt, person_to=regina)
    who.log.add("room", area="weg", person_from=regina)
    who.log.add("persons", removed=["p_gone"])
    result = (await _cmd(admin, "log", language="de"))["result"]
    texts = [e["text"] for e in result["entries"]]
    assert texts[0] == "Personen geändert, entfernt: gelöschte Person"
    assert texts[1] == "weg: Regina → Niemand"
    assert texts[2].endswith(": Matt → Regina")
    assert result["entries"][1]["note"] == "Automation"
    assert result["entries"][2]["note"] == f"Benutzer {hass_admin_user.name}"
    assert result["entries"][3]["tone"] == "bad"
    assert result["filters"]["persons"][matt] == "Matt"
    assert result["filters"]["kinds"]["switch"] == "Wechsel"

    async def kinds(**filters) -> list[str]:
        await admin.send_json_auto_id({"type": "cloudless_who/log", **filters})
        return [e["kind"] for e in (await admin.receive_json())["result"]["entries"]]

    assert await kinds(person=matt) == ["switch"]
    assert await kinds(area="weg") == ["room"]
    assert await kinds(kind="pin_wrong") == ["pin_wrong"]
    assert await kinds(text="wrong pin for REGINA") == ["pin_wrong"]
    assert (await _cmd(admin, "log", limit=1))["result"]["more"] is True

    other = await hass_ws_client(hass, hass_read_only_access_token)
    assert (await _cmd(other, "log"))["error"]["code"] == "cloudless_who_unauthorized"


def test_every_kind_has_words() -> None:
    names = Names({}, {}, {}, {})
    assert TEXTS["de"].keys() == TEXTS["en"].keys()
    for language in ("de", "en-GB"):
        describe = describer(language, names)
        for kind in TEXTS["en"]["kinds"]:
            shown = describe({"n": 1, "ts": "2026-12-31T12:00:00+00:00", "kind": kind})
            assert "{" not in shown["text"]
            assert shown["icon"]
            assert kind in TEXTS[language[:2]] or kind == "device"

"""PIN hash and the lock after wrong PINs."""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path
import re
from types import SimpleNamespace
from unittest.mock import patch
from xml.etree import ElementTree

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
import pytest

import custom_components.cloudless_who
from custom_components.cloudless_who.people import PinGuard, async_hash_pin, async_verify_pin

from .conftest import pid_of
from .test_devices import _cmd


async def test_pin_hash(hass: HomeAssistant) -> None:
    stored = await async_hash_pin(hass, "1234")
    assert "1234" not in str(stored)
    assert await async_verify_pin(hass, "1234", stored)
    assert not await async_verify_pin(hass, "4321", stored)
    assert not await async_verify_pin(hass, "1234", None)
    # Each PIN gets its own salt.
    assert (await async_hash_pin(hass, "1234"))["hash"] != stored["hash"]


def test_lock_grows() -> None:
    guard = PinGuard()
    now = dt_util.utcnow()
    for _ in range(4):
        assert guard.failed("p", now) is None
    assert guard.locked_until("p", now) is None
    assert guard.failed("p", now) == now + timedelta(seconds=30)
    assert guard.failed("p", now) == now + timedelta(seconds=60)
    assert guard.failed("p", now) == now + timedelta(seconds=120)
    for _ in range(20):
        until = guard.failed("p", now)
    assert until == now + timedelta(hours=1)
    assert guard.locked_until("p", now) == until
    assert guard.locked_until("p", until) is None
    # Other persons are not affected; a right PIN resets the count.
    assert guard.locked_until("q", now) is None
    guard.succeeded("p")
    assert guard.failed("p", now) is None


async def test_own_picture(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    """A picture chosen in Who comes before the one of the HA person."""
    who = await setup_who()
    matt = pid_of(who, "Matt")
    client = await hass_ws_client(hass)
    avatar = "/cloudless_who_static/avatars/bears-1.svg"
    uploaded = f"/api/image/serve/{'0a' * 16}/512x512"
    for picture in (avatar, uploaded):
        assert (await _cmd(client, "set_picture", picture=picture))["success"]
        assert who.person_info(matt)["picture"] == picture
    assert (await _cmd(client, "set_picture", picture=None))["success"]
    assert who.person_info(matt)["picture"] == "/m.jpg"
    for picture in ("https://example.com/x.png", "/cloudless_who_static/avatars/../x.svg", "/local/x.png", *UNKNOWN):
        assert not (await _cmd(client, "set_picture", picture=picture))["success"]


UNKNOWN = (
    "/cloudless_who_static/avatars/nobody-1.svg",
    "/cloudless_who_static/avatars/bears-1.svg\n",
    "/api/cloudless_who/avatar/glass-1/%%%.svg",
    "/api/cloudless_who/avatar/glass-99/AB.svg",
    "/api/cloudless_who/avatar/glass-1/comic/AB.svg",
)


class FakeImages:
    """The uploads of Home Assistant."""

    def __init__(self) -> None:
        self.data = {}

    def add(self, number: int, name: str, days: int = 0) -> str:
        image_id = f"{number:032x}"
        uploaded = (dt_util.utcnow() - timedelta(days=days)).isoformat()
        self.data[image_id] = {"id": image_id, "name": name, "uploaded_at": uploaded}
        return f"/api/image/serve/{image_id}/512x512"

    async def async_delete_item(self, image_id: str) -> None:
        del self.data[image_id]


@pytest.fixture(params=["tuple", "object"])
async def linked(request, hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user):
    """Who with a real HA person for Matt, who has a picture and a tracker there."""
    images = hass.data["image_upload"] = FakeImages()
    assert await async_setup_component(hass, "person", {})
    who = await setup_who()
    former = images.add(1, "matt.jpg", days=9)
    item = await hass.data["person"][1].async_create_item(
        {"name": "Matthias", "device_trackers": ["device_tracker.phone"], "picture": former}
    )
    await hass.async_block_till_done()
    matt = who.persons[pid_of(who, "Matt")]
    matt["ha_person"] = "person.matthias"
    client = await hass_ws_client(hass)
    if request.param == "object":
        # What Home Assistant 2026.12 keeps there.
        hass.data["person"] = SimpleNamespace(storage_collection=hass.data["person"][1])

    def shown() -> str | None:
        return hass.states.get("person.matthias").attributes.get("entity_picture")

    assert shown() == former
    yield who, matt, client, images, shown, former, item["id"]


def _persons(hass: HomeAssistant):
    data = hass.data["person"]
    return data.storage_collection if hasattr(data, "storage_collection") else data[1]


async def test_avatar_with_initials(hass: HomeAssistant, setup_who, hass_ws_client, hass_client_no_auth) -> None:
    await setup_who()
    http = await hass_client_no_auth()
    url = "/api/cloudless_who/avatar/glass-1/%C3%96L.svg"
    response = await http.get(url)
    assert response.status == 200
    assert response.content_type == "image/svg+xml"
    text = await response.text()
    assert ">ÖL</text></svg>" in text
    ElementTree.fromstring(text)
    client = await hass_ws_client(hass)
    assert (await _cmd(client, "set_picture", picture=url))["success"]
    for font in ("round", "serif", "script", "mono", "narrow"):
        url = f"/api/cloudless_who/avatar/waves-20/{font}/L.svg"
        response = await http.get(url)
        assert response.status == 200
        ElementTree.fromstring(await response.text())
        assert (await _cmd(client, "set_picture", picture=url))["success"]
    for bad in ("glass-1/comic/AB", "glass-1/%3Cb%3E", "glass-1/ABC", "bears-1/AB", "glass-99/AB"):
        assert (await http.get(f"/api/cloudless_who/avatar/{bad}.svg")).status == 404
    # Home Assistant itself refuses to leave the folder.
    assert (await http.get("/api/cloudless_who/avatar/..%2Fglass-1/AB.svg")).status == 400


async def test_picture_reaches_the_ha_person(hass: HomeAssistant, linked) -> None:
    _who, matt, client, images, shown, former, item_id = linked
    first, second = images.add(2, "cloudless-who Matt.jpg"), images.add(3, "cloudless-who Matt.jpg")
    assert (await _cmd(client, "set_picture", picture=first))["success"]
    assert shown() == first
    assert _persons(hass).data[item_id]["device_trackers"] == ["device_tracker.phone"]
    # The next one replaces the upload, which is deleted.
    assert (await _cmd(client, "set_picture", picture=second))["success"]
    assert shown() == second
    assert len(images.data) == 2
    # Removing brings back the former picture, which was not uploaded by Who and stays.
    assert (await _cmd(client, "set_picture", picture=None))["success"]
    assert shown() == former
    assert [i["name"] for i in images.data.values()] == ["matt.jpg"]
    assert "ha_picture" not in matt
    msg = await _cmd(client, "set_picture", picture=second)
    assert msg["error"]["message"] == "bad_image"


async def test_picture_chosen_in_ha_counts(hass: HomeAssistant, linked) -> None:
    who, matt, client, images, _shown, _former, item_id = linked
    await _cmd(client, "set_picture", picture=images.add(2, "cloudless-who Matt.jpg"))
    newer = images.add(4, "neu.jpg")
    await _persons(hass).async_update_item(item_id, {"picture": newer})
    await hass.async_block_till_done()
    assert who.person_info(matt["id"])["picture"] == newer
    assert matt["picture"] is None
    assert sorted(i["name"] for i in images.data.values()) == ["matt.jpg", "neu.jpg"]


async def test_saving_passes_pictures_on(hass: HomeAssistant, linked) -> None:
    who, matt, client, _images, shown, former, _item_id = linked
    config = (await _cmd(client, "config"))["result"]
    avatar = "/cloudless_who_static/avatars/bears-1.svg"
    keys = ("id", "name", "ha_person", "users", "admin", "pin_mode", "picture")
    payload = {
        "persons": [{k: p[k] for k in keys} for p in config["persons"]],
        "rights": {},
        "rooms": [],
        "settings": config["settings"],
    }
    person = next(p for p in payload["persons"] if p["id"] == matt["id"])
    person["picture"] = avatar
    result = (await _cmd(client, "save", **payload))["result"]
    assert shown() == avatar
    assert all("ha_picture" not in p for p in result["persons"])
    # Saving something else keeps the way back.
    await _cmd(client, "save", **payload)
    # Unlinking the HA person gives it its picture back.
    person["ha_person"] = None
    assert (await _cmd(client, "save", **payload))["success"]
    assert shown() == former
    assert who.persons[matt["id"]]["picture"] == avatar


async def test_ha_person_moves_to_another_person(hass: HomeAssistant, linked) -> None:
    """The person taking over an HA person remembers its real picture, whatever the order of the list."""
    who, matt, client, _images, shown, former, _item_id = linked
    mine, other = (f"/cloudless_who_static/avatars/bears-{n}.svg" for n in (1, 2))
    assert (await _cmd(client, "set_picture", picture=mine))["success"]
    config = (await _cmd(client, "config"))["result"]
    assert next(p for p in config["persons"] if p["id"] == matt["id"])["former_picture"] == former
    keys = ("id", "name", "ha_person", "users", "admin", "pin_mode", "picture")
    persons = [{k: p[k] for k in keys} for p in config["persons"]]
    next(p for p in persons if p["id"] == matt["id"])["ha_person"] = None
    heir = {**dict.fromkeys(keys), "id": "p_0000000a", "name": "Heir", "users": [], "admin": False}
    heir |= {"pin_mode": "none", "picture": other, "ha_person": "person.matthias"}
    payload = {"persons": [heir, *persons], "rights": {}, "rooms": [], "settings": config["settings"]}
    assert (await _cmd(client, "save", **payload))["success"]
    assert shown() == other
    heir["picture"] = None
    assert (await _cmd(client, "save", **payload))["success"]
    assert shown() == former
    assert who.persons[matt["id"]]["picture"] == mine


async def test_picture_chosen_in_ha_while_who_was_off(hass: HomeAssistant, linked) -> None:
    who, matt, client, images, shown, _former, item_id = linked
    await _cmd(client, "set_picture", picture="/cloudless_who_static/avatars/bears-1.svg")
    entry_id = who.entry.entry_id
    assert await hass.config_entries.async_unload(entry_id)
    newer = images.add(4, "neu.jpg")
    await _persons(hass).async_update_item(item_id, {"picture": newer})
    assert await hass.config_entries.async_setup(entry_id)
    await hass.async_block_till_done()
    assert shown() == newer
    assert hass.data["cloudless_who"].persons[matt["id"]]["picture"] is None


async def test_starts_without_pictures(hass: HomeAssistant, linked) -> None:
    """Changes inside image_upload or person must not keep Who from starting."""
    who, *_ = linked
    hass.data["image_upload"] = object()
    assert await hass.config_entries.async_reload(who.entry.entry_id)
    with patch("custom_components.cloudless_who.who.async_delete_unused", side_effect=RuntimeError):
        assert await hass.config_entries.async_reload(who.entry.entry_id)


async def test_restart_and_removal(hass: HomeAssistant, linked) -> None:
    who, matt, _client, images, shown, former, _item_id = linked
    images.add(5, "cloudless-who Matt.jpg", days=3)
    fresh = images.add(6, "cloudless-who Matt.jpg")
    images.add(7, "urlaub.jpg", days=3)
    # Chosen before Who passed pictures on.
    matt["picture"] = fresh
    entry_id = who.entry.entry_id
    assert await hass.config_entries.async_reload(entry_id)
    await hass.async_block_till_done()
    assert shown() == fresh
    assert [i["name"] for i in images.data.values()] == ["matt.jpg", "cloudless-who Matt.jpg", "urlaub.jpg"]
    await hass.config_entries.async_remove(entry_id)
    await hass.async_block_till_done()
    assert shown() == former
    assert [i["name"] for i in images.data.values()] == ["matt.jpg", "urlaub.jpg"]


def test_avatars_match_the_picker() -> None:
    """Every avatar the picker offers exists, and none is left out."""
    folder = Path(custom_components.cloudless_who.__file__).parent / "frontend"
    block = (folder / "who-shared.js").read_text().split("const AVATARS = [", 1)[1].split("\n];", 1)[0]
    offered = {f"{s}-{i}" for s, n in re.findall(r'\["([a-z0-9-]+)", (\d+)\]', block) for i in range(1, int(n) + 1)}
    assert offered
    assert offered == {path.stem for path in (folder / "avatars").glob("*.svg")}

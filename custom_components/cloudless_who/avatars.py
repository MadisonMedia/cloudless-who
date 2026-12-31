"""Avatars with the initials of a person, drawn into the picture so Home Assistant shows them, too."""

from __future__ import annotations

import base64
from pathlib import Path
import re
from typing import ClassVar

from aiohttp import web
from homeassistant.components.http import KEY_HASS, HomeAssistantView

from .const import URL_AVATAR

FOLDER = Path(__file__).parent / "frontend" / "avatars"
AVATARS = frozenset(path.stem for path in FOLDER.glob("*.svg"))
FONTS = Path(__file__).parent / "fonts"
# Styles without a face or figure; only these get initials.
NAME = re.compile(r"^(glass|waves)-[1-9][0-9]?$")
# Fonts travel inside the picture, so it looks the same everywhere: size of the letters and how far they move down.
FONT_LAYOUT = {"round": (48, 0.35), "serif": (46, 0.35), "script": (42, 0.33), "mono": (44, 0.34), "narrow": (56, 0.35)}
PLAIN_LAYOUT = (42, 0.36)


def valid_initials(name: str, initials: str, font: str | None = None) -> bool:
    """Whether there is such an avatar and font, and the initials are one or two letters."""
    return bool(
        NAME.match(name)
        and name in AVATARS
        and initials.isalnum()
        and len(initials) <= 2
        and (not font or font in FONT_LAYOUT)
    )


def avatar_with_initials(name: str, initials: str, font: str | None = None) -> str | None:
    """The picture as SVG, None if there is no such avatar or font or the initials are not one or two letters."""
    if not valid_initials(name, initials, font):
        return None
    head, _, _ = (FOLDER / f"{name}.svg").read_text(encoding="utf-8").rpartition("</svg>")
    size, down = FONT_LAYOUT[font] if font else PLAIN_LAYOUT
    if len(initials) == 1:
        size = round(size * 1.3)
    family, style = "Roboto,Helvetica,Arial,sans-serif", ""
    if font:
        data = base64.b64encode((FONTS / f"{font}.woff2").read_bytes()).decode()
        style = f"<style>@font-face{{font-family:who;src:url(data:font/woff2;base64,{data}) format('woff2')}}</style>"
        family = f"who,{family}"
    return (
        f'{head}{style}<rect width="100" height="100" fill="#000" fill-opacity=".2"/>'
        f'<text x="50" y="50" dy="{down}em" text-anchor="middle" font-family="{family}" '
        f'font-size="{size}" font-weight="500" fill="#fff">{initials}</text></svg>'
    )


class AvatarView(HomeAssistantView):
    """Serve avatars with initials. Like all pictures of persons, they need no login."""

    url = f"{URL_AVATAR}/{{name}}/{{initials}}.svg"
    extra_urls: ClassVar[list[str]] = [f"{URL_AVATAR}/{{name}}/{{font}}/{{initials}}.svg"]
    name = "api:cloudless_who:avatar"
    requires_auth = False

    async def get(self, request: web.Request, name: str, initials: str, font: str | None = None) -> web.Response:
        svg = await request.app[KEY_HASS].async_add_executor_job(avatar_with_initials, name, initials, font)
        if svg is None:
            raise web.HTTPNotFound
        return web.Response(
            text=svg,
            content_type="image/svg+xml",
            headers={
                "Cache-Control": "public, max-age=86400",
                "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; font-src data:",
            },
        )

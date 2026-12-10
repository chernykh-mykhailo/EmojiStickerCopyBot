"""Names and titles of the packs that continue a full one: "Cats", "Cats 2", "Cats 3"..."""

import re

from utils.titles import strip_pack_tag

MAX_NAME_LENGTH = 64
# name_by_bot, where a continuation also carries _p<number> before the bot
_NAME = re.compile(r"^(?P<base>.+?)(?:_p(?P<part>\d+))?_by_(?P<bot>\w+?)$", re.IGNORECASE)


def part_number(name: str) -> int:
    match = _NAME.match(name)
    return int(match["part"] or 1) if match else 1


def part_name(name: str, number: int) -> str:
    match = _NAME.match(name)
    if not match:
        raise ValueError(f"Not a bot's pack name: {name}")
    suffix = f"_p{number}_by_{match['bot']}"
    # Telegram forbids two underscores in a row
    return f"{match['base'][: MAX_NAME_LENGTH - len(suffix)].rstrip('_')}{suffix}"


def part_title(title: str, name: str, number: int) -> str:
    """The title of part `number`, made from the title of the pack called `name`"""
    base = strip_pack_tag(title)
    current = part_number(name)
    if current > 1:
        base = base.removesuffix(f" {current}")
    # leave room for the number and the tag PackService appends
    return f"{base[:48].rstrip()} {number}"

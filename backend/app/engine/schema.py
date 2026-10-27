import json
from functools import lru_cache

from jsonschema import Draft202012Validator

from .paths import CONTRACTS

KINDS = {"kit": "promo-kit", "template": "template", "document": "promo-document"}


@lru_cache(maxsize=None)
def _validator(kind: str) -> Draft202012Validator:
    schema = json.loads((CONTRACTS / f"{KINDS[kind]}.schema.json").read_text(encoding="utf-8"))
    return Draft202012Validator(schema)


def _message(error) -> str:
    if isinstance(error.instance, dict) and error.instance.get("source") == "generated":
        return "generated content is reserved for a later plan; format_version 1 refuses it"
    text = error.message
    return text if len(text) <= 240 else text[:237] + "..."


def errors(kind: str, doc) -> list[str]:
    found = sorted(_validator(kind).iter_errors(doc), key=lambda e: [str(p) for p in e.absolute_path])
    return [f"{'/'.join(str(p) for p in e.absolute_path) or '(top)'}: {_message(e)}" for e in found]

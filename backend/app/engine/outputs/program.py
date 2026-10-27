FORMAT = "formpromo-formvfx-program"
VERSION = 1
FORBIDDEN = "a recorded value cannot be tested"


class Node:
    __hash__ = None

    def __bool__(self):
        raise TypeError(FORBIDDEN)

    def __iter__(self):
        raise TypeError(FORBIDDEN)

    def __len__(self):
        raise TypeError(FORBIDDEN)

    def __eq__(self, other):
        raise TypeError(FORBIDDEN)

    def __ne__(self, other):
        raise TypeError(FORBIDDEN)

    def __add__(self, other):
        return Expr("$add", [self, other])

    def __radd__(self, other):
        return Expr("$add", [other, self])

    def __sub__(self, other):
        if isinstance(other, (int, float)) and not isinstance(other, bool):
            return Expr("$add", [self, -other])
        raise TypeError("a recorded value can only be reduced by a number")

    def __round__(self, ndigits=0):
        return Expr("$round", [self, ndigits or 0])

    def to_json(self):
        raise NotImplementedError


class Ref(Node):
    def __init__(self, path):
        self.path = list(path)

    def __getitem__(self, key):
        return Ref([*self.path, key])

    def get(self, key, default=None):
        return self[key]

    def to_json(self):
        return {"$": ".".join(str(p) for p in self.path)}


class Expr(Node):
    def __init__(self, op, args):
        self.op = op
        self.args = args

    def to_json(self):
        return {self.op: [plain(a) for a in self.args]}


def plain(value):
    if isinstance(value, Node):
        return value.to_json()
    if isinstance(value, dict):
        for key in value:
            if key in ("$", "$add", "$round"):
                raise ValueError(f"{key} is reserved for recorded values")
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    return value


class Recorder:
    live = False

    def __init__(self) -> None:
        self.steps: list[dict] = []

    def __call__(self, command: str, params: dict | None = None) -> Ref:
        name = f"v{len(self.steps) + 1}"
        self.steps.append({"cmd": command, "params": plain(params or {}), "as": name})
        return Ref([name])

    def at(self, result, key: str, i: int):
        return result[key][i]

    def read(self, result, key: str, default):
        return result[key]

    def program(self, **meta) -> dict:
        return {"format": FORMAT, "version": VERSION, **meta, "steps": self.steps}

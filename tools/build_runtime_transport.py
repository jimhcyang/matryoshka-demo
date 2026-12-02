"""Build an optional gzip transport of the exact public API index, never a new catalog.

Only runtime/transport/ and the generated pin block in runtime/public-runtime.js
are written. No publication, HTML, ledger, source or dataset manifest is changed.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path


START = "  /* runtime-index-transports:start */"
END = "  /* runtime-index-transports:end */"
LIMIT = 32 * 1024 ** 2


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON member: " + key)
        result[key] = value
    return result


def bucket(key):
    path = key.split("?", 1)[0]
    return path if path.startswith("/api/") else "/".join(path.split("/")[:3])


def build(site, *, check=False):
    site = Path(site).resolve(strict=True)
    source = site / "data/api-index.json"
    runtime = site / "runtime/public-runtime.js"
    raw = source.read_bytes()
    if not 0 < len(raw) <= LIMIT:
        raise ValueError("The original index exceeds the runtime index bound")
    index = json.loads(raw, object_pairs_hook=unique_object)
    if index.get("version") != "matryoshka-public-api-index/1" or not isinstance(index.get("entries"), dict):
        raise ValueError("Expected the complete, original public API index")
    outputs = {}

    def compressed(content):
        wire = gzip.compress(content, compresslevel=9, mtime=0)
        ref = dict(path="runtime/transport/" + digest(wire) + ".json.gz", sha256=digest(content),
                   wire_sha256=digest(wire), wire_bytes=len(wire), decoded_bytes=len(content))
        outputs[site / ref["path"]] = wire
        return ref

    reference = compressed(raw)
    groups = {}
    for key, entry in index["entries"].items():
        groups.setdefault(bucket(key), {})[key] = entry
    shards = {}
    for key, entries in sorted(groups.items()):
        content = json.dumps(dict(version=index["version"], entries=entries), sort_keys=True,
                             separators=(",", ":"), ensure_ascii=True).encode("ascii")
        shards[key] = compressed(content)
    reference["shards"] = shards
    before = runtime.read_text(encoding="utf-8")
    if before.count(START) != 1 or before.count(END) != 1:
        raise ValueError("Runtime must contain exactly one generated transport pin block")
    first, remainder = before.split(START)
    _, last = remainder.split(END)
    pins = json.dumps({digest(raw): reference}, sort_keys=True, separators=(",", ":"))
    after = first + START + "\n  const indexTransports = Object.freeze(" + pins + ");\n" + END + last
    for path in (runtime, *outputs):
        if path.resolve() != path or not path.is_relative_to(site / "runtime"):
            raise ValueError("Transport outputs must be literal files under site/runtime")
    if check:
        if before != after or any(not path.is_file() or path.read_bytes() != wire for path, wire in outputs.items()):
            raise ValueError("Runtime transport is stale; regenerate from the candidate's exact API index")
    else:
        for path, wire in outputs.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists() or path.read_bytes() != wire:
                path.write_bytes(wire)
        if before != after:
            runtime.write_text(after, encoding="utf-8")
    return dict(index_sha256=digest(raw), entries=len(index["entries"]),
                shards=len(shards), shard_wire_bytes=sum(ref["wire_bytes"] for ref in shards.values()),
                **{k: v for k, v in reference.items() if k != "shards"})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1] / "site")
    parser.add_argument("--check", action="store_true", help="Verify deterministic output without writing")
    args = parser.parse_args()
    print(json.dumps(build(args.site, check=args.check), sort_keys=True, indent=2))

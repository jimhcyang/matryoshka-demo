"""Run retained independent adversaries, redirecting only their new artifact paths."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT=Path(__file__).resolve().parents[2]
REVIEW=ROOT.parent/"independent_review/test_runtime_adversarial.py"


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    out=args.output.resolve()
    out.mkdir(parents=True,exist_ok=False)
    (out/"temporary").mkdir()
    os.environ["TMPDIR"]=str(out/"temporary")
    sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
    before=sha(ROOT/"site/runtime/public-runtime.js")
    original=sha(REVIEW)
    import pytest

    class Redirect:
        def pytest_collection_modifyitems(self,items):
            for item in items:
                if Path(item.module.__file__).resolve()==REVIEW.resolve():
                    item.module.HERE=out

    status=pytest.main([str(REVIEW),"-q","--basetemp="+str(out/"fixtures"),
                       "--junitxml="+str(out/"TESTS.xml")],plugins=[Redirect()])
    assert sha(REVIEW)==original,"Independent test source changed"
    result=dict(exit_code=status,independent_test_sha256=original,
                runtime_before_sha256=before,runtime_after_sha256=sha(ROOT/"site/runtime/public-runtime.js"),
                provider_calls=0,artifact_redirect_only=True)
    (out/"RECEIPT.json").write_text(json.dumps(result,indent=2)+"\n")
    return status


if __name__=="__main__":raise SystemExit(main())

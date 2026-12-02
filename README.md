# Matryoshka

[Demo](https://matryoshka-demo.midllmat.com/) | [Deployment](https://github.com/jimhcyang/matryoshka-demo/actions/workflows/pages.yml)

Explore historical intelligence through a knowledge graph and an analyst workbench. The three collections contain Iran cables, Vietnam cables and Central Intelligence Bulletins. Nine primary inputs cover Mosaic, Hypothesis and Redaction in each collection. Twelve additional CIB redactions and a separate unknown-answer delegation study are available. The three corpus redaction starters and twelve additional cases form fifteen redaction demonstrations, not fifteen confirmed recoveries. Four reserve records remain accessible through their direct links. Home is an outcome-aware postrun presentation selection, not a benchmark or an accuracy estimate; source-faithful alternatives are not necessarily successful recoveries.

## Examples

| Collection | Investigation |
| --- | --- |
| CIB | French nuclear independence and alliance policy; Burmese civilian-military dealings with China. |
| Iran | Bakhtiar's declared military backing, Bazargan's appointment, the Shah's military command and revolutionary justice. |
| Vietnam | Paracel fighting, Spratly garrisons and competing assessments of offshore negotiations and deterrence. |
| Additional CIB redactions | Harmodio Arias, an air-force commander, Betancourt, Saudi policy and other source-linked investigations. |
| Visiting delegation | Swedish is the first contextual suggestion in a later-release search. The withheld historical answer is unknown. |

The three Mosaics each have two source-model-supported components. Hypothesis retains supporting and opposing assessments with their speakers and conditions. Namyit Island resolves an unnamed garrison reference; the source's literal wording is "one island of that group." Iran's Haeri-Yazdi suggestion is partially corroborated, not direct support for every part of the input. Aung Gyi leads his initial reading as an open suggestion, not evidence that he performed the concealed action. The French nuclear opposition is conditional, not an unconditional rejection of a national deterrent.

The workbench uses one presentation: Input, Facts to look for, Facts to evidence, Selected evidence, Redaction candidates or task findings, Local verdict, and Analyst Summary. Inputs, quotations, dates, exact highlights and CIB page-paired PDFs are inspectable. Each case retains its recorded source checks, scores and qualifications. Scores are ordering and evidence-fit indices, not calibrated probabilities. A recorded retrieval walk and subsequent inspection of a source's existing KG neighborhood remain explicitly distinct.

An explicit user-selected reading takes precedence. Otherwise, a nonempty producer-selected argument reading is retained rather than replaced by an ancillary higher-class modifier; modifier readings use the existing selection rule. This is not blanket producer preference. Saved candidate ranks and scores are unchanged.

The graph supports hierarchy and neighborhood navigation, reversible labels, source inspection, synchronized release views and source-linked Redacted Slots. Gentle motion respects reduced-motion preferences. Identity and hierarchy organization are retrospective; their geometry does not establish a claim.

Graph path counts include verified source-relation edges, not interface steps. These new source-bound journeys inspect the selected evidence; they do not reconstruct an unrecorded retrieval history. Their finite catalog covers recorded seed and selected-source pages, not all corpus adjacency. Facts-to-evidence maps end with the recorded fact decision or candidate fill. Other examined options remain separate from eligible rankings, with their original failed checks; a grammar hold is not factual opposition.

[Methods and case guide](https://matryoshka-demo.midllmat.com/docs/matryoshka-guide.pdf) | [Contained code snapshot](https://matryoshka-demo.midllmat.com/downloads/matryoshka-code.zip)

The contained code snapshot includes the current interface and execution-code closure, with earlier execution witnesses retained separately. The current web interface is also available as source in this repository. Completed result records are immutable: selected reruns replace prior runs through explicit publication references, without editing their candidate ranks, source policies or model digests. Compact mode shows one strongest recorded source path per decision; the full map retains the remaining paths. Held options are inspectable but do not receive eligible ranks or comparable scores.

## Run Locally

```sh
python3 release-tools/serve_static.py --port 8977
```

Open `http://127.0.0.1:8977/matryoshka-demo/`. Python 3.11 or later is sufficient for saved viewing. The checkout contains its graph datasets and source replay assets; it does not import another local workspace. The optional Live page needs a separately authenticated backend. No provider credential is included or reconstructible from this repository.

Ordinary evidence is dated on or before the input's source day. CIB admits earlier/shared text, including the eligible earlier version of the origin. Iran and Vietnam use eligible CONFIDENTIAL cables and exclude the SECRET origin. The visiting-delegation study uses later-release pages through its source day, including that document. Inspecting a PDF does not change a recorded evidence policy.

The additional cases include examples originally selected from a 31-case development experiment. In that earlier experiment, five primary top-five suggestions were graded whole-answer-compatible and ten whole-or-partial by a separate meaning review; literal recovery was 1/31. Those are historical development measurements, not scores for the current reruns or held-out accuracy. Original attempts and source qualifications remain recorded; no QA answer or grade enters the public solver view. Empty or partial bounded searches are not proof that the corpus has no answer.

## Verify

```sh
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium --only-shell
python3 -m unittest discover -s release-tools/ci -p 'test_*.py'
python3 release-tools/ci/validate_manifest.py --site site --scratch /tmp/matryoshka-check --output /tmp/matryoshka-check.json
python3 release-tools/ci/browser_smoke.py --site site --output /tmp/matryoshka-browser-check
```

Use Playwright's managed Chromium headless shell, never a personal browser profile. Publication records bind the report, API index, code archive and file inventory. Verify the deployed manifest after a successful Pages workflow; a push alone is not deployment confirmation.

## Sources

See `site/NOTICES.txt` and `docs/CORPUS_RELEASES.md`. This repository grants no new rights to source documents. Original handling labels and distinct inference/source-review provenance remain recorded. Private provider requests, credentials and Live history are not public assets.

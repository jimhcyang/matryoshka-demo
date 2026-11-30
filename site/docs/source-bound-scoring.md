# Scoring And Evidence

Scores describe evidence alignment and candidate priority. They are not
calibrated probabilities that an answer is correct. A high retrieval score,
grammatical insertion or graph connection does not by itself establish support.

Score labels matter: source-alignment indices, contextual proposal indices and
candidate ranking points are different quantities. Compare candidates within
the same recorded calculation, not across those score families. The formulas
below describe source-assessed results, including the active Live processor.

## Finding Sources

Individual facts are searched with BM25. Graph relevance and reciprocal-rank
fusion help select documents. Within those documents, fact-by-fact passage
nominations share inspection opportunities. These retrieval ranks select what
to inspect; they do not enter the final source-alignment formula below.

For Redaction, the bounded assessment set combines four leading retrieval pages
with four focal-sentence BM25 choices from different documents where possible.
All choices come from the already admitted eligible pool. Whole-page byte limits
can reduce the final count. This is a discovery rule, not evidence of support.

Source dates, release visibility, document exclusions and handling restrictions
constrain the available evidence. An exact quotation must replay against its
recorded source text. Graph inspection follows the extraction linked to that
quotation; community membership is navigation, not corroboration.

## Alignment

For the fact or candidate being assessed, let Q be its normalized token set and
S the token set of its own source quotation:

    containment = |Q intersect S| / |Q|
    Jaccard = |Q intersect S| / |Q union S|
    L = 0.5 * containment + 0.5 * Jaccard
    A = 0.75 * structured_alignment + 0.25 * L

Empty denominators contribute zero. Tokens are case-insensitive and
deduplicated. Structured alignment evaluates the applicable requested facets,
including actor, action or property, arguments, issue, time, quantity, polarity,
modality, attribution and conditions. Only applicable facets enter its
denominator. Matching a different actor, event or time does not satisfy the
requested relationship.

Semantic assessments are model-assisted, with separate review where required.
Local checks validate source spans, scope, response consistency and arithmetic;
they do not turn interpretation into a guaranteed fact. Failed or unreviewed
assessments receive no positive directional credit.

## Redaction

In source-assessed results, candidate phrases originate in inspected corpus
passages. Any permitted change
of form retains its source wording and recorded transformation. Completed
insertions must pass the applicable slot, grammar and scope checks.

The source assessment concerns the candidate's inserted contribution, not every
statement in the surrounding input. The current redaction score uses both the
realized fill and its visible focal sentence:

    fill_source = strongest L(fill, bound source anchor)
    focal_context = L(visible focal sentence, own source qualification)
    lexical = 0.5 * fill_source + 0.5 * focal_context
    fit = 0.75 * structured_alignment + 0.25 * lexical
    A = fit * role_factor

Opaque slots are removed for lexical comparison, never filled with a known
answer. The role factor is 0.5 only for an independently reviewed, exact-source
reason that weakens the proposed actor's requested role; otherwise it is 1.
An unresolved role has no penalty. A qualified statement about lack of official
notice is not proof of ignorance or a hard exclusion. Held and no-information
assessments receive A = 0. Accepted direct support cannot also have a weakening
role finding.

Source-assessed candidate priority is:

    priority = (C + 0.99 * A) / 3

C is 2 for accepted direct source support, 1 for reviewed inferential context and
0 for an independently reviewed open option without episode-level corroboration.
An open option still needs a source-derived phrase, a compatible insertion,
relevant context, exact quotations and no observed material conflict. It is not
an accepted answer. Held, invalid, conflicting and no-information assessments
are not promoted into open options or displayed as accepted candidates.

This makes direct support rank above context, and context above open options.
Candidates are ordered by descending priority, with a stable identifier
tie-break. Equal calculated scores remain equal; the interface does not invent
differences. The same formula and separate source/recovery distinctions apply
to saved examples and new Live runs using this processor.

Source support, insertion fit and recovery of the concealed wording are
different judgments. A well-supported candidate need not reproduce the complete
hidden answer. The processor can inspect a second nomination pass for a nonempty
short slate, but fewer than five candidates may survive the checks. An arbitrary
name, nationality or adjective is not added simply to complete five positions.

A complete visible actor-and-relation quotation can motivate a contextual lead
when a different part of its surrounding paragraph remains masked. The full
paragraph and its incomplete status are retained. This route requires separate
review and exact source replay, cannot supply missing actors or qualifications,
and cannot receive direct-support status.

Earlier recorded source-assessed results retain their original A from the
alignment formula above, without the newer fill/focal blend or role factor.
Their details identify the recorded recipe. Reformatting a saved result does
not assert that its calculation was rerun.

Context-only proposal records instead use:

    priority = 0.55 * own_page_focal_coverage
             + 0.25 * local_grammatical_fit
             + 0.20 * nonrepeated_content_fraction

That score can reach one without factual support. Saved candidate ranking
points retain their own recorded evidence, fit and ordering rules; they are not
rescaled into this source-priority formula. Their score details identify the
applicable calculation. Replaying a score does not create a missing semantic
assessment or independent review.

## Mosaic

Each requested fact has its own source accounts and alignment indices. A
complete Mosaic requires source support for every required fact, with applicable
qualifications and operators retained. A high average alignment cannot make an
unsupported fact complete. Partial and contextual accounts remain distinguishable
from complete support.

## Hypothesis

Support, opposition and context are assessed separately. Opposition must address
the same issue and preserve actor, role, time and qualification bindings; missing
evidence is not opposition. An accepted opposing account may align through an
explicit conflict in the requested polarity or modality rather than literal
agreement with the input.

For each fact and direction, only the strongest contribution from one historical
document is counted, then those document contributions are summed. Repeated
passages from the same document do not become extra votes. Different documents
are not assumed to be independent reports. Direction totals may exceed one;
they are accumulated indices, not probabilities or percentages of truth.

## Reading The Display

Green denotes support, red opposition and amber context or partial evidence.
Support plus context is displayed as green; context is not an additional vote.
Opposition plus context is red. A neutral mixed card indicates accepted
associations in both directions. The source details identify the fact or
candidate each association concerns; evidence about one proposed fill need not
support a competing fill.

The final verdict is separate from the score. Redaction distinguishes an
evidence-backed leading suggestion, a contextual lead and abstention. A leading
suggestion is not an acceptance decision; an explicit recorded recommendation,
where supplied, remains separate.
Mosaic requires every requested fact for a complete result. Hypothesis reports
support, opposition, mixed evidence or insufficient evidence from the accepted
directional accounts; a larger bar alone does not adjudicate conflicting reports.

Source quotations and checks explain the result; the Analyst Summary digests
that result after processing and does not determine the ranking. Each source
label links to its document and exact quotation. Unprocessed work and empty
bounded searches do not establish that no answer exists in the corpus.

## Visiting Delegation

The delegation study uses the registered later-release corpus through its
recorded cutoff, including the source document. Its quotations retain their
original edition and page provenance. It is not an earlier-release-only
recovery test, and the still-withheld historical answer is not supplied as
ground truth. A nominated answer and its supporting context remain inspectable
without declaring that the concealed identity has been verified.

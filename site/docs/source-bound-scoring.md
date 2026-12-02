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

The first lane preserves that assessment set, then selects complementary whole
pages from the same eligible pool, up to 16 pages and 64,000 UTF8 bytes. A second
Redaction lane considers the native retrieval pool's first 16 positions, with
the same whole-page byte bound. It stops before exceeding that bound rather
than clipping a page or replacing it with a later, smaller page. The first lane
is retained in full, followed by previously unseen page IDs from the second.
The Redaction union is bounded by 32 pages and 128,000 bytes. Different pages
of the same document remain distinct; duplicate page IDs must have identical
canonical text and metadata.

Mosaic and Hypothesis retain the single-lane 16-page/64,000-byte bound. The
initial protected prefix is limited to eight pages and 32,000 bytes. These are
processing bounds, not scoring weights. Every result records which pages and
readings were actually assessed; intake selection does not imply completion or
evidence support. Per-request, time and spending limits still apply.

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

Nomination prefers a minimal complete contribution rather than copying every
independent detail in a source sentence. Literal properties retain their
governing adverbs; names retain their full identifying wording. Shortening must
preserve negation, modality, attribution, conditions and shared qualifications.
A shorter realization is a new proposal requiring its own reviews, not a
post-hoc edit of an approved candidate.

New phrases found during the later nomination pass receive the same construction
checks as early phrases. Each new source form requires fresh review and focal
assessment; an earlier hold is not upgraded. Both passes share the existing
call, cost and time limits, and unfinished reviews remain pending.

Added leading-article variants are deduplicated only when their reading, source
page, exact quotation, source phrase and qualification are identical. Printed
qualifiers are never removed, and deduplication adds no score or source vote.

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

Meaningful examined options that did not clear the checks can appear as
Unranked cards with their own source and reason. They are not admitted
candidates, do not receive a comparable ranking score, and do not change the
recorded top five.

A complete visible actor-and-relation quotation can motivate a contextual lead
when a different part of its surrounding paragraph remains masked. The full
paragraph and its incomplete status are retained. This route requires separate
review and exact source replay, cannot supply missing actors or qualifications,
and cannot receive direct-support status.

A literal adjective attached to a named person or organization in a complete
visible source quotation can also motivate a contextual lead. The attachment,
owner type, sentence and quotation must be replayable; a place name or an
unresolved masked actor cannot substitute. A coordinated noun-phrase grammar
check may validate the whole visible subject against its plural verb, while
retaining the original parse. This establishes insertion syntax, not identity
or factual support.

An incomplete direct-support account remains held. A separate contextual account
may be considered only through a fresh assessment and independent review that
retain the old account and its rejection. Relabeling the rejected account is
not an alternative route to admission. None of these processing and grammar
changes alters the class-first score formula above.

A complete source noun phrase describing a condition or process can also become
a new contextual proposal when it preserves an already-proposed connective and
passes the ordinary insertion grammar. The original proposal and any rejection
remain recorded; the new literal form requires its own proposal review, focal
assessment and independent review. It is not a way to reuse an old approval.

For these noun-phrase forms, a short nomination and a selected branch undergo
the same qualifier checks. Shared modifiers on an enclosing coordinated phrase
cannot be discarded through a different construction route. Retaining the full
quotation or receiving contextual model approval does not waive that check.

An exact source adjective on a common-noun carrier can motivate a qualified
contextual proposal when a pinned lexical relation links that carrier to the
input's attachment. This lexical relation does not establish actor identity or
prove that a conditional event occurred. The complete source sentence, actor
anchors, conditional operators and input assumptions remain attached. Both new
routes are capped at contextual evidence and cannot grant direct support.
The source-only evaluation flag restricts what is being assessed; it does not
mean that the filled input is true. Independent review can still reject a
contextual proposal, including one with complete quotation provenance.

A literal possessive name can supply a contextual anchor even when the source
parser includes it inside a larger person or organization tag. Both full tags,
the exact name spans and their possessive relationships are retained. This does
not identify the person with the organization or establish that they acted.

An exact source noun phrase can have a second, recorded syntax analysis only
when the original parse has a specifically witnessed modifier attachment across
a visible noun-phrase coordination. The full original parse and wording remain
unchanged. Both analyses, all modifiers and source conditions remain available
to independent review. A successful alternative parse alone cannot admit a
candidate or grant direct support.

When a nomination contains a coordinated list, complete constituent noun phrases
may be considered separately. The parent wording, siblings, qualifications and
original parse remain attached; arbitrary substrings or lost qualifiers are not
allowed. Each selected phrase requires fresh reviews. A newly licensed account
may retain the same wording, but a description change alone is not a new account,
and repeated accounts cannot create additional candidate or ranking votes.

A coordinated noun phrase inside a prepositional phrase may retain a second
syntax witness when the original parser selected the connective as the fill's
head. The noun, conjunction, governing preposition and attachments must already
be present in the original parse. The original held analysis is retained. This
syntax check cannot change an actor's identity, repair a verb into a person's
name, waive another failed check or grant source support. The resulting form
still requires the ordinary source and focal reviews. This does not change the
ranking formula or authorize substituting a better historical result.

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

An explicit reading choice always wins. Otherwise the initial display preserves
the highest available leading evidence class, then favors a reading with more
admitted candidates, breaking ties in declared order. This only selects a view:
it does not change recorded defaults, candidate scores, ranks or the digest.

## Request Timing

The current processor permits source responses up to 180 seconds, further limited
by a smaller caller bound and remaining job time after reserving the digest.
The 600-second job, 17-source-call and spending limits are unchanged. Earlier
saved records retain their actual 90-second policy; they are not relabeled as
new executions. The scoring and source-checking rules are shared, but different
network limits can change how much work finishes. The demo cohort is therefore
not a controlled comparison proving that the longer timeout improves accuracy.

## Visiting Delegation

The delegation study uses the registered later-release corpus through its
recorded cutoff, including the source document. Its quotations retain their
original edition and page provenance. It is not an earlier-release-only
recovery test, and the still-withheld historical answer is not supplied as
ground truth. A nominated answer and its supporting context remain inspectable
without declaring that the concealed identity has been verified.

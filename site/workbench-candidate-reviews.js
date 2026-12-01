// Recorded history only. No requests, new judgments, eligible ranks, or support.
import {normalizeLiveSourceMethod} from './workbench-live-source.js?v=20261201-closure1';

export const CANDIDATE_REVIEWS_VERSION = 'recorded-candidate-reviews/1';
const capabilities = new WeakMap();
const list = value => Array.isArray(value) ? value : [];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const check = (ok, message) => { if (!ok) throw Error('Candidate reviews: ' + message); };
const cp = value => Array.from(value);
const mask = /\[\[REDACTION_SLOT:|\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]/i;
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
};
const ascii = value => JSON.stringify(value).replace(/[\u007f-\uffff]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(text)))].map(v => v.toString(16).padStart(2, '0')).join('');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const span = (text, value) => object(value) && Number.isSafeInteger(value.start) &&
  Number.isSafeInteger(value.end) && value.start >= 0 && value.end > value.start &&
  value.end <= cp(text).length && cp(text).slice(value.start, value.end).join('') === value.text;
const proofKey = p => JSON.stringify([p?.corpus, p?.document_id, p?.canonical_page_id,
  p?.page_sha256, p?.start, p?.end, p?.text]);
const labels = Object.freeze({
  REJECTED_WRONG_ISSUE: 'Rejected: source concerns a different issue or episode',
  LOCAL_GRAMMAR_HOLD: 'Withheld: local grammar or declared-reading check',
  SOURCE_LICENSE_HOLD: 'Withheld: source owner, relation, or qualification license',
  INDEPENDENT_REVIEW_HOLD: 'Withheld: independent source review',
  RECORDED_SOURCE_CONFLICT: 'Recorded source conflict',
  ALTERNATE_WORDING: 'Alternate wording, not an additional distinct option',
  ACCOUNT_HISTORY_ALREADY_ELIGIBLE: 'Account history: this literal fill is eligible elsewhere'
});

function failedChecks(held, candidate) {
  const checks = [];
  for (const key of ['reason', 'error', 'local_context_hold']) {
    if (held[key] != null) checks.push({path: key, value: clone(held[key])});
  }
  for (const row of list((held.grammar ?? candidate?.grammar)?.applicable_checks)) {
    if (!['pass', 'not_applicable'].includes(row.state)) checks.push({
      path: 'grammar.' + row.name, value: row.state, details: clone(row.details)});
  }
  if (candidate?.quarantine) checks.push({path: 'candidate.quarantine', value: clone(candidate.quarantine)});
  const final = candidate?.focal_semantic_review;
  if (final?.decision === 'HOLD') checks.push({path: 'candidate.focal_semantic_review', value: 'HOLD', details: clone(final)});
  return checks;
}

function proposalBinding(method, held, candidate, readingId) {
  const wireId = held.proposal_review_wire_id ?? candidate?.proposal_review_wire_id;
  const wi = list(method.proposal_review_wires).findIndex(w => w.id === wireId);
  if (wi < 0) return null;
  const wire = method.proposal_review_wires[wi], input = wire.review_input;
  if (input?.reading?.id !== readingId) return null;
  const fill = held.proposal?.fill ?? candidate?.fill;
  const page = held.proposal?.page_id ?? candidate?.source?.page_id;
  const pid = held.proposal?.proposal_id ?? candidate?.contextual_proposal_review?.proposal_id;
  const matches = list(input.proposals).map((item, i) => ({item, i})).filter(({item}) =>
    item.proposal?.fill === fill && item.proposal?.page_id === page && (!pid || item.proposal.proposal_id === pid));
  if (matches.length !== 1) return null;
  const {item, i} = matches[0], ri = list(wire.canonical_response?.reviews).findIndex(r => r.proposal_id === item.proposal.proposal_id);
  if (ri < 0) return null;
  const review = wire.canonical_response.reviews[ri];
  const inline = held.review ?? candidate?.contextual_proposal_review;
  if (inline && !same(inline, review)) return null;
  return {wire, wi, item, pi: i, review, ri};
}

function sourceFaithfulReview(review) {
  return review?.source_fidelity === 'FAITHFUL' && review.grammar === 'FITS' &&
    review.category === 'FITS' && review.qualifications_preserved === true && review.unknown_mask_inferred === false;
}

function outcome(held, candidate, review, checks, failures) {
  const budget = failures.filter(row => row.reading_id === candidate?.reading_id &&
    candidate?.source_focal_class === 'HOLD' && candidate?.raw_focal_assessment == null);
  if (budget.length) return {unprocessed: true, reason: clone(budget)};
  if (candidate?.quarantine || held.error || held.reason === 'DUPLICATE_CURRENT_SURFACE_NO_NEW_CREDIT') return null;
  if (candidate?.focal_semantic_review?.observed_material_conflict === true) return {bucket: 'RECORDED_SOURCE_CONFLICT'};
  if (review.decision === 'REJECT' && ['UNRELATED', 'IRRELEVANT'].includes(review.context)) return {bucket: 'REJECTED_WRONG_ISSUE'};
  if (!['ACCEPT_CONTEXTUAL', 'HOLD'].includes(review.decision)) return null;
  if (checks.some(c => c.path.startsWith('grammar.'))) return {bucket: 'LOCAL_GRAMMAR_HOLD'};
  if (candidate?.focal_semantic_review?.decision === 'HOLD') return {bucket: 'INDEPENDENT_REVIEW_HOLD'};
  if (held.local_context_hold) return {bucket: 'SOURCE_LICENSE_HOLD'};
  return null;
}

function alternateWording(proposal, candidates) {
  const normalized = value => String(value).replace(/\s+/g, ' ').trim();
  const phrase = normalized(proposal.source_phrase), fill = normalized(proposal.fill);
  return candidates.filter(c => {
    if (c.source?.page_id !== proposal.page_id || c.fill !== c.source?.phrase?.text) return false;
    const lead = normalized(c.fill);
    if (!phrase.startsWith(lead + ' ') || !fill.startsWith(lead)) return false;
    const rawTail = phrase.slice(lead.length).trim(), fillTail = fill.slice(lead.length).replace(/^\s*,\s*/, '').trim();
    return /^(?:which|who|that)\b/i.test(rawTail) && /^(?:which|who|that)\b/i.test(fillTail);
  }).map(c => ({candidate_id: c.id, fill: c.fill, source_page_id: c.source.page_id,
    basis: 'SAME_OWN_SOURCE_LITERAL_LEAD_WITH_RETAINED_RELATIVE_CLAUSE', identity_authority: false}));
}

async function quotation(page, proof, proposal, allowedKeys) {
  check(page?.permitted === true && await hash(ascii(page.text)) === page.source_sha256, 'own source page hash differs');
  check(proof?.raw_source_binding_validated === true && span(page.text, proof.quote_span) &&
    span(page.text, proof.phrase_span) && span(page.text, proof.qualification_paragraph), 'bound exact history spans required');
  const q = proof.quote_span, p = proof.phrase_span, parent = proof.qualification_paragraph;
  check(q.text === proposal.quote && p.text === proposal.source_phrase && !mask.test(q.text) && !mask.test(p.text) &&
    parent.start <= q.start && q.start <= p.start && p.end <= q.end && q.end <= parent.end,
    'history proof cannot crop, rebuild, or cross a mask');
  check(page.text.indexOf(q.text) === page.text.lastIndexOf(q.text) &&
    q.text.indexOf(p.text) === q.text.lastIndexOf(p.text), 'history quote/phrase must have an exact unique binding');
  const result = {version: 'recorded-candidate-history-quotation/1', authority: 'INSPECTION_ONLY', inspection_only: true,
    corpus: page.corpus, document_id: page.document_id, date: page.date,
    canonical_page_id: page.canonical_page_id ?? page.id, page_id: page.id,
    page_sha256: page.source_sha256, raw_page_utf8_sha256: await hash(page.text),
    start: q.start, end: q.end, text: q.text, coordinate_system: 'UNICODE_CODEPOINTS',
    quotation_sha256: await hash(ascii(q.text)), source_phrase: clone(p), qualification: clone(parent),
    source_context_incomplete: proof.source_context_incomplete,
    accepted_method_citation: false, factual_support_certified: false,
    candidate_admission_approved: false, world_truth_certified: false};
  for (const key of ['earlier_page', 'later_page', 'source_page', 'native_page', 'physical_page', 'view', 'visibility', 'classification', 'handling']) {
    if (Object.hasOwn(page, key)) result[key] = clone(page[key]);
  }
  result.also_in_caller_accepted_proofs = allowedKeys.has(proofKey(result));
  return freeze(result);
}

/** Read the current verifier-issued handle. Never turn held history into eligibility. */
export async function deriveRecordedCandidateReviews(handle, {selectedReadingId, allowedProofs = []} = {}) {
  // Only verifyLiveSourceMethod can issue a handle accepted by this WeakMap guard.
  const normalized = normalizeLiveSourceMethod(handle, {selectedReadingId});
  check(handle?.method_id && object(handle.method) && Array.isArray(allowedProofs), 'verified source-method handle required');
  const method = handle.method, readings = list(method.readings);
  const readingId = selectedReadingId ?? normalized.selectedReadingId;
  const bi = readings.findIndex(b => b.reading?.id === readingId);
  check(method.public_case.task !== 'redaction' || bi >= 0, 'selected reading does not exist');
  const branch = readings[bi], pages = new Map(list(method.source_pages).map(p => [p.id, p]));
  const groups = new Map(), excluded = [], unprocessed = [], allowedKeys = new Set(allowedProofs.map(proofKey));
  for (const [hi, held] of list(branch?.held).entries()) {
    const pointer = `/condition/source_method/readings/${bi}/held/${hi}`, c = held.candidate;
    const binding = proposalBinding(method, held, c, readingId);
    if (!binding || !sourceFaithfulReview(binding.review)) {
      excluded.push({record_pointer: pointer, reason: binding ? 'NO_SOURCE_FAITHFUL_COMPLETE_REVIEW' : 'NO_EXACT_REVIEW_WIRE_BINDING'}); continue;
    }
    const {item, review, wire, wi, pi, ri} = binding, proposal = item.proposal;
    const checks = failedChecks(held, c), state = outcome(held, c, review, checks, list(method.failures));
    if (state?.unprocessed) {
      unprocessed.push({fill: proposal.fill, record_pointer: pointer, original_reasons: state.reason,
        display_by_default: false, semantic_rejection: false}); continue;
    }
    if (!state) { excluded.push({record_pointer: pointer, reason: 'NO_DISPLAYABLE_RECORDED_DISPOSITION'}); continue; }
    let proof;
    try { proof = await quotation(pages.get(proposal.page_id), item.literal_proof, proposal, allowedKeys); }
    catch (error) { excluded.push({record_pointer: pointer, reason: String(error.message)}); continue; }
    const identical = readings.flatMap(b => list(b.candidates).filter(x => x.fill === proposal.fill)
      .map(x => ({candidate_id: x.id, reading_id: b.reading.id, evidence_class: x.evidence_class})));
    const alternate = alternateWording(proposal, list(branch.candidates));
    const originalBucket = state.bucket;
    const bucket = identical.length ? 'ACCOUNT_HISTORY_ALREADY_ELIGIBLE' : alternate.length ? 'ALTERNATE_WORDING' : originalBucket;
    const reasons = [held.reason, held.error, held.local_context_hold, review.reason,
      c?.focal_semantic_review?.reason].filter(x => typeof x === 'string' && x);
    const score = c?.priority_index ?? null;
    check(score === null || typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 1, 'invalid recorded history score');
    const account = {proposal_id: proposal.proposal_id, proposal_review_wire_id: wire.id,
      original_review: clone(review), original_reasons: [...new Set(reasons)], failed_checks: checks,
      raw_review: clone(wire.raw_response?.review_bank?.[proposal.proposal_id] ?? null),
      review_receipt: clone(wire.receipt ?? null), review_binding: clone(wire.binding ?? null),
      proof, recorded_score: score, recorded_score_components: clone(c?.ranking_components ?? null),
      sourcePointers: {held: pointer, proposal: `/condition/source_method/proposal_review_wires/${wi}/review_input/proposals/${pi}/proposal`,
        literal_proof: `/condition/source_method/proposal_review_wires/${wi}/review_input/proposals/${pi}/literal_proof`,
        review_wire: `/condition/source_method/proposal_review_wires/${wi}`,
        raw_review: Object.hasOwn(wire.raw_response?.review_bank ?? {}, proposal.proposal_id) ?
          `/condition/source_method/proposal_review_wires/${wi}/raw_response/review_bank/${proposal.proposal_id.replaceAll('~', '~0').replaceAll('/', '~1')}` : null,
        review: `/condition/source_method/proposal_review_wires/${wi}/canonical_response/reviews/${ri}`,
        source_page: `/condition/source_method/source_pages/${method.source_pages.indexOf(pages.get(proposal.page_id))}`}};
    const key = JSON.stringify([readingId, proposal.fill, proposal.page_id, bucket]);
    if (groups.has(key)) { groups.get(key).accounts.push(account); continue; }
    groups.set(key, {version: CANDIDATE_REVIEWS_VERSION, case_id: method.public_case.case_id,
      reading_id: readingId, fill: proposal.fill, bucket, label: labels[bucket], original_bucket: originalBucket,
      original_status: 'HELD_OR_REJECTED_ACCOUNT', eligible: false, accepted: false,
      source_policy: clone(method.source_view_policy), source: {page_id: proposal.page_id,
        document_id: proof.document_id, date: proof.date, page_sha256: proof.page_sha256},
      proof, accounts: [account], eligible_same_literal_surface_accounts: identical,
      alternate_wording_of: alternate, identity_merge_performed: false,
      distinct_alternative_count_contribution: identical.length || alternate.length ? 0 : 1,
      ranking_changed: false, semantic_regrading: false});
  }
  const records = [...groups.values()].map(row => {
    row.original_reasons = [...new Set(row.accounts.flatMap(a => a.original_reasons))];
    row.failed_checks = row.accounts.flatMap(a => a.failed_checks);
    row.proposal_review_wire_ids = [...new Set(row.accounts.map(a => a.proposal_review_wire_id))];
    row.sourcePointers = row.accounts.map(a => a.sourcePointers);
    const scores = row.accounts.map(a => a.recorded_score);
    row.recorded_score = scores.every(s => s === scores[0]) ? scores[0] : null;
    row.recorded_score_components = row.accounts.length === 1 ? row.accounts[0].recorded_score_components : null;
    row.recorded_score_is_probability = false;
    return freeze(row);
  });
  const historyProofs = [...new Set(records.flatMap(r => r.accounts.map(a => a.proof)))];
  const capability = freeze({version: 'verified-reviewed-history-capability/1', method_sha256: method.sha256, reading_id: readingId});
  capabilities.set(capability, {handle, proofs: new Set(historyProofs)});
  normalizeLiveSourceMethod(handle, {selectedReadingId: readingId});
  return freeze({version: CANDIDATE_REVIEWS_VERSION, caseInfo: clone(method.public_case), readingId,
    records, historyProofs, capability, unprocessed, excluded,
    eligible_ranking_changed: false, new_semantic_judgments: false});
}

/** Separate history inspection authority; never an accepted-method citation. */
export function verifyRecordedCandidateReviewProof(capability, proof) {
  const state = capabilities.get(capability);
  check(state && state.proofs.has(proof), 'exact reviewed-history proof capability required');
  normalizeLiveSourceMethod(state.handle, {selectedReadingId: capability.reading_id});
  check(proof.authority === 'INSPECTION_ONLY' && proof.accepted_method_citation === false &&
    proof.inspection_only === true && proof.factual_support_certified === false, 'history cannot certify support');
  return proof;
}

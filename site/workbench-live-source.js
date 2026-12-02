// Private Live source-method receiver. No requests, provider calls or saved fallback.
import * as transport from './live-result-adapter.js?v=20261201-final1';
import {verifyLiveSourcePolicy} from './source-policy-contract.js?v=20261201-final1';
import {savedSourcePolicy, bindLaterSourceResponse, isSuppliedSourcePage} from './saved-source-policy.js?v=20261201-final1';
import {renderStandardWorkbench} from './workbench-standard-view.js?v=20261201-final1';
import {verifyProposalReviewWires,verifyReviewedProposalCandidate,verifyCoordinatedNominalGrammar,verifyPropertyContextProjection,verifyDeclaredFormWork,verifyLocalSourceContext} from './workbench-source-protocol9.js?v=20261201-final1';

export const LIVE_SOURCE_METHOD = 'private-live-reviewed-source-pipeline/1';
const INTAKE = 'private-live-source-intake/1', VIEW = 'private-live-source-workbench-view/1';
const HASH = /^[a-f0-9]{64}$/, RUN = /^live_[a-f0-9]{32}$/;
const handles = new WeakMap(), envelopes = new WeakMap();
const verifiedContextRows = new WeakMap();
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const array = value => Array.isArray(value) ? value : [];
const check = (ok, message) => { if (!ok) throw Error('Live source: ' + message); };
const ascii = value => JSON.stringify(value).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const stable = value => Array.isArray(value) ? value.map(stable) : object(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
const sha = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? new TextEncoder().encode(value) : value))].map(n => n.toString(16).padStart(2, '0')).join('');
const textSHA = text => sha(ascii(text));
const count = value => Number.isSafeInteger(value) && value >= 0;
const unit = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
const near = (a, b) => typeof a === 'number' && Number.isFinite(a) && Math.abs(a - b) <= 1e-12;
const unique = values => new Set(values).size === values.length;
const opaque = /\[\[REDACTION_SLOT:|\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]/i;
const INTEGER_FIELDS=new Set(['start','end','rank','earlier_page','later_page','physical_page','page_budget','full_text_utf8_budget','selected_pages','original_pages','selected_utf8_bytes','maximum_readings','maximum_source_calls','max_fills_per_reading','maximum_required_atoms','assessment_pages_per_batch','source_call_attempts','displayed_fills','source_page_budget','source_full_text_utf8_budget','required_facts','original_slots','processed_slots','provider_reviewed_slots','accepted_slots','held_slots','rejected_slots','unprocessed_slots','documents','api_calls','wire_bytes','decoded_bytes']);
for(const key of ['maximum_fact_page_rows','maximum_model_stages','digest_time_earmark_seconds','digest_body_bytes_limit','preferred_fact_page_rows','review_body_bytes_limit','maximum_response_seconds'])INTEGER_FIELDS.add(key);
for(const key of ['maximum_nomination_passes_per_reading','incomplete_response_retries','maximum_provider_attempts_including_incomplete_retries','evidence_class'])INTEGER_FIELDS.add(key);
for(const key of ['incomplete_context_maximum_evidence_class','maximum_evidence_class','evidence_class_ceiling'])INTEGER_FIELDS.add(key);
for(const key of ['baseline_slots','focal_slots','baseline_position','source_prefix_pages','source_prefix_utf8_budget',
  'protected_prefix_utf8_bytes','utf8_bytes','recorded_position','ordinal','partition_index','partition_count','maximum_records'])INTEGER_FIELDS.add(key);
for(const key of ['r_source_page_budget','r_source_full_text_utf8_budget','r_native_prefix_pages','r_native_prefix_utf8_budget',
  'arm_a_utf8_bytes','arm_b_utf8_bytes','arm_page_limit','arm_utf8_limit','native_positions_examined'])INTEGER_FIELDS.add(key);
for(const key of ['maximum_local_form_attempts_per_reading','attempt_index','maximum_inserted_tokens'])INTEGER_FIELDS.add(key);
const freeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const exact = (value, keys) => object(value) && same(Object.keys(value).sort(), [...keys].sort());
const SHARED_SETTINGS=Object.freeze({processing_profile_version:'shared-source-eight-pages/1',
  proposal_version:'source-realized-fill-proposals/7',scoped_proposal_version:'source-realized-fill-proposals/scoped-policy-1',
  max_fills_per_reading:8,displayed_fills:5,maximum_readings:3,reading_selection:'FIRST_LOCALLY_NONEMPTY_IN_DECLARED_ORDER',
  maximum_required_atoms:8,assessment_pages_per_batch:4,maximum_fact_page_rows:8,maximum_source_calls:17,
  source_page_budget:8,source_full_text_utf8_budget:32000,m_grounding:'model-source-anchor-observer/4',
  h_appraisal:'reviewed-H-source-views/5',r_focal:'source-ascribed-redaction-fill-constraints/1',
  rank_formula:'(source_class+.99*(.75*alignment+.25*lexical))/3',BM25_in_final_source_score:false,
  model:'gpt-6.1-sol',source_pool:'BOUNDED_RETRIEVAL_ORDER_COMPLETE_ELIGIBLE_PAGES',truncation:false,automatic_retries:0});
const SHARED_SETTINGS_V2=Object.freeze({...SHARED_SETTINGS,processing_profile_version:'shared-source-eight-pages/2',
  proposal_version:'source-realized-fill-proposals/current-readings-1',scoped_proposal_version:'source-realized-fill-proposals/scoped-policy-2',
  assessment_pages_per_batch:2,preferred_fact_page_rows:4});
const SHARED_SETTINGS_V3=Object.freeze({...SHARED_SETTINGS_V2,processing_profile_version:'shared-source-eight-pages/3',
  proposal_version:'source-realized-fill-proposals/current-readings-2',scoped_proposal_version:'source-realized-fill-proposals/scoped-policy-3'});
const SHARED_SETTINGS_V4=Object.freeze({...SHARED_SETTINGS_V3,processing_profile_version:'shared-source-eight-pages/4'});
const SHARED_SETTINGS_V5=Object.freeze({...SHARED_SETTINGS_V4,processing_profile_version:'shared-source-eight-pages/5'});
const SHARED_SETTINGS_V6=Object.freeze({...SHARED_SETTINGS_V5,processing_profile_version:'shared-source-eight-pages/6',
  maximum_nomination_passes_per_reading:2,breadth_pass_only_for_nonempty_short_slate:true,
  r_focal:'source-r-evidence-fit/2',rank_formula:'(source_class+.99*(.75*alignment+.25*(.5*fill_source+.5*focal_context))*role_factor)/3',
  incomplete_response_retries:1,retry_policy:'KNOWN_BILLED_INCOMPLETE_ONLY_BUDGET_AND_TIME_CHECKED'});
const SHARED_SETTINGS_V7=Object.freeze({...SHARED_SETTINGS_V6,processing_profile_version:'shared-source-eight-pages/7',
  incomplete_source_context:'source-visible-quote-context/1',incomplete_context_maximum_evidence_class:1,
  final_digest_logical_call_reserved:true});
const SHARED_SETTINGS_V8=Object.freeze({...SHARED_SETTINGS_V7,processing_profile_version:'shared-source-eight-pages/8',
  maximum_readings:4,reading_selection:'FIRST_EVIDENCE_READING_ELSE_FIRST_REVIEWED_OPEN',
  m_grounding:'model-source-anchor-observer/4-query-anchor-guidance-1',h_appraisal:'reviewed-H-source-views/5-query-anchor-guidance-1',
  r_focal:'source-r-evidence-fit/3',r_anchor_wire:'closed-r-source-anchor-bank/1',
  open_context:'EXPLICIT_MODEL_AND_INDEPENDENT_REVIEW_CLASS0_ONLY',mh_facet_backing:'CLOSED_STATE_QUERY_SOURCE_ANYOF_1',
  source_prompt_guidance:'source-query-anchor-and-voice-guidance/1',query_reading_guidance:true,r_source_scheduler:'focal_50'});
const SHARED_SETTINGS_V9=Object.freeze({...SHARED_SETTINGS_V8,processing_profile_version:'shared-source-eight-pages/9',
  r_grammar_adapter:'source-coordinated-nominal-outer-head/2',r_proposal_review_wire:'keyed-source-proposal-review/1'});
const SHARED_SETTINGS_V10=Object.freeze({...SHARED_SETTINGS_V9,processing_profile_version:'shared-source-eight-pages/10',
  mh_review_shape:'mh-exact-review-matrix-shape/1',r_public_anchor_guidance:'original-masked-public-anchor-guidance/1',
  reading_attachment_cue_guidance:'all-reading-attachment-cue-guidance/1'});
const SHARED_SETTINGS_V11=Object.freeze({...SHARED_SETTINGS_V10,processing_profile_version:'shared-source-eight-pages/11',
  open_topic_guidance:'static-unconfirmed-role-qualified-topic/1'});
const SHARED_SETTINGS_V12=Object.freeze({...SHARED_SETTINGS_V11,processing_profile_version:'shared-source-eight-pages/12',
  r_grammar_adapter:'source-coordinated-nominal-outer-head/3'});
const SHARED_SETTINGS_V13=Object.freeze({...SHARED_SETTINGS_V12,processing_profile_version:'shared-source-protected-pages/13',
  reading_work_order:'DECLARED_FORMS_FIRST_THEN_COMPLEMENTS_THEN_BREADTH',
  source_prefix_pages:8,source_prefix_utf8_budget:32000,source_supplement:'protected-source-complement-coverage/1',
  source_page_budget:16,source_full_text_utf8_budget:64000,
  visible_property_context:'source-visible-quote-property-context/2',
  visible_property_owner_kind:'source-owned-person-organization-kind/1',
  r_grammar_adapter:'source-coordinated-nominal-outer-head/4',r_context_reassessment:'fresh-qualified-context-account/1'});
const SHARED_SETTINGS_V14=Object.freeze({...SHARED_SETTINGS_V13,processing_profile_version:'shared-source-protected-pages/14',
  local_source_forms:'source-literal-qualified-context/1',local_source_form_review:'independent-source-literal-review/1',
  visible_nominal_context:'source-visible-nominal-condition/1',qualified_property_context:'source-visible-qualified-property/1'});
const SHARED_SETTINGS_V15=Object.freeze({...SHARED_SETTINGS_V14,processing_profile_version:'shared-source-protected-native-union/15',
  r_source_page_budget:32,r_source_full_text_utf8_budget:128000,r_native_prefix_pages:16,r_native_prefix_utf8_budget:64000,
  r_source_union:'PRESERVED_CURRENT16_THEN_NATIVE_B_ONLY'});
const SHARED_SETTINGS_V16=Object.freeze({...SHARED_SETTINGS_V15,processing_profile_version:'shared-source-protected-native-union/16',
  reading_work_order:'DECLARED_FORMS_COMPLEMENTS_EARLY_LITERAL_ACCOUNTS_BREADTH_LATE_LITERAL',
  local_source_form_work:'bounded-early-late-attempts/2',maximum_local_form_attempts_per_reading:2,
  r_effective_call_budget:'SHARED_GLOBAL_17'});
const SHARED_SETTINGS_V17=Object.freeze({...SHARED_SETTINGS_V16,processing_profile_version:'shared-source-protected-native-union/17'});
const SHARED_SETTINGS_V18=Object.freeze({...SHARED_SETTINGS_V17,processing_profile_version:'shared-source-protected-native-union/18',
  r_grammar_adapter:'source-coordinated-nominal-outer-head/5'});
const SHARED_SETTINGS_V19=Object.freeze({...SHARED_SETTINGS_V18,processing_profile_version:'shared-source-protected-native-union/19',
  r_core_realization:'minimal-complete-source-contribution/1'});
const SHARED_SETTINGS_V20=Object.freeze({...SHARED_SETTINGS_V19,processing_profile_version:'shared-source-protected-native-union/20',
  r_core_realization:'minimal-complete-source-contribution/2',digest_time_earmark_seconds:75});
const RANKING_FORMULA_V2='(class+.99*(.75*alignment+.25*(.5*fill_source+.5*focal_context))*role_factor)/3; HOLD/NOINFO fit=0';
const PROFILE8='shared-source-eight-pages/8',BANK='closed-r-source-anchor-bank/1';
const PROFILE9='shared-source-eight-pages/9';
const PROFILE10='shared-source-eight-pages/10';
const PROFILE11='shared-source-eight-pages/11';
const PROFILE12='shared-source-eight-pages/12';
const PROFILE13='shared-source-protected-pages/13';
const PROFILE14='shared-source-protected-pages/14';
const PROFILE15='shared-source-protected-native-union/15';
const PROFILE16='shared-source-protected-native-union/16';
const PROFILE17='shared-source-protected-native-union/17';
const PROFILE18='shared-source-protected-native-union/18';
const PROFILE19='shared-source-protected-native-union/19';
const PROFILE20='shared-source-protected-native-union/20';
const bankProfile=value=>[PROFILE8,PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(value);
const reviewBankProfile=value=>[PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(value);
const CAP_AUTHORITY=Object.freeze({path:'extension.json',sha256:'750722ed75e695513d05bda9180d3a16c1f9ec1d6a9e96f5bd58e69669d064b2'});
const CAP_GRANT=Object.freeze({path:'cap-grants/8aba0188a1a58e9ef6e36cffc816b5ca4e718e066b3075bf70f42f251466f962.json',sha256:'8aba0188a1a58e9ef6e36cffc816b5ca4e718e066b3075bf70f42f251466f962'});
const CAP_AUTHORITY_87=Object.freeze({path:'cap-extensions/667d2800c75e8a44249484809505dc3bccf5f43846e4144efc9475eb0cfb1e6b.json',sha256:'667d2800c75e8a44249484809505dc3bccf5f43846e4144efc9475eb0cfb1e6b'});
const CAP_GRANT_87=Object.freeze({path:'cap-grants/543b2de6ae0d2100419a521386060b0c30dc66dacc295a90b7bdc7e14a58047f.json',sha256:'543b2de6ae0d2100419a521386060b0c30dc66dacc295a90b7bdc7e14a58047f'});
const CAP_AUTHORITY_112=Object.freeze({path:'cap-extensions/a49f53035c78ba60c3ff3af5bf6a369d04b7162fd222d5fc4474b8dcc7ae078c.json',sha256:'a49f53035c78ba60c3ff3af5bf6a369d04b7162fd222d5fc4474b8dcc7ae078c'});
const CAP_GRANT_112=Object.freeze({path:'cap-grants/c3d2a76cf296395a6b43a0994a99deb69911c383c209e135c0b73bc048596ab1.json',sha256:'c3d2a76cf296395a6b43a0994a99deb69911c383c209e135c0b73bc048596ab1'});

const PARTIAL_CACHE_SOURCE18_PIPELINE='c7241a45dca4081491491a1d494e82977e3bd848e5b2084ca106274d4803b1a5';

export function verifyLiveCapBinding(receipt,method){
  const partialCacheBatch=receipt?.invocation_kind==='parent_partial_cache_source_replay';
  // The sealed source18 method, not a caller flag, scopes this receipt kind.
  if(partialCacheBatch)check(receipt.cumulative_cap_usd===87.86&&
    method?.pipeline?.settings?.processing_profile_version===PROFILE18&&
    method.pipeline_sha256===PARTIAL_CACHE_SOURCE18_PIPELINE&&
    receipt.source_pipeline_sha256===PARTIAL_CACHE_SOURCE18_PIPELINE&&
    receipt.configuration?.source_pipeline_sha256===PARTIAL_CACHE_SOURCE18_PIPELINE&&
    method.processing_budget?.version==='private-live-source-processing-budget/5'&&
    method.processing_budget.maximum_response_seconds===180&&
    method.processing_budget.source_timeout_policy==='PER_CALL_MIN_180_REMAINING_MINUS_DIGEST'&&
    same(receipt.source_processing_budget,method.processing_budget),
    'partial-cache batch requires exact source18 pipeline and budget5 binding');
  if(receipt?.cumulative_cap_usd===50){
    check(!Object.hasOwn(receipt,'cap_authority_ref')&&!Object.hasOwn(receipt,'cap_grant_ref'),'historical funding receipt gained extension claims');return true;
  }
  const ceiling=receipt?.cumulative_cap_usd;
  check(ceiling===62.86&&same(receipt.cap_authority_ref,CAP_AUTHORITY)&&same(receipt.cap_grant_ref,CAP_GRANT)||
    ceiling===87.86&&same(receipt.cap_authority_ref,CAP_AUTHORITY_87)&&same(receipt.cap_grant_ref,CAP_GRANT_87)||
    ceiling===112.86&&same(receipt.cap_authority_ref,CAP_AUTHORITY_112)&&same(receipt.cap_grant_ref,CAP_GRANT_112),
    'exact approved same-ledger extension binding required');
  const batch=receipt.invocation_kind==='parent_fresh_source_batch'||partialCacheBatch;
  check(batch?!Object.hasOwn(receipt,'live_absolute_cap_usd'):!Object.hasOwn(receipt,'invocation_kind')&&
    typeof receipt.live_absolute_cap_usd==='number'&&receipt.live_absolute_cap_usd>0&&receipt.live_absolute_cap_usd<=ceiling,
    'closed batch/Live funding descriptor required');
  check(typeof receipt.job_budget_usd==='number'&&receipt.job_budget_usd>0&&receipt.job_budget_usd<=1&&
    ['ledger_before_usd','ledger_after_usd'].every(k=>typeof receipt[k]==='number'&&Number.isFinite(receipt[k])&&receipt[k]>=0&&receipt[k]<=ceiling),
    'extended receipt cannot increase job/session ceiling or omit actual ledger bounds');return true;
}

export async function verifyLiveFocalBank(row,caseInfo,receipts,{heldPrior=false}={}){
  const raw=row.focal_model_row,derivation=row.focal_wire_derivation,focal=row.raw_focal_assessment;
  check(exact(raw,['candidate_id','decision','material_fill_constraints_complete','source_ascription_only',
    'visible_query_event_certified','cross_document_event_join_used','facets','source_anchor_bank','role_compatibility','reason'])&&
    raw.candidate_id===row.id&&object(raw.source_anchor_bank)&&object(raw.facets)&&typeof raw.reason==='string'&&
    Array.from(raw.reason).length>0&&Array.from(raw.reason).length<=512&&
    ['material_fill_constraints_complete','source_ascription_only','visible_query_event_certified','cross_document_event_join_used'].every(k=>typeof raw[k]==='boolean')&&
    exact(raw.role_compatibility,['state','query_role_quote','source_anchor_ids','reason'])&&!Object.hasOwn(raw,'source_anchors'),'closed raw R bank row required');
  const bank=raw.source_anchor_bank,ids=Array.from({length:Object.keys(bank).length},(_,i)=>'s'+(i+1));
  check(ids.length<=3&&same(Object.keys(bank).sort(),ids),'contiguous s1..s3 bank required');
  const projected=[];
  for(const id of ids){const anchor=bank[id];check(exact(anchor,['page_id','quote'])&&anchor.page_id===row.source.page_id&&
    typeof anchor.quote==='string'&&anchor.quote.trim()&&Array.from(anchor.quote).length<=512&&!contextOpaque(anchor.quote),'raw bank anchor changed');
    projected.push({id,...anchor});}
  const core={...raw,source_anchors:projected};delete core.source_anchor_bank;delete core.role_compatibility;
  check(exact(derivation,['version','operation','raw_row_sha256','canonical_core_row_sha256','raw_response_rewritten','semantic_label_changed'])&&
    derivation.version===BANK&&derivation.operation==='BANK_KEYS_TO_IDS_IN_DECLARED_ORDER'&&derivation.raw_response_rewritten===false&&
    derivation.semantic_label_changed===false&&derivation.raw_row_sha256===await sha(asciiStable(raw))&&
    derivation.canonical_core_row_sha256===await sha(asciiStable(core))&&same(core,focal?.assessment),
    'raw bank/canonical core derivation does not replay');
  const uniqueLiteral=(text,q)=>typeof q==='string'&&q&&text.indexOf(q)>=0&&text.indexOf(q,text.indexOf(q)+1)<0;
  for(const facet of [...Object.values(raw.facets),raw.role_compatibility])check(Array.isArray(facet.source_anchor_ids)&&
    unique(facet.source_anchor_ids)&&facet.source_anchor_ids.every(id=>ids.includes(id)),'raw facet/role references absent bank slot');
  for(const facet of Object.values(raw.facets)){
    check(exact(facet,['status','fill_quotes','public_scope_quotes','source_anchor_ids','reason'])&&Array.isArray(facet.fill_quotes)&&
      Array.isArray(facet.public_scope_quotes)&&facet.fill_quotes.length<=4&&facet.public_scope_quotes.length<=4&&
      typeof facet.reason==='string'&&Array.from(facet.reason).length>0&&Array.from(facet.reason).length<=512&&
      facet.fill_quotes.every(q=>uniqueLiteral(row.fill,q)&&Array.from(q).length<=512)&&
      facet.public_scope_quotes.every(q=>uniqueLiteral(caseInfo.query,q)&&Array.from(q).length<=512),'raw focal requested scope quotes changed');
    check(facet.status==='NOT_REQUESTED'?facet.fill_quotes.length===0&&facet.public_scope_quotes.length===0&&facet.source_anchor_ids.length===0:
      facet.fill_quotes.length+facet.public_scope_quotes.length>0,'requested/unrequested focal scope changed');
  }
  check((heldPrior?raw.decision==='DIRECT_TARGET_SOURCE'&&row.source_focal_class==='HOLD'&&row.evidence_class===0&&
    row.priority_index===0&&row.source_alignment_index===0&&row.source_supported_fill_approved===false:
    raw.decision===row.source_focal_class)&&raw.role_compatibility.state===row.role_compatibility.state&&
    ['query_role_quote','source_anchor_ids','reason'].every(k=>same(raw.role_compatibility[k],row.role_compatibility[k]))&&
    same(projected,array(focal?.bound_source_anchors).map(({id,page_id,quote})=>({id,page_id,quote}))),
    'bank projection changes source decision/role/anchor inventory');
  check(focal.semantic_review_required===['DIRECT_TARGET_SOURCE','EXPLICIT_CONFLICT'].includes(raw.decision),
    'profile8 signed/unsigned assessment scope changed');
  const first=row.focal_assessment_receipt,second=row.focal_review_receipt;
  const review=row.focal_semantic_review,reviewFlags=['complete_inserted_contribution','correct_focal_scope','same_owner_issue_bound',
    'roles_time_qualifications_preserved','citations_exact','no_private_event_or_cross_document_join','role_compatibility_verified',
    'context_source_fidelity','reading_compatible','topic_or_episode_relevant','observed_material_conflict'];
  check(exact(review,['candidate_id','decision','reason',...reviewFlags])&&reviewFlags.every(k=>typeof review[k]==='boolean')&&
    typeof review.reason==='string'&&Array.from(review.reason).length>0&&Array.from(review.reason).length<=512,
    'closed independent focal review required');
  check(first&&second&&first.call_id!==second.call_id&&first.request_ref?.sha256!==second.request_ref?.sha256&&
    [first,second].every(ref=>array(receipts).some(value=>same(value,ref)))&&row.focal_semantic_review?.candidate_id===row.id,
    'profile8 requires distinct retained assessment and independent review');
  const open=row.evidence_class===0&&!heldPrior;
  check(typeof row.open_context_approved==='boolean'&&row.open_context_approved===open&&
    row.ranking_components?.open_context_approved===open,'profile8 open approvals differ');
  if(open)check(raw.decision==='OPEN_CONTEXTUAL_OPTION'&&raw.material_fill_constraints_complete===false&&
    focal.semantic_review_required===false&&ids.length>0&&Object.values(raw.facets).every(f=>f.status!=='CONFLICTING')&&
    row.focal_semantic_review.decision==='ACCEPT_OPEN_CONTEXTUAL'&&row.focal_semantic_review.complete_inserted_contribution===false&&
    row.source_supported_fill_approved===false&&row.source_context_incomplete!==true&&row.priority_index<1/3,
    'class0 is only an explicitly reviewed complete visible OPEN option');
  if(heldPrior)check(review.decision==='HOLD'&&review.complete_inserted_contribution===false&&
    review.observed_material_conflict===false&&['correct_focal_scope','same_owner_issue_bound','context_source_fidelity',
      'reading_compatible','topic_or_episode_relevant','roles_time_qualifications_preserved','citations_exact',
      'no_private_event_or_cross_document_join'].every(k=>review[k]===true)&&!row.quarantine,
    'only the original independently held, conflict-free account is eligible for a new context request');
  return true;
}

export async function verifyQualifiedContextAccounts(method,{rawMethod}={}){
  const fields=['focal_model_row','focal_semantic_review','focal_assessment_receipt','focal_review_receipt',
    'ranking_components','evidence_class','priority_index'];
  const pick=row=>Object.fromEntries(fields.map(k=>[k,row[k]??null]));
  const changed=new Set([...fields,'raw_focal_assessment','role_compatibility','source_focal_class','source_alignment_index',
    'alignment','local_lexical_fit','focal_wire_derivation','qualified_account_derivation','rank']);
  const retained=row=>Object.fromEntries(Object.entries(row).filter(([k])=>!changed.has(k)));
  const hasAudits=method.readings.some(b=>array(b.account_reassessments).length>0);
  const tree=hasAudits&&typeof rawMethod==='string'?rawTree(rawMethod):null;
  if(hasAudits)check(tree&&same(tree.value,method),'context audit requires its unchanged raw method bytes');
  for(const [branchIndex,branch] of method.readings.entries()){
    const audits=branch.account_reassessments??[];
    check(Array.isArray(audits)&&audits.length<=8&&unique(audits.map(a=>a.candidate_id)),
      'bounded, unique context-account followups required');
    for(const [auditIndex,audit] of audits.entries()){
      const failed=Object.hasOwn(audit,'error_type');
      check(exact(audit,['version','candidate_id','original_account','prior_judgment_changed','automatic_downgrade','status','sha256',
        ...(failed?['error_type','private_error_reason']:['new_account'])])&&
        audit.version==='fresh-qualified-context-account/1'&&audit.prior_judgment_changed===false&&audit.automatic_downgrade===false&&
        ['ACCEPTED_NEW_CONTEXT_ACCOUNT','NEW_CONTEXT_ACCOUNT_HELD'].includes(audit.status)&&
        audit.sha256===await sha(tree.without(['readings',branchIndex,'account_reassessments',auditIndex],'sha256')),
        'closed new account lineage/seal, not an old HOLD relabel');
      const originals=array(branch.held).map(h=>h.candidate).filter(row=>row?.id===audit.candidate_id);
      check(originals.length===1&&same(pick(originals[0]),audit.original_account)&&exact(audit.original_account,fields),
        'new context account must retain its exact original held row');
      const prior=originals[0];
      await verifyLiveFocalBank(prior,method.public_case,method.provider_receipts,{heldPrior:true});
      if(failed){
        check(audit.status==='NEW_CONTEXT_ACCOUNT_HELD'&&typeof audit.error_type==='string'&&audit.error_type&&
          typeof audit.private_error_reason==='string'&&Array.from(audit.private_error_reason).length<=2000,
          'failed context followup cannot become a source account');
      }else{
        check(exact(audit.new_account,fields)&&audit.new_account.focal_model_row?.candidate_id===prior.id&&
          audit.new_account.focal_model_row.decision==='INFERENTIAL_CONTEXT'&&
          audit.new_account.focal_model_row.material_fill_constraints_complete===false,
          'fresh followup is context-only, never DIRECT/OPEN/NOINFO or copied labels');
        const oldReceipts=[prior.focal_assessment_receipt,prior.focal_review_receipt];
        const fresh=[audit.new_account.focal_assessment_receipt,audit.new_account.focal_review_receipt];
        check(fresh.every(ref=>ref&&array(method.provider_receipts).some(r=>same(r,ref)))&&
          unique([...oldReceipts,...fresh].map(r=>r.call_id))&&unique([...oldReceipts,...fresh].map(r=>r.request_ref?.sha256)),
          'fresh context assessment and review cannot reuse either original provider request');
      }
      const current=branch.candidates.filter(row=>row.id===audit.candidate_id);
      if(audit.status==='ACCEPTED_NEW_CONTEXT_ACCOUNT'){
        check(!failed&&current.length===1&&same(current[0].qualified_account_derivation,audit)&&
          same(pick(current[0]),audit.new_account)&&same(retained(current[0]),retained(prior))&&
          current[0].evidence_class===1&&current[0].source_focal_class==='INFERENTIAL_CONTEXT'&&
          current[0].source_supported_fill_approved===false&&current[0].focal_semantic_review?.decision==='ACCEPT_CONTEXTUAL',
          'only the separately accepted own-source C1 account may display');
      }else check(current.length===0,'held context followup gained a display candidate');
    }
    for(const row of branch.candidates)if(Object.hasOwn(row,'qualified_account_derivation'))
      check(audits.some(a=>a.status==='ACCEPTED_NEW_CONTEXT_ACCOUNT'&&same(a,row.qualified_account_derivation)),
        'displayed fresh context account lacks exact held-history lineage');
  }
  return true;
}

export async function verifyLiveSourceSchedule(schedule,caseInfo,settings,pages){
  if([PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version))return verifyProtectedSourceSchedule(schedule,caseInfo,settings,pages);
  const original=schedule.original_page_ids,discovery=schedule.source_discovery;
  check(Array.isArray(original)&&original.length<=80&&unique(original),'profile8 bounded original page pool required');
  const focal=caseInfo.task==='redaction'&&original.length>0&&settings.r_source_scheduler==='focal_50';
  check(discovery?.version==='bounded-R-focal-page-coverage/1'&&discovery.mode===(focal?'focal_50':'baseline')&&discovery.discovery_only===true&&
    schedule.ordering===(focal?'BASE4_FOCAL_BM25_DOC_DIVERSE4_WITHIN_ADMITTED_POOL':'RECORDED_RETRIEVAL_FACT_FAIR_PAGE_ORDER'),
    'profile8 source priority channel changed');
  let order=original;
  if(focal){
    check(exact(discovery,['version','mode','focal_query_sha256','focal_terms','baseline_slots','focal_slots','original_pool_page_ids',
      'discovery_rows','discovery_only','final_evidence_weights_changed','answers_or_candidate_names_used'])&&
      discovery.focal_query_sha256===await textSHA(producerFocalText(caseInfo))&&same(discovery.original_pool_page_ids,original)&&
      discovery.final_evidence_weights_changed===false&&discovery.answers_or_candidate_names_used===false&&
      Array.isArray(discovery.focal_terms)&&discovery.focal_terms.length<=1000&&unique(discovery.focal_terms)&&
      discovery.focal_terms.every(t=>typeof t==='string'&&t.length>1)&&same(discovery.focal_terms,[...discovery.focal_terms].sort())&&
      discovery.baseline_slots===Math.min(4,original.length)&&count(discovery.focal_slots)&&discovery.focal_slots<=4&&
      Array.isArray(discovery.discovery_rows)&&discovery.discovery_rows.length===discovery.baseline_slots+discovery.focal_slots,
      'profile8 focal discovery scope/hash changed');
    const hashes=new Map([...pages].map(([id,p])=>[id,p.source_sha256]));
    for(const page of array(schedule.unprocessed_pages))hashes.set(page.page_id,page.source_sha256);
    const rows=discovery.discovery_rows,seen=new Set();
    rows.forEach((row,i)=>{
      const base=i<discovery.baseline_slots;
      check(exact(row,['page_id','page_sha256','baseline_position','focal_BM25','selected_by'])&&!seen.has(row.page_id)&&
        original.includes(row.page_id)&&row.page_sha256===hashes.get(row.page_id)&&row.baseline_position===original.indexOf(row.page_id)+1&&
        typeof row.focal_BM25==='number'&&Number.isFinite(row.focal_BM25)&&row.focal_BM25>=0&&
        row.selected_by===(base?'BASELINE':'FOCAL')&&(base?row.page_id===original[i]:row.focal_BM25>0),
        'profile8 source discovery row changed');seen.add(row.page_id);
    });
    order=[...rows.map(row=>row.page_id),...original.filter(id=>!seen.has(id))];
  }else check(exact(discovery,['version','mode','discovery_only']),'baseline source discovery has unexpected authority');
  const chosen=array(schedule.selected_page_ids);
  check(chosen.every((id,i)=>order.includes(id)&&(i===0||order.indexOf(chosen[i-1])<order.indexOf(id))),
    'retained source pages do not follow the declared priority channel');
  return true;
}

export async function verifyProtectedSourceSchedule(schedule,caseInfo,settings,pages){
  const union=[PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version)&&caseInfo.task==='redaction',
    pageLimit=union?32:16,byteLimit=union?128000:64000;
  check(exact(schedule,['version','ordering','original_page_ids','original_pages','original_page_metadata',
    'protected_discovery_order_ids','omitted_metadata_is_discovery_only','protected_prefix_page_ids','protected_prefix_utf8_bytes',
    'baseline_prefix_preserved','supplement_discovery','selected_page_ids','selected_pages','unprocessed_pages','selected_utf8_bytes',
    'page_budget','full_text_utf8_budget','raw_pages_clipped','no_evidence_claim_for_unprocessed','gold_or_saved_ranks_used','source_discovery',...(union?['r_union']:[])])&&
    schedule.version===(union?'private-live-protected-source-schedule/3':'private-live-protected-source-schedule/2')&&
    schedule.ordering===(union?'PRESERVED_CURRENT16_PLUS_NATIVE_FIRST16':'PROTECTED_PROFILE12_PREFIX_PLUS_RECORDED_COMPANIONS')&&
    settings.source_prefix_pages===8&&settings.source_prefix_utf8_budget===32000&&settings.source_page_budget===16&&
    settings.source_full_text_utf8_budget===64000&&schedule.page_budget===pageLimit&&schedule.full_text_utf8_budget===byteLimit&&
    schedule.omitted_metadata_is_discovery_only===true&&schedule.baseline_prefix_preserved===true&&schedule.raw_pages_clipped===false&&
    schedule.no_evidence_claim_for_unprocessed===true&&schedule.gold_or_saved_ranks_used===false,'closed protected source schedule required');
  const original=schedule.original_page_ids,meta=schedule.original_page_metadata,order=schedule.protected_discovery_order_ids;
  check(Array.isArray(original)&&original.length<=80&&unique(original)&&schedule.original_pages===original.length&&
    Array.isArray(meta)&&meta.length===original.length&&Array.isArray(order)&&unique(order)&&
    same([...order].sort(),[...original].sort()),'complete original-pool discovery metadata/order required');
  const byId=new Map();
  for(const [i,row]of meta.entries()){
    check(exact(row,['page_id','document_id','page_sha256','utf8_bytes'])&&row.page_id===original[i]&&
      typeof row.page_id==='string'&&row.page_id&&typeof row.document_id==='string'&&row.document_id&&
      HASH.test(row.page_sha256)&&count(row.utf8_bytes),'bound original source discovery metadata');
    const page=pages.get(row.page_id);
    if(page)check(row.page_sha256===page.source_sha256&&row.document_id===page.document_id&&
      row.utf8_bytes===new TextEncoder().encode(page.text).length&&page.text.trim(),'retained whole-page metadata/raw bytes changed');
    byId.set(row.page_id,row);
  }
  // Reuse the unchanged profile12 priority-channel checks, then reproduce its
  // eight-page loop. Omitted metadata remains discovery-only, never a quote.
  const legacyOrdering=schedule.source_discovery?.mode==='focal_50'?'BASE4_FOCAL_BM25_DOC_DIVERSE4_WITHIN_ADMITTED_POOL':'RECORDED_RETRIEVAL_FACT_FAIR_PAGE_ORDER';
  await verifyLiveSourceSchedule({...schedule,ordering:legacyOrdering,selected_page_ids:order},caseInfo,
    {...settings,processing_profile_version:PROFILE12},pages);
  const prefix=[];let used=0;
  for(const id of order){const row=byId.get(id);if(prefix.length<8&&row.utf8_bytes>0&&used+row.utf8_bytes<=32000){prefix.push(id);used+=row.utf8_bytes;}}
  check(same(prefix,schedule.protected_prefix_page_ids)&&schedule.protected_prefix_utf8_bytes===used,
    'protected profile12 prefix was omitted, reordered or enlarged');
  const supplement=schedule.supplement_discovery,remaining=original.filter(id=>!prefix.includes(id));
  check(exact(supplement,['version','discovery_only','protected_prefix','query_sha256','order','source_policy_expansion','final_evidence_weights_changed'])&&
    supplement.version==='protected-source-complement-coverage/1'&&supplement.discovery_only===true&&
    same(supplement.protected_prefix,prefix)&&supplement.query_sha256===await textSHA(caseInfo.task==='redaction'?producerFocalText(caseInfo):caseInfo.query)&&
    supplement.source_policy_expansion===false&&supplement.final_evidence_weights_changed===false&&Array.isArray(supplement.order)&&
    supplement.order.length===remaining.length&&unique(supplement.order.map(r=>r.page_id))&&
    same(supplement.order.map(r=>r.page_id).sort(),[...remaining].sort()),'closed additive source complement required');
  const scores=new Map(),documents=new Set(prefix.map(id=>byId.get(id).document_id));
  for(const row of supplement.order){const meta=byId.get(row.page_id);
    check(exact(row,['page_id','page_sha256','recorded_position','companion_of_protected_document','focal_BM25'])&&
      row.page_sha256===meta.page_sha256&&row.recorded_position===original.indexOf(row.page_id)+1&&
      typeof row.focal_BM25==='number'&&Number.isFinite(row.focal_BM25)&&row.focal_BM25>=0&&
      row.companion_of_protected_document===(documents.has(meta.document_id)&&row.focal_BM25>0),
      'source complement cannot claim a different document/hash or final semantic weight');scores.set(row.page_id,row.focal_BM25);}
  const companions=remaining.filter(id=>documents.has(byId.get(id).document_id)&&scores.get(id)>0)
    .sort((a,b)=>scores.get(b)-scores.get(a)||original.indexOf(a)-original.indexOf(b));
  const extra=[];
  for(let i=0;i<Math.max(remaining.length,companions.length);i++)for(const lane of [remaining,companions])
    if(i<lane.length&&!extra.includes(lane[i]))extra.push(lane[i]);
  check(same(extra,supplement.order.map(r=>r.page_id)),'recorded/companion interleaving changed');
  const selected=[...prefix];
  for(const id of extra){const row=byId.get(id);if(selected.length<16&&row.utf8_bytes>0&&used+row.utf8_bytes<=64000){selected.push(id);used+=row.utf8_bytes;}}
  if(union){
    const coverage=schedule.r_union,a=[...selected],aBytes=used,b=[],blank=[];
    let bBytes=0,examined=0,stop=original.length>=16?'PAGE_PREFIX_LIMIT':'POOL_EXHAUSTED';
    for(const id of original.slice(0,16)){
      const row=byId.get(id);examined++;
      if(row.utf8_bytes===0){blank.push(id);continue;}
      if(bBytes+row.utf8_bytes>64000){stop='WHOLE_PAGE_BYTE_BOUND';break;}
      b.push(id);bBytes+=row.utf8_bytes;
    }
    check(settings.r_source_page_budget===32&&settings.r_source_full_text_utf8_budget===128000&&
      settings.r_native_prefix_pages===16&&settings.r_native_prefix_utf8_budget===64000&&
      settings.r_source_union==='PRESERVED_CURRENT16_THEN_NATIVE_B_ONLY'&&
      exact(coverage,['version','arm_a_page_ids','arm_a_utf8_bytes','arm_b_page_ids','arm_b_utf8_bytes','arm_page_limit',
        'arm_utf8_limit','native_positions_examined','skipped_blank_page_ids','stop_reason','a_exact_prefix_preserved'])&&
      coverage.version==='protected-native-source-union/1'&&coverage.arm_page_limit===16&&coverage.arm_utf8_limit===64000&&
      same(coverage.arm_a_page_ids,a)&&coverage.arm_a_utf8_bytes===aBytes&&same(coverage.arm_b_page_ids,b)&&
      coverage.arm_b_utf8_bytes===bBytes&&coverage.native_positions_examined===examined&&
      same(coverage.skipped_blank_page_ids,blank)&&coverage.stop_reason===stop&&coverage.a_exact_prefix_preserved===true,
      'closed R union must preserve exact old A and native first16 B stopping before overflow');
    for(const id of b)if(!selected.includes(id)){selected.push(id);used+=byId.get(id).utf8_bytes;}
    check(selected.length<=32&&used<=128000,'R union exceeds unchanged per-arm whole-page bounds');
  }
  check(same(selected,schedule.selected_page_ids)&&same([...pages.keys()],selected)&&schedule.selected_pages===selected.length&&
    schedule.selected_utf8_bytes===used,'protected source whole-page selection differs');
  const held=original.filter(id=>!selected.includes(id)).map(id=>({page_id:id,source_sha256:byId.get(id).page_sha256,
    reason:union?'OUTSIDE_DECLARED_UNION_ARMS':selected.length>=pageLimit?'DECLARED_SOURCE_PAGE_BUDGET':'WHOLE_PAGE_BYTE_BUDGET_NO_TRUNCATION',status:'UNPROCESSED'}));
  check(same(held,schedule.unprocessed_pages),'omitted source pages/reasons changed');return true;
}

// planning_v6.sentences: only ASCII word endings can reach abbreviation lookup.
// Exact ASCII tokenizer-dot rules plus rank abbreviations, not entity hints.
export const FOCAL_DOT_RULES=Object.freeze([
  '._.','10a.m.','10p.m.','11a.m.','11p.m.','12a.m.','12p.m.','1a.m.','1p.m.','2a.m.','2p.m.','3a.m.','3p.m.','4a.m.','4p.m.','5a.m.','5p.m.','6a.m.','6p.m.','7a.m.','7p.m.','8a.m.','8p.m.','9a.m.','9p.m.',
  'a.','a.m.','adm.','ak.','ala.','apr.','ariz.','ark.','aug.','b.','brig.','bros.','c.','calif.','capt.','cdr.','cmdr.','co.','col.','colo.','conn.','corp.','cpl.','d.','d.c.','dec.','del.','dr.','e.','e.g.','f.','feb.','fla.','g.','ga.','gen.','gov.','h.','i.','i.e.','ia.','id.','ill.','inc.','ind.','j.','jan.','jr.','jul.','jun.','k.','kan.','kans.','ky.','l.','la.','lt.','ltd.','m.','maj.','mar.','mass.','md.','messrs.','mich.','minn.','miss.','mo.','mont.','mr.','mrs.','ms.','mt.','n.','n.c.','n.d.','n.h.','n.j.','n.m.','n.y.','neb.','nebr.','nev.','nov.','o.','oct.','okla.','ore.','p.','p.m.','pa.','ph.d.','prof.','q.','r.','rep.','rev.','s.','s.c.','sen.','sep.','sept.','sgt.','st.','t.','tenn.','u.','v.','v.s.','va.','vs.','w.','wash.','wis.','x.','y.','z.'
]);
const focalAbbreviations=new Set(FOCAL_DOT_RULES);
const pythonSpace='[\\u0009-\\u000d\\u001c-\\u0020\\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const isPythonSpace=new RegExp('^'+pythonSpace+'$','u');
// Python 3.11 Unicode 14 Nd ranges: do not inherit newer browser Unicode digits.
const pythonDigitRanges=[[0x30,0x39],[0x660,0x669],[0x6f0,0x6f9],[0x7c0,0x7c9],[0x966,0x96f],[0x9e6,0x9ef],[0xa66,0xa6f],[0xae6,0xaef],[0xb66,0xb6f],[0xbe6,0xbef],[0xc66,0xc6f],[0xce6,0xcef],[0xd66,0xd6f],[0xde6,0xdef],[0xe50,0xe59],[0xed0,0xed9],[0xf20,0xf29],[0x1040,0x1049],[0x1090,0x1099],[0x17e0,0x17e9],[0x1810,0x1819],[0x1946,0x194f],[0x19d0,0x19d9],[0x1a80,0x1a89],[0x1a90,0x1a99],[0x1b50,0x1b59],[0x1bb0,0x1bb9],[0x1c40,0x1c49],[0x1c50,0x1c59],[0xa620,0xa629],[0xa8d0,0xa8d9],[0xa900,0xa909],[0xa9d0,0xa9d9],[0xa9f0,0xa9f9],[0xaa50,0xaa59],[0xabf0,0xabf9],[0xff10,0xff19],[0x104a0,0x104a9],[0x10d30,0x10d39],[0x11066,0x1106f],[0x110f0,0x110f9],[0x11136,0x1113f],[0x111d0,0x111d9],[0x112f0,0x112f9],[0x11450,0x11459],[0x114d0,0x114d9],[0x11650,0x11659],[0x116c0,0x116c9],[0x11730,0x11739],[0x118e0,0x118e9],[0x11950,0x11959],[0x11c50,0x11c59],[0x11d50,0x11d59],[0x11da0,0x11da9],[0x16a60,0x16a69],[0x16ac0,0x16ac9],[0x16b50,0x16b59],[0x1d7ce,0x1d7ff],[0x1e140,0x1e149],[0x1e2f0,0x1e2f9],[0x1e950,0x1e959],[0x1fbf0,0x1fbf9]];
const pythonDigit='['+pythonDigitRanges.map(([a,b])=>'\\u{'+a.toString(16)+'}-\\u{'+b.toString(16)+'}').join('')+']';
const producerSection=new RegExp('^[ \\t]*[-*]{1,3}[ \\t]*(?:[A-Z]|'+pythonDigit+'+)[.)](?=[ \\t]|$)','u');
const pythonInsensitive=word=>Array.from(word).map(c=>c==='I'?'[Ii\\u0130\\u0131]':c==='S'?'[Ss\\u017f]':c==='K'?'[Kk\\u212a]':/[A-Z]/.test(c)?'['+c+c.toLowerCase()+']':c).join('');
const producerMask=new RegExp('\\[\\['+pythonInsensitive('REDACTION_SLOT')+':[^\\]]+\\]\\]|\\[(?:'+pythonInsensitive('REDACTION')+'(?:[ _]'+pythonDigit+'+)?|'+['REDACTED','STILL REDACTED','MASKED','MASK'].map(pythonInsensitive).join('|')+')\\]','gu');

export function producerQuerySentences(text) {
  check(typeof text==='string','literal query text required');
  const chars=Array.from(text),cuts=new Set([0,chars.length]),point=offset=>Array.from(text.slice(0,offset)).length;
  let lineStart=0;
  for(const line of text.split('\n')){
    const marker=producerSection.exec(line);
    if(marker){cuts.add(lineStart);cuts.add(lineStart+Array.from(marker[0]).length);}
    lineStart+=Array.from(line).length+1;
  }
  const endings=new RegExp('[.!?]+["\')\\]]*(?='+pythonSpace+'|$)|\\n[ \\t\\r]*\\n','gu');
  for(const match of text.matchAll(endings)){
    const start=point(match.index),end=point(match.index+match[0].length);
    if(match[0].startsWith('\n')){cuts.add(start);cuts.add(end);continue;}
    if(match[0].startsWith('.')){
      const word=/[A-Za-z.]+\.$/.exec(text.slice(0,match.index+1))?.[0];
      if(word&&(/^(?:[A-Za-z]\.)+$/.test(word)||focalAbbreviations.has(word.toLowerCase())))continue;
    }
    cuts.add(end);
  }
  const ordered=[...cuts].sort((a,b)=>a-b),spans=[];
  for(let i=1;i<ordered.length;i++){
    let start=ordered[i-1],end=ordered[i];
    while(start<end&&isPythonSpace.test(chars[start]))start++;
    while(end>start&&isPythonSpace.test(chars[end-1]))end--;
    if(end>start)spans.push({start,end,text:chars.slice(start,end).join('')});
  }
  return spans;
}

export function producerFocalText(caseInfo) {
  const query=caseInfo?.query,marker=caseInfo?.focal_marker;
  check(typeof query==='string'&&typeof marker==='string'&&marker&&query.split(marker).length===2,'unique bound focal marker required');
  const at=Array.from(query.slice(0,query.indexOf(marker))).length;
  const sentence=producerQuerySentences(query).find(span=>span.start<=at&&at<span.end)?.text??query;
  return sentence.replace(producerMask,' ');
}

const contextMask=new RegExp(producerMask.source,'u');
const protocolMask=new RegExp('\\[\\[(?:'+['REDACTION','MASK'].map(pythonInsensitive).join('|')+')|\\[(?:'+
  pythonInsensitive('REDACT')+'(?:'+['ED','ION'].map(pythonInsensitive).join('|')+')?|'+pythonInsensitive('MASKED')+')[^\\]]*\\]','u');
const contextOpaque=text=>contextMask.test(text)||protocolMask.test(text);
const contextInspectionScope=licenseSHA=>({version:'source-visible-context-inspection/1',authority:'QUALIFICATION_INSPECTION_ONLY',
  context_only_source_license_sha256:licenseSHA,source_context_incomplete:true,maximum_evidence_class:1,factual_support_certified:false});

// Raw replay of the producer's bounded context license, not a browser NLP or
// factual certificate. Only its exact qualification may retain opaque text.
export async function verifyLiveSourceContext(row,caseInfo,page,processingProfile) {
  const source=row.source,chars=Array.from(page?.text??''),quote=source?.quote,phrase=source?.phrase;
  const literal=(ref,lo=0,hi=chars.length)=>{
    check(exact(ref,['start','end','text'])&&Number.isSafeInteger(ref.start)&&Number.isSafeInteger(ref.end)&&
      lo<=ref.start&&ref.start<ref.end&&ref.end<=hi&&chars.slice(ref.start,ref.end).join('')===ref.text,'context raw span changed');
  };
  check(page&&source?.page_id===page.id&&source.document_id===page.document_id&&
    source.page_sha256===page.source_sha256&&await textSHA(page.text)===page.source_sha256,'context raw page/hash changed');
  literal(quote);literal(phrase,quote.start,quote.end);
  const before=chars.slice(0,quote.start).join(''),after=chars.slice(quote.end).join('');
  const a=before.lastIndexOf('\n\n'),b=after.indexOf('\n\n');
  const lo=a<0?0:Array.from(before.slice(0,a)).length+2,hi=b<0?chars.length:quote.end+Array.from(after.slice(0,b)).length;
  const parent={start:lo,end:hi,text:chars.slice(lo,hi).join('')};
  check(same(source.qualification,parent),'context whole raw paragraph was cropped or replaced');
  const incomplete=contextOpaque(parent.text),keys=['source_context_incomplete','context_only_source_license','source_context_evidence'];
  const local=Object.hasOwn(row,'source_local_derivation')||['source-visible-nominal-condition/1','source-visible-qualified-property/1'].includes(row.context_only_source_license?.version);
  if(local){
    check([PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(processingProfile),'literal context family requires explicit profile14/15');
    return verifyLocalSourceContext(row,caseInfo,page,parent,incomplete,producerQuerySentences);
  }
  if(!incomplete){check(keys.every(key=>!Object.hasOwn(row,key)),'clean source has an incomplete-context claim');return null;}
  check(['shared-source-eight-pages/7',PROFILE8,PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(processingProfile)&&row.source_context_incomplete===true,'masked context requires an explicit licensed profile and true incomplete marker');
  check(!contextOpaque(quote.text)&&!contextOpaque(phrase.text)&&!contextOpaque(row.fill)&&!quote.text.includes('\n\n'),'context quote/phrase/fill must remain visible');
  const evidence=row.source_context_evidence,license=row.context_only_source_license;
  const property=[PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(processingProfile)&&license?.version==='source-visible-quote-property-context/2';
  check(exact(evidence,['proposal','proof','review'])&&exact(license,['version','case_sha256','reading_sha256','proposal_sha256',
    'proof_sha256','separate_review_sha256','page_id','document_id','page_sha256','quote_span','phrase_span','qualification_paragraph',
    'source_context_incomplete','actor_relation','maximum_evidence_class','authority','source_supported_fill_approved','native_certificate',
    'world_truth','event_join_authority','identity_authority','sha256',...(property?['query_visible_entity_anchors','literal_sentence_projection','owner_kind']:[])]),'closed context license/evidence required');
  const {proposal,proof,review}=evidence;
  check(exact(proposal,['proposal_id','fill','page_id','quote','source_phrase','transformation'])&&/^p[1-8]$/.test(proposal.proposal_id)&&
    proposal.page_id===page.id&&proposal.fill===row.fill&&proposal.fill===proposal.source_phrase&&proposal.quote===quote.text&&
    proposal.source_phrase===phrase.text&&same(proposal.transformation,row.transformation)&&
    exact(row.transformation,['kind','description'])&&row.transformation.kind==='UNCHANGED'&&typeof row.transformation.description==='string',
    'context original proposal/transformation was substituted');
  const uniqueAt=(text,part,start)=>{const at=text.indexOf(part);return part&&at>=0&&Array.from(text.slice(0,at)).length===start&&text.indexOf(part,at+1)<0;};
  check(uniqueAt(page.text,quote.text,quote.start)&&uniqueAt(quote.text,phrase.text,phrase.start-quote.start),'context quote/phrase must be exact unique including overlap');
  check(exact(proof,['quote_span','phrase_span','qualification_paragraph','source_context_incomplete','completed_input','completed_input_sha256',
    'raw_source_binding_validated','transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'])&&
    same(proof.quote_span,quote)&&same(proof.phrase_span,phrase)&&same(proof.qualification_paragraph,parent)&&proof.source_context_incomplete===true&&
    proof.completed_input===row.completed_input&&caseInfo.query.split(caseInfo.focal_marker).length===2&&
    row.completed_input===caseInfo.query.replace(caseInfo.focal_marker,row.fill)&&proof.completed_input_sha256===await textSHA(row.completed_input)&&
    proof.raw_source_binding_validated===true&&['transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'].every(key=>proof[key]===false),
    'context original literal proof/authority changed');
  check(exact(review,['proposal_id','decision','source_fidelity','category','grammar','context','unknown_mask_inferred','qualifications_preserved','reason'])&&
    same(review,row.contextual_proposal_review)&&review.proposal_id===proposal.proposal_id&&review.decision==='ACCEPT_CONTEXTUAL'&&
    review.source_fidelity==='FAITHFUL'&&review.category==='FITS'&&review.grammar==='FITS'&&review.context==='RELEVANT'&&
    review.unknown_mask_inferred===false&&review.qualifications_preserved===true&&typeof review.reason==='string','context separate review changed');
  check(license.version===(property?'source-visible-quote-property-context/2':'source-visible-quote-context/1')&&license.page_id===page.id&&license.document_id===page.document_id&&
    license.page_sha256===page.source_sha256&&same(license.quote_span,quote)&&same(license.phrase_span,phrase)&&same(license.qualification_paragraph,parent)&&
    license.source_context_incomplete===true&&license.maximum_evidence_class===1&&license.authority==='CONTEXTUAL_NOMINATION_ONLY'&&
    ['source_supported_fill_approved','native_certificate','world_truth','event_join_authority','identity_authority'].every(key=>license[key]===false),
    'context license cannot grant source/native/event/identity authority');
  for(const [key,value]of [['case_sha256',caseInfo],['reading_sha256',row.reading],['proposal_sha256',proposal],['proof_sha256',proof],['separate_review_sha256',review]])
    check(license[key]===await sha(asciiStable(value)),'context license dependency hash differs');
  check(row.id==='live_source_'+(await sha(asciiStable([row.reading.id,proposal,proof]))).slice(0,32),'context candidate/proposal/proof identity differs');
  check(license.sha256===await sha(asciiStable(Object.fromEntries(Object.entries(license).filter(([key])=>key!=='sha256')))),'context license seal differs');
  const units=producerQuerySentences(page.text).filter(unit=>quote.start<=unit.start&&unit.start<quote.end);
  check(units.length&&units[0].start===quote.start&&units.at(-1).end>=quote.end&&
    !chars.slice(quote.end,units.at(-1).end).join('').replace(/^[ \]]+|[ \]]+$/g,'')&&
    units.every(unit=>!contextOpaque(unit.text)),'context quote is not a complete visible raw sentence block');
  const actor=license.actor_relation;
  if(property){
    check(row.reading.outer_family==='adjectival'&&row.reading.function==='modifier'&&
      exact(actor,['rule','actor_head','property_span','source_dependencies_unchanged'])&&
      actor.rule==='VISIBLE_LITERAL_AMOD_PROPERTY'&&actor.source_dependencies_unchanged===true&&
      exact(actor.actor_head,['text','start','end','lemma'])&&typeof actor.actor_head.lemma==='string'&&actor.actor_head.lemma&&
      same(actor.property_span,phrase),'literal visible property of an explicit source actor required');
    literal({start:actor.actor_head.start,end:actor.actor_head.end,text:actor.actor_head.text},quote.start,quote.end);
    check(actor.actor_head.start>=phrase.end&&await verifyPropertyContextProjection(license,caseInfo,quote,phrase),
      'property context must retain its own visible query/source anchor, never a hidden owner');
  }else{
  check(exact(actor,['rule','actor_span','actor_head','recipient_span','predicate_span','noun_resource'])&&
    ['VISIBLE_EXPLICIT_SUBJECT','VISIBLE_PASSIVE_BY_AGENT','VISIBLE_PASSIVE_BY_AFTER_TO_RECIPIENT_NP'].includes(actor.rule)&&
    same(actor.actor_span,phrase)&&exact(actor.actor_head,['text','start','end','lemma'])&&typeof actor.actor_head.lemma==='string'&&actor.actor_head.lemma,
    'context actor relation changed');
  literal({start:actor.actor_head.start,end:actor.actor_head.end,text:actor.actor_head.text},phrase.start,phrase.end);
  literal(actor.predicate_span,quote.start,quote.end);
  if(actor.rule==='VISIBLE_EXPLICIT_SUBJECT')check(actor.recipient_span===null,'subject context has an extra recipient');
  else{
    const prior=chars.slice(quote.start,phrase.start).join('');
    check(/\bby\s+$/i.test(prior)&&actor.predicate_span.end<=phrase.start,'context passive by-agent span changed');
    if(actor.rule==='VISIBLE_PASSIVE_BY_AFTER_TO_RECIPIENT_NP'){
      literal(actor.recipient_span,actor.predicate_span.end,phrase.start);
      check(/\bto\s+$/i.test(chars.slice(quote.start,actor.recipient_span.start).join(''))&&
        /^\s+by\s+$/i.test(chars.slice(actor.recipient_span.end,phrase.start).join('')),'context to-recipient/by-agent locality changed');
    }else check(actor.recipient_span===null,'passive context has an unrelated recipient');
  }
  if(actor.noun_resource!==null)check(exact(actor.noun_resource,['resource','availability','proper_name_lookups_permitted','ancestry','version','nltk_version','sha256'])&&
    actor.noun_resource.resource==='WordNet'&&actor.noun_resource.availability==='AVAILABLE'&&actor.noun_resource.proper_name_lookups_permitted===false&&
    actor.noun_resource.ancestry==='ALL_HYPERNYM_PATHS'&&typeof actor.noun_resource.version==='string'&&typeof actor.noun_resource.nltk_version==='string'&&HASH.test(actor.noun_resource.sha256),
    'context actor noun-resource commitment changed');
  }
  check(row.evidence_class===1&&row.source_supported_fill_approved===false&&row.source_focal_class==='INFERENTIAL_CONTEXT'&&
    row.raw_focal_assessment?.assessment?.decision==='INFERENTIAL_CONTEXT','incomplete context cannot gain direct/conflict authority');
  return license;
}

export async function verifyLiveRankingComponents(row,caseInfo,context=verifiedContextRows.get(row)) {
  const card=row.ranking_components,role=row.role_compatibility,focal=row.raw_focal_assessment,source=row.source;
  const card3=bankProfile(context?.processingProfile);
  const licensed=row.source_context_incomplete===true||Object.hasOwn(row,'context_only_source_license')||Object.hasOwn(card??{},'evidence_class_ceiling');
  if(licensed)check(context&&await verifyLiveSourceContext(row,caseInfo,context.page,context.processingProfile),'R context card lacks replayed raw source');
  const review=row.focal_semantic_review;
  const commonReview=['roles_time_qualifications_preserved','citations_exact','no_private_event_or_cross_document_join'].every(key=>review?.[key]===true);
  const acceptedReview=review?.observed_material_conflict===false&&commonReview&&(row.evidence_class===2?
    review.decision==='ACCEPT_SOURCE_ASCRIPTION'&&review.complete_inserted_contribution===true&&review.correct_focal_scope===true&&review.same_owner_issue_bound===true:
    row.evidence_class===1&&review.decision==='ACCEPT_CONTEXTUAL'&&focal?.semantic_review_required===false&&
      ['context_source_fidelity','reading_compatible','topic_or_episode_relevant'].every(key=>review[key]===true)&&
      Object.values(focal?.assessment?.facets||{}).every(facet=>facet.status!=='CONFLICTING')||
    card3&&row.evidence_class===0&&row.open_context_approved===true&&focal?.assessment?.decision==='OPEN_CONTEXTUAL_OPTION'&&
      focal.semantic_review_required===false&&review.decision==='ACCEPT_OPEN_CONTEXTUAL'&&review.complete_inserted_contribution===false&&
      ['context_source_fidelity','reading_compatible','topic_or_episode_relevant'].every(key=>review[key]===true)&&
      Object.values(focal.assessment.facets).every(facet=>facet.status!=='CONFLICTING'));
  check(exact(card,['version','evidence_class','alignment','fill_source_lexical','focal_context_lexical','role_factor',
    'source_alignment_index','priority_index','formula','source_page_sha256','own_qualification_sha256',
    'focal_query_sha256','source_class_not_native_tier','calibrated_probability','missing_information_is_not_opposition',
    ...(licensed?['evidence_class_ceiling','incomplete_source_context']:[]),...(card3?['open_context_approved']:[])])&&
    card.version===(card3?'source-r-evidence-fit/3':'source-r-evidence-fit/2')&&card.formula===RANKING_FORMULA_V2&&row.score_formula===card.formula,
    'closed R ranking card/formula required');
  if(licensed)check(card.evidence_class_ceiling===1&&card.incomplete_source_context===([PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(context.processingProfile)&&row.source_local_derivation?row.source_context_incomplete:true)&&card.evidence_class===1,'R context score ceiling changed');
  check(card.source_class_not_native_tier===true&&card.calibrated_probability===false&&card.missing_information_is_not_opposition===true&&
    card.source_page_sha256===source.page_sha256&&card.own_qualification_sha256===await textSHA(source.qualification.text)&&HASH.test(card.focal_query_sha256),
    'R ranking source/qualification binding differs');
  check(exact(role,['state','query_role_quote','source_anchor_ids','reason','verified','hard_exclusion','contradiction_certified','own_source_page_id'])&&
    ['FITS','WEAKENS','UNRESOLVED'].includes(role.state)&&typeof role.verified==='boolean'&&typeof role.reason==='string'&&
    role.hard_exclusion===false&&role.contradiction_certified===false&&role.own_source_page_id===source.page_id&&
    Array.isArray(role.source_anchor_ids)&&unique(role.source_anchor_ids),'R role binding/authority differs');
  if(role.state==='UNRESOLVED')check(role.query_role_quote===null&&role.source_anchor_ids.length===0,'unresolved R role has asserted anchors');
  else {
    const quote=role.query_role_quote,at=typeof quote==='string'?caseInfo.query.indexOf(quote):-1;
    const own=new Set(array(focal?.bound_source_anchors).map(anchor=>anchor.id));
    check(quote&&at>=0&&caseInfo.query.indexOf(quote,at+1)<0&&role.source_anchor_ids.length>0&&role.source_anchor_ids.every(id=>own.has(id))&&
      ['actor','issue'].every(key=>focal?.assessment?.facets?.[key]?.status==='MATCHED'),'R role lacks exact query/own actor/issue anchors');
  }
  if(role.verified){
    const first=row.focal_assessment_receipt,second=row.focal_review_receipt;
    check(acceptedReview&&review.role_compatibility_verified===true&&
      first&&second&&first.call_id!==second.call_id&&first.request_ref?.sha256!==second.request_ref?.sha256,
      'R role factor lacks independent accepted review');
  }
  const factor=role.verified&&role.state==='WEAKENS'?.5:1;
  check(!(row.evidence_class===2&&role.state==='WEAKENS')&&[0,1,2].includes(row.evidence_class)&&
    card.evidence_class===row.evidence_class&&unit(card.alignment)&&unit(card.fill_source_lexical)&&unit(card.focal_context_lexical)&&
    near(card.alignment,row.alignment)&&near(card.role_factor,factor)&&
    near(row.local_lexical_fit,.5*card.fill_source_lexical+.5*card.focal_context_lexical),'R lexical blend/class/role factor differs');
  if(row.evidence_class>0||card3){
    check(acceptedReview,
      'R displayed class lacks accepted focal review');
  }
  const index=['HOLD','NOINFO','REJECTED_ROW'].includes(row.source_focal_class)?0:(.75*card.alignment+.25*row.local_lexical_fit)*factor;
  check(near(card.source_alignment_index,index)&&near(row.source_alignment_index,index)&&
    near(card.priority_index,(row.evidence_class+.99*index)/3)&&near(row.priority_index,card.priority_index),'R ranking arithmetic differs');
  check(card.focal_query_sha256===await textSHA(producerFocalText(caseInfo)),'R focal sentence hash differs');
  return true;
}

function sourceAdmission(scope,native,request,shared){
  if(!shared||['live_before_with_earlier_origin','live_through_with_earlier_origin'].includes(scope?.source_view_policy?.id))
    return verifyLiveSourcePolicy(scope,native,request);
  const policy=savedSourcePolicy(scope?.source_view_policy);
  check(['strict_prior','source_day_inclusive','later_release_inclusive'].includes(policy.id)&&
    same(policy,native.configuration?.source_view_policy)&&same(policy,native.result?.source_view_policy),'closed native saved source policy required');
  check(scope.origin_is_analyst_declared===false&&!/^live-analyst-origin:/.test(request.excluded_origin),
    'saved policy requires source-bound fresh batch scope, not analyst Live metadata');
  const later=policy.id==='later_release_inclusive',inclusive=policy.date_relation==='<=';
  check(!later||request.corpus==='cib','later source policy is CIB only');
  const excluded=request.corpus==='cib'&&policy.id!=='strict_prior'?null:request.excluded_origin;
  check(scope.excluded_whole_origin===excluded&&scope.origin_document===request.excluded_origin,
    'saved source origin/exclusion changed');
  if(scope.document_exclusion!==undefined)check(scope.document_exclusion===excluded,'document exclusion differs');
  if(scope.release_visibility!==undefined)check(same(scope.release_visibility,later?['later']:['earlier','both']),'declared release visibility differs');
  return {current:true,inclusive,later,excludeOrigin:excluded!==null};
}
// Python's fixed-four-decimal formatter rounds exact binary ties to even.
function fixed4(value) {
  check(typeof value==='number'&&Number.isFinite(value),'finite fixed-decimal value required');
  const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,Math.abs(value));
  const bits=view.getBigUint64(0),exponent=Number(bits>>52n&2047n),fraction=bits&((1n<<52n)-1n);
  let numerator=(exponent?fraction+(1n<<52n):fraction)*10000n,power=(exponent||1)-1075,rounded;
  if(power>=0)rounded=numerator<<BigInt(power);else{const denominator=1n<<BigInt(-power),whole=numerator/denominator,remainder=numerator%denominator;rounded=whole+(remainder*2n>denominator||remainder*2n===denominator&&whole%2n===1n?1n:0n);}
  return (value<0||Object.is(value,-0)?'-':'')+(rounded/10000n)+'.'+String(rounded%10000n).padStart(4,'0');
}
const safeRef = value => object(value) && typeof value.path === 'string' && !value.path.startsWith('/') && !/[\\:?\x00-\x20]/.test(value.path) && value.path.split('/').every(p => p && p !== '.' && p !== '..') && HASH.test(value.sha256);
const day = value => typeof value === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

// Raw token authority preserves Python float/int spelling, Unicode key order and
// self-seals. Parsed JavaScript numbers alone cannot prove these commitments.
function rawTree(text) {
  let position = 0, nodes = 0;
  const integerCoordinates=new Set(['span','head_span','source_span','standalone_span','inserted_span']);
  const compare = (a, b) => {
    const x = Array.from(a), y = Array.from(b);
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i].codePointAt(0) - y[i].codePointAt(0);
    return x.length - y.length;
  };
  const float = value => {
    if (value === 0) return Object.is(value, -0) ? '-0.0' : '0.0';
    const sign = value < 0 ? '-' : '', parts = Math.abs(value).toString().split('e'), dot = parts[0].indexOf('.');
    let point = (dot < 0 ? parts[0].length : dot) + Number(parts[1] || 0), digits = parts[0].replace('.', '');
    while (digits[0] === '0') { digits = digits.slice(1); point--; }
    digits = digits.replace(/0+$/, '');
    const exponent = point - 1;
    if (exponent < -4 || exponent >= 16) return sign + digits[0] + (digits.length > 1 ? '.' + digits.slice(1) : '') + 'e' + (exponent < 0 ? '-' : '+') + String(Math.abs(exponent)).padStart(2, '0');
    if (point <= 0) return sign + '0.' + '0'.repeat(-point) + digits;
    if (point >= digits.length) return sign + digits + '0'.repeat(point - digits.length) + '.0';
    return sign + digits.slice(0, point) + '.' + digits.slice(point);
  };
  const string = () => {
    const start = position++;
    while (position < text.length) {
      const c = text[position++];
      if (c === '\\') { position++; continue; }
      if (c === '"') {
        const raw = text.slice(start, position), value = JSON.parse(raw);
        check(ascii(value) === raw, 'noncanonical JSON string'); return value;
      }
    }
    check(false, 'unterminated JSON string');
  };
  const parse = (depth, integerArray=false) => {
    check(depth <= 100 && ++nodes <= 2000000, 'JSON structural bound');
    const start = position, char = text[position];
    if (char === '{' || char === '[') {
      const map = new Map(), entries = [], close = char === '{' ? '}' : ']'; position++;
      let previous;
      if (text[position] !== close) for (let i = 0;; i++) {
        const keyStart = position; let key = i;
        if (char === '{') {
          check(text[position] === '"', 'JSON key required'); key = string();
          check(!map.has(key) && (previous === undefined || compare(previous, key) < 0), 'duplicate or unordered JSON keys'); previous = key;
          check(text[position++] === ':', 'JSON colon required');
        }
        const child = parse(depth + 1, char==='{'&&integerCoordinates.has(key));
        if(INTEGER_FIELDS.has(key)&&/[-0-9]/.test(text[child.start]))check(/^-?(?:0|[1-9]\d*)$/.test(text.slice(child.start,child.end)),'integer metadata cannot be a float token');
        if(char==='['&&integerArray)check(/^(?:0|[1-9]\d*)$/.test(text.slice(child.start,child.end)),
          'integer coordinate arrays cannot contain float or non-integer tokens');
        map.set(key, child); entries.push({key, keyStart, child});
        if (text[position] === close) break;
        check(text[position++] === ',', 'JSON separator required');
      }
      check(text[position++] === close, 'JSON closing delimiter required');
      return {start, end: position, map, entries};
    }
    if (char === '"') string();
    else {
      while (position < text.length && !/[\],}]/.test(text[position])) position++;
      const token = text.slice(start, position);
      check(/^(?:null|true|false|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?)$/.test(token), 'invalid JSON token');
      if (!['null', 'true', 'false'].includes(token)) {
        const value = Number(token), integer = !/[.e]/.test(token);
        check(Number.isFinite(value) && (integer ? Number.isSafeInteger(value) && token !== '-0' : float(value) === token), 'noncanonical or unsafe JSON number');
      }
    }
    return {start, end: position};
  };
  const root = parse(0); check(root.map && position === text.length, 'one canonical JSON object required');
  return {value: JSON.parse(text), at: path => path.reduce((item, key) => { check(item?.map?.has(key), 'missing sealed field'); return item.map.get(key); }, root),
    raw: path => { const item = path.reduce((n, key) => n?.map?.get(key), root); check(item, 'missing raw field'); return text.slice(item.start, item.end); },
    without: (path, key) => '{' + path.reduce((n, k) => n?.map?.get(k), root).entries.filter(item => item.key !== key).map(item => text.slice(item.keyStart, item.child.end)).join(',') + '}'};
}

async function canonicalBytes(wire) {
  if (wire instanceof Uint8Array) { check(wire.length > 0 && wire.length <= 64 * 1024 ** 2, 'decoded byte bound'); return wire; }
  check(wire?.version === 'matryoshka-live-packed/1', 'original canonical bytes or packed wire required');
  await transport.unpackLiveResult(wire); // Existing codec owns compression and component guards.
  const binary = atob(wire.payload), compressed = Uint8Array.from(binary, c => c.charCodeAt(0));
  const raw = new Uint8Array(wire.decoded_bytes), reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let length = 0;
  try { for (;;) { const {done, value} = await reader.read(); if (done) break; check(length + value.length <= raw.length, 'decoded bound exceeded'); raw.set(value, length); length += value.length; } }
  finally { reader.releaseLock(); }
  check(length === raw.length && await sha(raw) === wire.decoded_sha256, 'decoded wire hash differs'); return raw;
}

function bound(value) {
  const handle = handles.has(value) ? value : envelopes.get(value), state = handle && handles.get(handle);
  check(state && !state.signal?.aborted && state.snapshot === JSON.stringify(state.envelope) && state.assertCurrent?.() !== false, 'verify the exact current Live envelope first');
  return {handle, ...state};
}

export async function verifyLiveSourceMethod(envelope, {wire, signal, assertCurrent} = {}) {
  check(!signal?.aborted && assertCurrent?.() !== false, 'cancelled selection');
  wire ??= transport.liveResultWire?.(envelope);
  check(wire, 'original transport wire is required for Python numeric seals');
  const before = JSON.stringify(envelope), bytes = await canonicalBytes(wire);
  check(!signal?.aborted && before === JSON.stringify(envelope), 'envelope changed during decoding');
  check(!bytes.some(byte => byte > 127), 'canonical ASCII wire required');
  const tree = rawTree(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  check(same(tree.value, envelope), 'wire and envelope differ');
  const value = tree.value, {native, condition, receipt, request, source_scope: scope} = value, method = condition?.source_method, view = method?.view;
  check(value.version === 'matryoshka-live-result/1' && RUN.test(value.run_id) && value.execution_kind === 'live', 'Live identity required');
  check(native?.version === INTAKE && condition?.version === 'private-live-source-intake-condition/1' && method?.version === LIVE_SOURCE_METHOD && view?.version === VIEW, 'exact source method versions required');
  const c = native.public_case, mp = ['condition', 'source_method'];
  check(exact(c, ['case_id', 'task', 'corpus', 'query', 'date', 'document_id', 'focal_marker']) && ['mosaic', 'hypothesis', 'redaction'].includes(c.task) && ['cib', 'iran', 'vietnam'].includes(c.corpus) && typeof c.case_id === 'string' && c.case_id && typeof c.query === 'string' && day(c.date), 'exact public case required');
  check(['case_id','task','corpus','query','date','document_id'].every(key=>typeof c[key]==='string')&&c.query.trim()&&new TextEncoder().encode(c.query).length<=2000&&!transport.credentialLike(c.query),'bounded credential-free public query required');
  check(c.task==='redaction'?typeof c.focal_marker==='string'&&/^\[\[REDACTION_SLOT:[A-Za-z0-9_-]{1,64}\]\]$|^\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]$/i.test(c.focal_marker)&&c.query.split(c.focal_marker).length===2:(c.focal_marker===null||c.focal_marker==='')&&!opaque.test(c.query),'unique R focal marker or complete M/H clause required');
  check(exact(request, ['task', 'corpus', 'query', 'as_of', 'excluded_origin', 'focal_marker']) && ['task', 'corpus', 'query', 'focal_marker'].every(key => request[key] === c[key]) && request.as_of === c.date && request.excluded_origin === c.document_id, 'request/case mismatch');
  const querySHA = await textSHA(c.query), nativeSHA = await sha(tree.raw(['native']));
  check(same(c, condition.case) && same(c, method.public_case) && same(c, view.case) && same(native.case, {...c, task: c.task === 'mosaic' ? 'reconstruction' : c.task}), 'case projection changed');
  check(await sha(tree.raw(['native', 'result'])) === native.native_checksum && [condition.native_checksum, method.native_checksum, view.native_checksum].every(x => x === native.native_checksum) && method.native_record_sha256 === nativeSHA && condition.native_record_sha256 === nativeSHA, 'native checksum/record changed');
  check(method.sha256 === await sha(tree.without(mp, 'sha256')) && method.pipeline_sha256 === await sha(tree.raw([...mp, 'pipeline'])) && view.pipeline_sha256 === method.pipeline_sha256, 'source method/pipeline seal differs');
  check([native.query_sha256, native.result.query_sha256, native.plan.query_sha256, method.query_sha256, view.query_sha256].every(hash => hash === querySHA), 'query hash differs');
  check(native.result.provided_plan_sha256 === await sha(tree.raw(['native', 'plan'])) && same(native.plan, condition.plan) && same(native.result, condition.result), 'intake plan/result projection changed');
  check(native.query_only_inference === true && native.answers_read === false && native.grades_read === false && native.source_pipeline_required === true && native.native_decisions_executed === false && condition.native_decisions_executed === false && receipt.native_decisions_executed === false && native.plan.query_only === true && native.plan.corpus_read === false && native.plan.hidden_answers_read === false, 'query-only intake flags changed');
  check(native.result.status === 'SOURCE_INTAKE_ONLY_NOT_A_NATIVE_VERDICT' && same(native.result.atoms, []) && same(native.result.readings, []) && native.result.api_calls === 0 && value.analyst_digest?.available === false && value.analyst_digest?.used_for_inference === false, 'intake is not a task verdict or digest');
  const emptyPool=method.source_pages?.length===0&&['NO_ELIGIBLE_INSPECTED_SOURCES','SOURCE_BUDGET_HOLD_UNPROCESSED'].includes(method.status);
  check(method.no_answer_or_grade_inputs === true && method.no_native_verdict_upgrade === true && (method.world_truth_certified === false||emptyPool&&method.world_truth_certified===undefined) && (method.native_history_modified === false || emptyPool && method.native_history_modified === undefined) && view.native_method === false && view.world_truth_certified === false && receipt.no_answer_or_grade_inputs === true && receipt.no_chain_of_thought === true, 'source authority/funding flags changed');
  verifyLiveCapBinding(receipt,method);
  const settings=method.pipeline?.settings,profile8=bankProfile(settings?.processing_profile_version),
    profile9=reviewBankProfile(settings?.processing_profile_version),
    profile10=settings?.processing_profile_version===PROFILE10,
    profile11=settings?.processing_profile_version===PROFILE11,
    profile12=settings?.processing_profile_version===PROFILE12,
    profile13=[PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile14=[PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile20=settings?.processing_profile_version===PROFILE20,
    profile19=[PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile18=[PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile17=[PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile16=[PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    profile15=[PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings?.processing_profile_version),
    contextProfile=profile8||settings?.processing_profile_version==='shared-source-eight-pages/7',
    rankingV2=contextProfile||settings?.processing_profile_version==='shared-source-eight-pages/6',
    uniformReview=rankingV2||settings?.processing_profile_version==='shared-source-eight-pages/5',
    minimumEarmarks=uniformReview||settings?.processing_profile_version==='shared-source-eight-pages/4',
    metadataProjection=minimumEarmarks||settings?.processing_profile_version==='shared-source-eight-pages/3',
    currentReadings=metadataProjection||settings?.processing_profile_version==='shared-source-eight-pages/2',
    shared=currentReadings||settings?.processing_profile_version==='shared-source-eight-pages/1';
  const admission = sourceAdmission(scope, native, request, shared);
  check(admission.current && scope.corpus === c.corpus && scope.full_documents_supplied === false && scope.supplied_pages_scope === 'INSPECTED_REFERENCED_PAGES_ONLY' && (admission.inclusive ? scope.on_or_before === c.date && scope.strict_before === undefined : scope.strict_before === c.date && scope.on_or_before === undefined), 'closed ordinary source scope required');
  check(same(method.source_view_policy, scope.source_view_policy) && same(view.source_view_policy, scope.source_view_policy) && same(native.retrieval?.source_view_policy, scope.source_view_policy), 'source policy changed');
  const index=native.binding,resource=condition.resource_binding;
  check(safeRef(index)&&safeRef(condition.registry_ref)&&same(index,condition.index_ref)&&same(method.resource_binding,index)&&same(native.execution_context?.index_ref,index)&&same(native.execution_context?.registry_ref,condition.registry_ref)&&resource?.corpus===c.corpus&&index.corpus===c.corpus&&HASH.test(index.registry_sha256)&&HASH.test(index.source_binding_sha256)&&index.source_binding_sha256===await sha(tree.raw(['condition','resource_binding']))&&index.source_status===resource.status&&safeRef(index.native_index_ref)&&index.native_index_ref.sha256===index.sha256,'resource bindings changed');
  if(resource.status==='INCUMBENT_NOT_MIGRATED'){
    check(['iran','vietnam'].includes(c.corpus)&&index.resource_id===null&&index.path===index.native_index_ref.path&&same(index.native_index_ref,resource.incumbent_index_ref)&&same(resource.incumbent_binding,index.native_index_ref.binding)&&['corpus','graph_id','hierarchy_id','identity_policy'].every(key=>resource[key]===resource.incumbent_binding[key]),'incumbent registry/index descriptor differs');
  }else{
    const registry=resource.native_registry;
    check(resource.status==='CURRENT_NATIVE_RESOURCE_EXPLICIT'&&c.corpus==='cib'&&typeof resource.resource_id==='string'&&resource.resource_id&&index.resource_id===resource.resource_id&&index.native_index_ref.resource_id===resource.resource_id&&index.native_index_ref.path==='src-demo-day/'+index.path&&safeRef(index.native_index_ref.manifest)&&HASH.test(resource.native_registry_digest)&&index.native_index_ref.registry_digest===resource.native_registry_digest&&registry?.registry_digest===resource.native_registry_digest&&registry.resource_id===resource.resource_id&&['graph_id','hierarchy_id'].every(key=>resource[key]===registry[key]),'current native registry/index descriptor differs');
  }
  const inspectionBinding=freeze({resource_id:resource.resource_id||resource.graph_id,registry_sha256:index.registry_sha256,index_sha256:index.sha256,corpus:c.corpus,graph_id:resource.graph_id,hierarchy_id:resource.hierarchy_id,source_status:resource.status});
  check(same(condition.configuration, native.configuration) && same(receipt.configuration, native.configuration) && native.configuration.source_pipeline_version === LIVE_SOURCE_METHOD && receipt.source_pipeline_sha256 === method.pipeline_sha256 && receipt.source_pipeline_version === LIVE_SOURCE_METHOD && receipt.selected_method === method.method_family, 'selected method/configuration differs');
  check(native.configuration.source_pipeline_sha256===method.pipeline_sha256,'intake source pipeline hash differs from executed pipeline');
  check(condition.config==='llm_readings'&&condition.current_resource_execution===true&&native.configuration.legacy_constructor_executed===false&&native.configuration.legacy_matcher_executed===false&&native.configuration.terminal_ranking===null&&method.fixed_model_outputs_deterministic===true&&method.uncached_model_outputs_bit_reproducible===false&&method.partial_source_search===true,'source method cannot be an old matcher or bit-reproducibility claim');
  check(method.pipeline?.version === LIVE_SOURCE_METHOD && method.pipeline.engines?.version === 'private-live-source-runtime/1' && Array.isArray(method.pipeline.engines.files) && method.pipeline.engines.files.length > 0 && method.pipeline.engines.files.every(safeRef) && unique(method.pipeline.engines.files.map(ref => ref.path)), 'actual engine code pins required');
  check(same(settings, receipt.source_check_budgets) && same(settings, native.configuration.source_check_budgets) &&
    (shared?profile8?['baseline','focal_50'].includes(settings.r_source_scheduler)&&same(settings,{...(profile20?SHARED_SETTINGS_V20:profile19?SHARED_SETTINGS_V19:profile18?SHARED_SETTINGS_V18:profile17?SHARED_SETTINGS_V17:profile16?SHARED_SETTINGS_V16:profile15?SHARED_SETTINGS_V15:profile14?SHARED_SETTINGS_V14:profile13?SHARED_SETTINGS_V13:profile12?SHARED_SETTINGS_V12:profile11?SHARED_SETTINGS_V11:profile10?SHARED_SETTINGS_V10:profile9?SHARED_SETTINGS_V9:SHARED_SETTINGS_V8),r_source_scheduler:settings.r_source_scheduler}):same(settings,contextProfile?SHARED_SETTINGS_V7:rankingV2?SHARED_SETTINGS_V6:uniformReview?SHARED_SETTINGS_V5:minimumEarmarks?SHARED_SETTINGS_V4:metadataProjection?SHARED_SETTINGS_V3:currentReadings?SHARED_SETTINGS_V2:SHARED_SETTINGS):settings.processing_profile_version===undefined&&settings.model === 'gpt-6.1-sol' && settings.BM25_in_final_source_score === false && settings.truncation === false && settings.automatic_retries === 0 && count(settings.maximum_source_calls) && settings.maximum_source_calls > 0 && settings.maximum_source_calls <= 5 && count(settings.max_fills_per_reading) && settings.max_fills_per_reading > 0 && settings.max_fills_per_reading <= 5 && settings.maximum_readings === 1 && count(settings.maximum_required_atoms) && settings.maximum_required_atoms > 0 && settings.maximum_required_atoms <= 8 && settings.displayed_fills === 5 && settings.rank_formula==='(source_class+.99*(.75*alignment+.25*lexical))/3')&&count(method.source_call_attempts)&&method.source_call_attempts<=settings.maximum_source_calls, 'declared source budgets/method changed');
  if(contextProfile)check(method.pipeline.engines.files.some(ref=>ref.path.endsWith('/live/source_visible_context.py')),'profile7 source-context engine pin required');
  if(profile8)check(['source_schemas.py','source_schedule.py','source_redaction.py'].every(name=>method.pipeline.engines.files.some(ref=>ref.path.endsWith('/live/'+name))),'profile8 closed-protocol/scheduler code pins required');
  if(profile9)check(['source_grammar.py','source_proposal_reviews.py'].every(name=>method.pipeline.engines.files.some(ref=>ref.path.endsWith('/live/'+name))),'closed grammar/review code pins required');
  if(profile19)check(method.pipeline.engines.files.some(ref=>ref.path.endsWith('/live/source_core.py')),
    'minimal complete contribution guidance requires its declared code pin');
  if(profile13)check(Array.isArray(method.provider_receipts)&&unique(method.provider_receipts.map(p=>p.call_id))&&
    method.source_call_attempts>=method.provider_receipts.length,'profile13 logical call count cannot omit successful stage proofs');
  check(same(receipt.retrieval, {method: native.configuration.method, passage_budget: native.configuration.retrieval_passage_budget, document_budget: native.configuration.retrieval_document_budget}), 'retrieval budgets changed');
  const fields = {'native.json':'native', 'condition.json':'condition', 'trace.json':'trace', 'sources.json':'sources', 'document-pages.json':'document_pages', 'selected-evidence.json':'selected_evidence', 'receipt.json':'receipt', 'analyst-digest.json':'analyst_digest'};
  check(exact(value.artifacts, Object.keys(fields)), 'artifact inventory differs');
  for (const [filename, field] of Object.entries(fields)) {
    const ref = value.artifacts[filename], raw = tree.raw([field]);
    check(['jobs/' + value.run_id.slice(5) + '/' + filename,'jobs/' + value.run_id + '/' + filename].includes(ref.path) && HASH.test(ref.sha256) && ref.encoding === 'gzip+base64' && ref.decoded_sha256 === await sha(raw) && ref.decoded_bytes === raw.length && count(ref.wire_bytes) && ref.wire_bytes > 0 && ref.wire_bytes <= 24 * 1024 ** 2, 'artifact logical hash/size/path differs');
  }
  check(same(condition.native_checkpoint, {...value.artifacts['native.json'], path:'native.json'}), 'intake checkpoint differs');
  check(value.trace?.version === 'private-live-source-intake-trace/1' && same(value.trace.paths, []) && same(value.trace.steps, []) && same(value.trace.evidence_inventory, []) && same(value.selected_evidence, []), 'legacy trace cannot acquire source decisions');
  const ids = native.result.inspected_page_ids, pages = new Map();
  check(Array.isArray(ids) && ids.length <= 256 && unique(ids) && exact(value.sources, ids) && Array.isArray(method.source_pages) && method.source_pages.length === ids.length && same(method.source_pages.map(p => p.id), ids), 'all inspected full pages must be retained');
  check(method.method_family===(c.task==='redaction'?'SOURCE_REALIZED_REDACTION_V1':ids.length?(c.task==='hypothesis'?'REVIEWED_H_SOURCE_VIEWS_V5':'REVIEWED_M_SOURCE_ACCOUNTS_V3_V4'):'REVIEWED_SOURCE_ACCOUNTS'),'unknown selected source engine family');
  const allowedDay = date => day(date) && (admission.inclusive ? date <= c.date : date < c.date);
  const validatePage = async (page, provenance=false) => {
    check(page?.canonical_page_id===undefined||page.canonical_page_id===page.id,'canonical page alias differs');
    if(metadataProjection&&Object.hasOwn(page,'handling'))check(Array.isArray(page.handling)&&page.handling.every(item=>typeof item==='string'),'recorded handling metadata is malformed');
    check(object(page) && typeof page.id === 'string' && page.id && typeof page.document_id === 'string' && page.document_id && page.corpus === c.corpus && page.permitted === true && !isSuppliedSourcePage(page)&&
      (admission.later?page.visibility==='later'&&page.view==='later'&&page.native_page?.view==='later':
        ['earlier','both'].includes(page.visibility)&&!['later','later_only','secret'].includes(page.view)&&!['later','later_only','secret'].includes(page.native_page?.view)&&!['SECRET','TOPSECRET'].includes(String(page.classification||'').toUpperCase().replaceAll(' ',''))) && allowedDay(page.date) && typeof page.text === 'string' && page.text.trim() && (provenance||Array.from(page.text).length <= 24000) && await textSHA(page.text) === page.source_sha256, 'source page/date/hash/visibility changed');
    check(page.earlier_page==null||Number.isSafeInteger(page.earlier_page)&&page.earlier_page>0,'positive integer source page locator required');
    if(page.raw_text_sha256!==undefined)check(page.raw_text_sha256===await sha(new TextEncoder().encode(page.text)),'raw UTF8 source hash differs');
    check(c.corpus === 'cib' || page.classification === 'CONFIDENTIAL' && page.document_id !== c.document_id && !/\bNOFORN\b|\bNO\s+FOREIGN\s+DISSEM(?:INATION)?\b/i.test([page.text, ...array(page.handling)].join(' ')), 'cable whole-origin/classification/handling veto');
    if(admission.excludeOrigin)check(page.document_id!==c.document_id,'whole-origin source exclusion changed');
  };
  for (const page of method.source_pages) {
    await validatePage(page); const supplied = value.sources[page.id];
    check(Object.keys(supplied).every(key => same(supplied[key], page[key] ?? null)), 'envelope/source-method page differs'); pages.set(page.id, page);
  }
  if(metadataProjection){
    const presence=method.source_metadata_presence;
    check(Array.isArray(presence)&&presence.length===ids.length&&same(presence,view.source_metadata_presence),'full source metadata presence inventory required');
    presence.forEach((row,i)=>{const page=pages.get(ids[i]),recorded=Object.hasOwn(page,'handling');
      check(exact(row,['page_id','page_sha256','handling_recorded','transport_handling_defaulted','absence_is_not_clearance'])&&
        row.page_id===page.id&&row.page_sha256===page.source_sha256&&row.handling_recorded===recorded&&
        row.transport_handling_defaulted===(c.task==='redaction'&&!recorded)&&row.absence_is_not_clearance===true,
        'canonical handling absence/proposal projection record differs');
    });
  }
  if(settings.source_pool==='BOUNDED_RETRIEVAL_ORDER_COMPLETE_ELIGIBLE_PAGES'){
    const schedule=native.retrieval?.live_source_schedule,budget=method.processing_budget;
    const union=profile15&&c.task==='redaction',pageLimit=union?settings.r_source_page_budget:settings.source_page_budget,
      byteLimit=union?settings.r_source_full_text_utf8_budget:settings.source_full_text_utf8_budget;
    check(count(settings.source_page_budget)&&settings.source_page_budget>0&&settings.source_page_budget<=(profile13?16:shared?8:2)&&count(settings.source_full_text_utf8_budget)&&settings.source_full_text_utf8_budget>0&&settings.source_full_text_utf8_budget<=(profile13?64000:shared?32000:8000),'declared whole-page pool budgets required');
    check(schedule?.version===(union?'private-live-protected-source-schedule/3':profile13?'private-live-protected-source-schedule/2':'private-live-source-schedule/1')&&Array.isArray(schedule.original_page_ids)&&unique(schedule.original_page_ids)&&schedule.original_pages===schedule.original_page_ids.length&&same(schedule.selected_page_ids,ids)&&schedule.selected_pages===ids.length&&ids.length<=pageLimit&&schedule.page_budget===pageLimit&&schedule.full_text_utf8_budget===byteLimit&&schedule.raw_pages_clipped===false&&schedule.no_evidence_claim_for_unprocessed===true&&schedule.gold_or_saved_ranks_used===false,'bound source-pool schedule changed');
    const unprocessed=array(schedule.unprocessed_pages);check(unprocessed.every(p=>p.status==='UNPROCESSED'&&HASH.test(p.source_sha256))&&unique([...ids,...unprocessed.map(p=>p.page_id)])&&same([...ids,...unprocessed.map(p=>p.page_id)].sort(),[...schedule.original_page_ids].sort()),'every scheduled page needs exact-once accounting');
    if(profile8)await verifyLiveSourceSchedule(schedule,c,settings,pages);
    const bytes=[...pages.values()].reduce((sum,page)=>sum+new TextEncoder().encode(page.text).length,0);check(schedule.selected_utf8_bytes===bytes&&bytes<=byteLimit,'whole-page UTF8 budget changed');
    const unprocessedReadings=method.readings.filter(b=>['UNPROCESSED_READING_BUDGET','UNPROCESSED_SOURCE_BUDGET'].includes(b.status)).map(b=>b.reading.id);
    check(same(method.source_pool_scope,{...schedule,unprocessed_reading_ids:unprocessedReadings})&&same(view.source_pool_scope,method.source_pool_scope)&&same(view.processing_budget,budget),'view/source processing scope changed');
    const required=array(native.plan.atoms).filter(a=>a.required&&a.kind==='proposition').length;
    if(shared&&c.task!=='redaction')check(required>=1&&required<=8,'required fact matrix cannot be truncated');
    const batchPages=shared&&c.task!=='redaction'?(currentReadings?Math.min(2,Math.max(1,Math.floor(4/required))):Math.min(4,Math.floor(8/required))):0;
    const rStages=profile16?17:(rankingV2?4:2)*Math.min(profile8?4:3,array(native.plan.readings_packet?.readings).length)+(profile13?5:3);
    const mhStages=2*Math.ceil(ids.length/batchPages)+1;
    const modelStages=shared?(c.task==='redaction'?(profile8?Math.min(settings.maximum_source_calls,rStages):rStages):profile13?Math.min(17,mhStages):mhStages):c.task==='redaction'?5:3;
    const matrixRows=shared&&c.task!=='redaction'?required*Math.min(batchPages,ids.length):0;
    check(budget?.version===(profile17?'private-live-source-processing-budget/5':uniformReview?'private-live-source-processing-budget/4':minimumEarmarks?'private-live-source-processing-budget/3':metadataProjection?'private-live-source-processing-budget/2':'private-live-source-processing-budget/1')&&budget.task===c.task&&typeof budget.available_after_planning_usd==='number'&&Number.isFinite(budget.available_after_planning_usd)&&budget.available_after_planning_usd>=0&&budget.digest_earmark_usd===.07&&budget.digest_time_earmark_seconds===(profile20?75:25)&&budget.maximum_model_stages===modelStages&&method.source_call_attempts<=modelStages&&budget.digest_body_bytes_limit===(minimumEarmarks?65536:24576)&&budget.existing_job_and_shared_caps_unchanged===true&&budget.earmark_is_not_a_paid_ledger_reservation===true&&budget.full_completion_guaranteed===false,'declared source/digest processing budget differs');
    if(rankingV2)check(budget.incomplete_retry_policy==='ONE_KNOWN_BILLED_MAX_OUTPUT_INCOMPLETE_PER_STAGE_BUDGET_CHECKED'&&
      budget.maximum_provider_attempts_including_incomplete_retries===2*modelStages,'profile6 retry budget differs');
    if(minimumEarmarks)check(budget.digest_reservation_policy==='ACTUAL_RESERVATION_WITHIN_EXISTING_CAPS_MINIMUM_EARMARK_ONLY'&&
      budget.review_reservation_policy==='MINIMUM_EARMARK_FULL_ACTUAL_REVIEW_RESERVATION_REQUIRED'&&budget.review_completion_guaranteed===false&&
      (c.task==='redaction'?budget.review_minimum_earmark_usd===null:near(budget.review_minimum_earmark_usd,matrixRows<=4?.10:.172032)),
      'actual-reservation/minimum-earmark budget contract differs');
    if(metadataProjection)check(budget.source_timeout_policy===(profile17?'PER_CALL_MIN_180_REMAINING_MINUS_DIGEST':'PER_CALL_MIN_90_REMAINING_MINUS_DIGEST')&&budget.maximum_response_seconds===(profile17?180:90),'per-call timeout/digest headroom contract differs');
    if(shared){
      if(currentReadings)check(budget.review_body_bytes_limit===(c.task==='redaction'?null:uniformReview?260096:matrixRows<=4?65536:260096)&&budget.assessment_review_digest_preflight===(c.task!=='redaction'),'assessment/review/digest preflight differs');
      const output={live_r_proposal_v1:6144,live_r_proposal_review_v1:4096,live_r_focal_assessment_v1:16384,live_r_focal_review_v1:4096,
        live_m_assessment_v1:matrixRows<=4?8192:16384,live_m_review_v1:matrixRows<=4?8192:16384,
        live_h_assessment_v1:matrixRows<=4?8192:16384,live_h_review_v1:matrixRows<=4?8192:16384,live_selected_source_digest_v1:1024};
      check(budget.maximum_fact_page_rows===matrixRows&&same(budget.output_token_limits,output),'actual fact/page matrix or output limits differ');
    }
  }else check(false,'explicit bounded source pool policy required');
  check(Array.isArray(view.source_pages) && view.source_pages.length === ids.length, 'view page inventory changed');
  for (const [index, page] of view.source_pages.entries()) {
    const source = pages.get(ids[index]);
    check(page.page_id === source.id && page.canonical_page_id === source.id && page.document_id === source.document_id && page.corpus === source.corpus && page.date === source.date && page.page_sha256 === source.source_sha256 && page.clipped === false && same(page.windows, [{start:0,end:Array.from(source.text).length,text:source.text}]), 'view page is not the retained full page');
    const metadata = Object.fromEntries(['earlier_page','later_page','physical_page','source_page','native_page','view'].filter(key => Object.hasOwn(source,key)).map(key => [key,source[key]]));
    check(same(page.original_page_metadata, metadata), 'view page metadata changed');
  }
  let provenanceCount = 0,provenanceBytes=0;
  const documents = new Set([...pages.values()].map(page => page.document_id));
  check(object(value.document_pages), 'document provenance inventory required');
  for (const [documentId, inventory] of Object.entries(value.document_pages)) {
    check(documents.has(documentId) && Array.isArray(inventory) && inventory.length > 0 && unique(inventory.map(p => p.id)), 'unbound provenance document');
    for (const [index,page] of inventory.entries()) {
      provenanceBytes+=tree.raw(['document_pages',documentId,index]).length;
      check(++provenanceCount <= 1024 && provenanceBytes<=8*1024**2 && page.document_id === documentId && page.provenance_only === true && page.inspection_not_implied === true, 'document provenance is not inspection'); await validatePage(page,true);
      if (pages.has(page.id)) check(Object.keys(value.sources[page.id]).every(key => same(key==='canonical_page_id'&&page[key]===undefined?page.id:page[key], value.sources[page.id][key])), 'provenance and inspected page conflict');
    }
  }
  const citations = new Set(), citationKey = ref => JSON.stringify([ref.canonical_page_id,ref.start,ref.end,ref.text]);
  const contextQualifications=new Map(),contextKey=(page,ref)=>JSON.stringify([page.id,page.source_sha256,ref.start,ref.end,ref.text]);
  const span = (page, ref, permitOpaque = false) => {
    check(object(ref) && Number.isSafeInteger(ref.start) && Number.isSafeInteger(ref.end) && ref.start >= 0 && ref.end > ref.start && ref.end <= Array.from(page.text).length && Array.from(page.text).slice(ref.start,ref.end).join('') === ref.text && (permitOpaque || !(contextProfile?contextOpaque(ref.text):opaque.test(ref.text))), 'source span/qualification does not replay'); return ref;
  };
  const replay = (ref,qualificationOnly=false) => {
    const page = pages.get(ref?.canonical_page_id);
    check(page && ref.document_id === page.document_id && ref.corpus === page.corpus && ref.date === page.date && ref.page_sha256 === page.source_sha256 && ref.earlier_page === (page.earlier_page ?? null) &&
      (admission.later?ref.source_edition==='later'&&ref.physical_page===page.source_page&&Number.isSafeInteger(ref.physical_page)&&ref.physical_page>0:
        ref.source_edition===undefined&&ref.physical_page===undefined), 'citation borrows another page/version');
    const cap=ref.inspection_scope?.context_only_source_license_sha256;
    const permit=qualificationOnly===true&&contextQualifications.get(contextKey(page,ref))?.has(cap)===true;
    if(contextProfile&&(contextOpaque(ref.text)||Object.hasOwn(ref,'inspection_scope')))
      check(permit&&same(ref.inspection_scope,contextInspectionScope(cap)),'opaque citation lacks exact qualification-inspection scope');
    span(page,ref,permit); citations.add(ref); return ref;
  };
  const citeSpan = (pageId, ref,qualificationLicenseSHA) => {
    const page = pages.get(pageId); check(page, 'own page required');
    check(!Object.hasOwn(ref,'inspection_scope'),'a raw source span cannot issue inspection authority');
    const cap=qualificationLicenseSHA,permit=typeof cap==='string'&&contextQualifications.get(contextKey(page,ref))?.has(cap)===true;
    span(page,ref,permit);
    const result = {canonical_page_id:page.id,document_id:page.document_id,date:page.date,start:ref.start,end:ref.end,text:ref.text,page_sha256:page.source_sha256,earlier_page:page.earlier_page??null,corpus:page.corpus,
      ...(admission.later?{source_edition:'later',physical_page:page.source_page}:{}),
      ...(permit?{inspection_scope:contextInspectionScope(cap)}:{})}; citations.add(result); return result;
  };
  const publicAtoms = array(native.plan.atoms).map(atom => Object.fromEntries(['id','text','kind','required','polarity','modality','query_spans'].filter(key => Object.hasOwn(atom,key)).map(key => [key,atom[key]])));
  check(publicAtoms.length > 0 && (c.task==='redaction'||publicAtoms.filter(atom=>atom.required&&atom.kind==='proposition').length<=settings.maximum_required_atoms) && unique(publicAtoms.map(atom => atom.id)) && same(publicAtoms, method.atoms_full) && same(publicAtoms, view.atoms_full), 'full public fact inventory changed');
  for (const atom of publicAtoms) {
    check(typeof atom.id === 'string' && typeof atom.text === 'string' && Array.isArray(atom.query_spans) && atom.query_spans.length > 0, 'public fact/span required');
    atom.query_spans.forEach(ref => span({text:c.query}, ref, true));
  }
  if(c.task==='redaction'){const packet=native.plan.readings_packet;check(packet?.version==='next-slot-readings/3'&&packet.status==='ready'&&packet.query_only===true&&packet.source_access===false&&packet.answer_text_supplied===false&&packet.query_sha256===querySHA&&packet.case_sha256===await sha(tree.raw(['native','public_case']))&&Array.isArray(packet.readings)&&packet.readings.length>0&&packet.readings.length<=16&&unique(packet.readings.map(r=>r.id)),'public declared-reading binding changed');}
  if(currentReadings&&c.task==='redaction')validateCurrentReadings(native.plan.readings_packet,c.query);
  for (const key of ['atoms','readings','trace','digest']) check(same(view[key], method[key]), 'method/view ' + key + ' differs');
  check(same(view.assessment_scope, method.assessment_scope ?? null) && same(view.selected_reading_id, method.selected_reading_id ?? null), 'method/view scope/selection differs');
  const rankingBindings=new Map();
  await validateDecisions(method, native, settings, pages, publicAtoms, replay, citeSpan, querySHA,rankingBindings,
    (page,ref,license)=>{if(!license.source_context_incomplete)return;const key=contextKey(page,ref),issued=contextQualifications.get(key)??new Set();issued.add(license.sha256);contextQualifications.set(key,issued);});
  if(profile13){
    if(c.task==='redaction'&&pages.size){
      await verifyQualifiedContextAccounts(method,{rawMethod:tree.raw(mp)});
      await verifyDeclaredFormWork(method,pages,await verifyProposalReviewWires(method,native,pages));
    }else check(view.reading_work===null,'M/H or empty source scope cannot acquire R work records');
  }
  check(array(method.provider_receipts).every(proof=>array(receipt.provider_receipts).some(row=>row.ref==='receipts/'+proof.call_id+'.json'&&row.status==='PASS'&&row.model===proof.model&&HASH.test(row.request_sha256)&&typeof row.charged_or_reserved_usd==='number'&&Number.isFinite(row.charged_or_reserved_usd)&&row.charged_or_reserved_usd>=0)),'source provider receipt missing from sealed job receipt');
  await validateDigest(method, tree, mp, replay);
  validateTrace(method, replay);
  if(admission.later){
    const all=[...pages.values(),...Object.values(value.document_pages).flat()];
    if(all.length)await bindLaterSourceResponse({page:all[0],document_pages:all.slice(1),binding:resource,resource_binding:inspectionBinding,
      source_view_policy:scope.source_view_policy,cutoff:c.date,whole_origin_excluded:null},
      {record:{result:native.result,index_ref:index,resource_binding:inspectionBinding},caseInfo:c,binding:inspectionBinding});
    else check(resource.native_registry?.native_source_view==='later'&&resource.native_registry?.source_view_contract==='public-native-later-source-projection/1'&&safeRef(resource.native_registry.projection_parent_registry_ref)&&resource.native_registry.files?.pages?.path?.includes('/views/later/')&&HASH.test(resource.native_registry.files.pages.sha256)&&!resource.native_registry.registered_supplied_documents,'empty later source projection differs');
  }
  check(!signal?.aborted && before === JSON.stringify(envelope) && assertCurrent?.() !== false, 'selection changed during verification');
  freeze(method); const handle = Object.freeze({method_id:LIVE_SOURCE_METHOD,run_id:value.run_id,view:method.view,method,inspectionBinding});
  if(contextProfile)for(const branch of method.readings)for(const row of branch.candidates)if(profile8||row.source_context_incomplete===true)
    verifiedContextRows.set(row,Object.freeze({page:pages.get(row.source.page_id),processingProfile:settings.processing_profile_version}));
  freeze(native);handles.set(handle,{envelope,snapshot:before,signal,assertCurrent,method,native,pages,citations,citeSpan,citationKey,inspectionBinding,rankingBindings}); envelopes.set(envelope,handle); return handle;
}

// /2 retains the current query-only grammar DTO, not the historical projection.
function validateCurrentReadings(packet, query) {
  const enums={outer_family:['nominal','adjectival','nominal_specifier','verbal_predicate','prepositional','adverbial','clausal','functional_piece','residual_complex'],
    function:['argument','complement','modifier','specifier','possessor','example_member','predicate','adjunct','operator','coordinate_member','unknown'],
    role:['actor_argument','patient_argument','recipient_argument','prepositional_argument','predicative_complement','actor_enumeration','possessor','nominal_property','member_example','verbal_bridge','adjunct','quoted_characterization','quantity','statement','operator','unknown'],
    variant:['default','compound_modifier','numeric_quantity'],target_kind:['any','person','organization','place','quantity','property','action'],grammatical_number:['singular','plural','unknown']};
  const span=(ref,scope=false)=>{check(exact(ref,['start','end','text'])&&Number.isSafeInteger(ref.start)&&Number.isSafeInteger(ref.end)&&ref.start>=0&&ref.end>ref.start&&ref.end<=Array.from(query).length&&Array.from(query).slice(ref.start,ref.end).join('')===ref.text&&(scope||!opaque.test(ref.text)),'current reading span changed');};
  const list=(value,max,min=0)=>{check(Array.isArray(value)&&value.length>=min&&value.length<=max,'current reading array bound');return value;};
  for(const r of packet.readings){
    check(exact(r,[...Object.keys(enums),'attachment_spans','finite','wrappers','operators','cues','id','form','constructor_form','constructor_status','constructor_routing','explanation'])&&Object.entries(enums).every(([key,values])=>values.includes(r[key]))&&/^next_reading_[a-f0-9]{24}$/.test(r.id)&&r.form===r.outer_family&&(r.finite===null||typeof r.finite==='boolean')&&typeof r.explanation==='string'&&r.explanation,'complete current reading metadata required');
    const attachments=list(r.attachment_spans,4),cues=list(r.cues,16,1);
    check(unique(attachments.map(ref=>JSON.stringify(stable(ref)))),'duplicate reading attachment');attachments.forEach(ref=>span(ref));
    for(const cue of cues){check(exact(cue,['kind','span'])&&['boundary','attachment','target_kind','number','finite','wrapper','operator'].includes(cue.kind),'current reading cue changed');span(cue.span);}
    check(cues.some(cue=>['boundary','attachment'].includes(cue.kind))&&attachments.every(ref=>cues.some(cue=>cue.kind==='attachment'&&same(cue.span,ref))),'current reading attachment cue missing');
    for(const [key,unknown,kind]of [['target_kind','any','target_kind'],['grammatical_number','unknown','number'],['finite',null,'finite']])check(r[key]===unknown||cues.some(cue=>cue.kind===kind),'current reading typed cue missing');
    for(const wrapper of list(r.wrappers,4)){check(exact(wrapper,['kind','placement','spans'])&&['genitive','example','quotation'].includes(wrapper.kind)&&['inside_gap','visible'].includes(wrapper.placement),'current reading wrapper changed');list(wrapper.spans,2).forEach(ref=>span(ref));check((wrapper.placement==='visible')===(wrapper.spans.length>0),'current reading wrapper scope changed');}
    for(const op of list(r.operators,6)){check(exact(op,['kind','realization','scope','cue'])&&['polarity','focus','modality','degree','conditional','attribution','connective','auxiliary_support','unknown'].includes(op.kind)&&['visible','hypothetical','unknown'].includes(op.realization),'current reading operator changed');if(op.scope!==null)span(op.scope,true);if(op.cue!==null)span(op.cue);check((op.realization==='visible')===(op.cue!==null),'current reading operator realization changed');}
    const route=r.constructor_routing;
    check((r.constructor_form===null||['nominal','modifier','quantity','member_example','possessive'].includes(r.constructor_form))&&r.constructor_status===(r.constructor_form===null?'requires_new_constructor':'legacy_compatible_subset')&&object(route)&&route.version==='next-possessor-surface-routing/1'&&route.constructor_form===r.constructor_form&&typeof route.reason==='string'&&route.reason,'current constructor routing changed');
    if(r.outer_family==='nominal'&&r.function==='possessor'){
      check(exact(route,['version','constructor_form','reason','query_spans','source','raw_wrappers_changed','person_or_number_inferred','hidden_genitive_observed','final_insertion_fit_still_required'])&&route.source==='CHOSEN_FUNCTION_AND_PUBLIC_BOUNDARY_NOT_MODEL_FILL'&&route.raw_wrappers_changed===false&&route.person_or_number_inferred===false&&route.hidden_genitive_observed===false&&route.final_insertion_fit_still_required===true,'current possessor routing changed');list(route.query_spans,4).forEach(ref=>span(ref));
    }else check(exact(route,['version','constructor_form','reason'])&&route.reason==='UNCHANGED_NONPOSSESSOR_ROUTE','current nonpossessor routing changed');
  }
}

async function validateDecisions(method, native, settings, pages, facts, replay, citeSpan, querySHA,rankingBindings,registerQualification) {
  const c = method.public_case;
  const profile8=bankProfile(settings.processing_profile_version),profile9=reviewBankProfile(settings.processing_profile_version);
  const proposalWires=profile9&&c.task==='redaction'?await verifyProposalReviewWires(method,native,pages):null;
  const rankingV2=profile8||['shared-source-eight-pages/6','shared-source-eight-pages/7'].includes(settings.processing_profile_version);
  const current=rankingV2||['shared-source-eight-pages/2','shared-source-eight-pages/3','shared-source-eight-pages/4','shared-source-eight-pages/5'].includes(settings.processing_profile_version);
  const sameReading=(reading,declared)=>current?same(reading,declared):reading?.id===declared?.id&&Object.keys(reading).every(key=>same(reading[key],declared[key]));
  if(!pages.size){
    const original=native.retrieval?.live_source_schedule?.original_pages??0;
    check(method.status===(original?'SOURCE_BUDGET_HOLD_UNPROCESSED':'NO_ELIGIBLE_INSPECTED_SOURCES')&&same(method.source_judgments??[],[])&&method.source_call_attempts===0&&same(method.provider_receipts,[])&&method.digest?.available===false&&method.source_search_complete===false,'empty or budget-held source pool cannot create findings');
    if(c.task==='redaction'){const declared=array(native.plan.readings_packet?.readings);check(same(method.atoms,facts)&&method.selected_reading_id===null&&method.selection_rule==='FIRST_NONEMPTY_DECLARED_READING_NOT_QA_ORACLE'&&method.readings.length===declared.length&&method.readings.every((b,i)=>sameReading(b.reading,declared[i])&&same(b.candidates,[])&&same(b.top5_ids,[])&&b.status==='UNPROCESSED_SOURCE_BUDGET'),'empty R must retain unprocessed declared readings');}
    else{const required=facts.filter(f=>f.required&&f.kind==='proposition');check(same(method.readings,[])&&method.atoms.length===required.length&&method.atoms.every((a,i)=>a.id===required[i].id&&a.text===required[i].text&&same(a.query_spans,required[i].query_spans)&&a.status==='UNRESOLVED'&&same(a.evidence,[])&&a.complete_by_source_review===(c.task==='hypothesis'?null:false))&&method.assessment_scope?.original_slots===original*required.length&&method.assessment_scope.processed_slots===0&&method.assessment_scope.unprocessed_slots===original*required.length&&method.coverage===(c.task==='hypothesis'?null:0),'empty M/H must retain unresolved components and unprocessed denominator');}
    return;
  }
  if (c.task === 'redaction') {
    check(same(method.atoms,facts) && method.selection_rule === (profile8?'FIRST_EVIDENCE_READING_ELSE_FIRST_REVIEWED_OPEN':'FIRST_NONEMPTY_DECLARED_READING_NOT_QA_ORACLE'), 'R facts/selection rule changed');
    const declared = array(native.plan.readings_packet?.readings);
    check(Array.isArray(method.readings) && method.readings.length === declared.length && method.readings.every((b,i) => sameReading(b.reading,declared[i])), 'all declared readings must survive with their profile-bound fields');
    let processed = 0,stopped=false,budgetStopped=false; const allIds = [];
    for (const [position,branch] of method.readings.entries()) {
      const candidates = branch.candidates;
      check(Array.isArray(candidates) && candidates.length <= settings.max_fills_per_reading && same(branch.top5_ids,candidates.slice(0,5).map(row=>row.id)), 'R retained/top-five inventory changed');
      if([PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version)){
        check(position<settings.maximum_readings||branch.status==='UNPROCESSED_READING_BUDGET','profile13 form budget exceeded');
        check(branch.proposal_protocol_version===(method.source_view_policy.id==='later_release_inclusive'?settings.scoped_proposal_version:settings.proposal_version),'profile13 proposal policy protocol differs');
      }else if(profile8){
        const unprocessed=branch.status==='UNPROCESSED_READING_BUDGET';
        if(position>=settings.maximum_readings||stopped||budgetStopped)check(unprocessed,'profile8 reading continued after declared stop');
        else if(unprocessed){
          check(method.source_call_attempts>=method.processing_budget.maximum_model_stages-4,'profile8 reading omitted without recorded source-call bound');
          budgetStopped=true;
        }
        if(!unprocessed)check(branch.proposal_protocol_version===(method.source_view_policy.id==='later_release_inclusive'?settings.scoped_proposal_version:settings.proposal_version),'R proposal policy protocol differs');
        if(candidates.some(row=>row.evidence_class>0))stopped=true;
      }else if(current||settings.processing_profile_version==='shared-source-eight-pages/1'){
        check((position>=3||stopped)?branch.status==='UNPROCESSED_READING_BUDGET':branch.status!=='UNPROCESSED_READING_BUDGET',
          'R must attempt declared readings in order and stop at first nonempty');
        if(branch.status!=='UNPROCESSED_READING_BUDGET')check(branch.proposal_protocol_version===(method.source_view_policy.id==='later_release_inclusive'?settings.scoped_proposal_version:settings.proposal_version),'R proposal policy protocol differs');
        if(candidates.length)stopped=true;
      }
      if (branch.status === 'UNPROCESSED_READING_BUDGET') { check(!candidates.length, 'unprocessed reading has candidates'); continue; }
      check(++processed <= settings.maximum_readings, 'reading budget exceeded');
      for (const [index,row] of candidates.entries()) {
        allIds.push(row.id); const source = row.source, page = pages.get(source?.page_id);
        check(typeof row.id === 'string' && row.rank === index+1 && typeof row.fill === 'string' && row.fill && row.reading_id === branch.reading.id && same(row.reading,branch.reading) && row.provenance === 'CORPUS' && row.native_candidate_created === false && row.whole_visible_event_certified === false && row.calibrated_probability === false, 'R identity/rank/provenance changed');
        check(page && source.document_id === page.document_id && source.page_sha256 === page.source_sha256, 'R own source changed');
        const license=await verifyLiveSourceContext(row,c,page,settings.processing_profile_version);
        if(license)registerQualification(page,source.qualification,license);
        replay(source.citation); citeSpan(source.page_id,source.quote);citeSpan(source.page_id,source.phrase);citeSpan(source.page_id,source.qualification,license?.sha256);
        check(same([source.citation.start,source.citation.end,source.citation.text],[source.quote.start,source.quote.end,source.quote.text]) && source.qualification.start <= source.quote.start && source.qualification.end >= source.quote.end && source.phrase.start >= source.quote.start && source.phrase.end <= source.quote.end, 'R phrase/quote/full qualification relation changed');
        check(exact(row.transformation,['kind','description']) && ['UNCHANGED','INFLECTION','PARAPHRASE'].includes(row.transformation.kind) && typeof row.transformation.description === 'string', 'unknown source transformation');
        check(c.focal_marker && c.query.split(c.focal_marker).length === 2 && row.completed_input === c.query.replace(c.focal_marker,row.fill) && row.grammar?.eligible === true && row.grammar.factual_support_certified === false && row.grammar.native_DTO_or_POS_license_created === false && row.grammar.holds?.length === 0 && row.grammar.completed_input_sha256 === await textSHA(row.completed_input) && row.grammar.reading_sha256 === await sha(asciiStable(branch.reading)), 'completed insertion/local grammar binding changed');
        const proposalReview=row.contextual_proposal_review;
        check(proposalReview?.decision==='ACCEPT_CONTEXTUAL'&&proposalReview.source_fidelity==='FAITHFUL'&&proposalReview.category==='FITS'&&proposalReview.grammar==='FITS'&&proposalReview.context==='RELEVANT'&&proposalReview.unknown_mask_inferred===false&&proposalReview.qualifications_preserved===true&&(rankingV2?row.score_formula===RANKING_FORMULA_V2:row.score_formula===undefined||row.score_formula===settings.rank_formula),'source realization/grammar review differs');
        const cls = row.evidence_class, focal = row.raw_focal_assessment, label = row.source_focal_class;
        if(profile8)await verifyLiveFocalBank(row,c,method.provider_receipts);
        if(profile9){
          check(row.grammar.version!=='reviewed-source-proposal-local-grammar/3'||[PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version),
            'a prior profile cannot borrow the new syntactic-scope license');
          check(row.grammar.version!=='reviewed-source-proposal-local-grammar/4'||[PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version),
            'a prior profile cannot borrow the whole-subject syntax license');
          check(row.grammar.version!=='reviewed-source-proposal-local-grammar/5'||[PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version),
            'a prior profile cannot borrow the PP syntax witness');
          await verifyReviewedProposalCandidate(row,branch.reading,proposalWires);await verifyCoordinatedNominalGrammar(row,c,branch.reading);
        }
        check([0,1,2].includes(cls) && row.source_supported_fill_approved === (cls===2) && unit(row.priority_index) && unit(row.source_alignment_index), 'R source class/priority changed');
        if (focal) {
          check(focal.candidate_id === row.id && focal.source_page_union_used === false && focal.assessment?.source_ascription_only === true && focal.assessment.visible_query_event_certified === false && focal.assessment.cross_document_event_join_used === false, 'R focal scope changed');
          let requested=0,matched=0; const weights={actor:.18,relation_property:.20,role_argument:.15,issue:.15,time:.06,quantity:.08,polarity:.06,modality:.05,qualification:.04,attribution:.03};
          check(exact(focal.assessment.facets,Object.keys(weights)), 'R full focal facets required');
          const anchors = new Map(array(focal.bound_source_anchors).map(anchor=>[anchor.id,anchor]));
          check(anchors.size===array(focal.bound_source_anchors).length, 'duplicate focal anchor');
          for(const anchor of anchors.values()){check(anchor.page_id===source.page_id,'cross-page focal borrowing');citeSpan(source.page_id,{...anchor,text:anchor.quote});}
          for(const [key,facet]of Object.entries(focal.assessment.facets)){
            check(['MATCHED','CONFLICTING','INFERRED','MISSING','NOT_REQUESTED'].includes(facet.status),'unknown focal facet');
            if(facet.status==='NOT_REQUESTED')continue; requested+=weights[key];
            if(['MATCHED','CONFLICTING'].includes(facet.status)){matched+=weights[key];check(array(facet.source_anchor_ids).length>0&&facet.source_anchor_ids.every(id=>anchors.has(id)),'unbound focal facet');}
          }
          check(requested>0&&near(focal.requested_weight,requested)&&near(focal.aligned_requested_weight,matched)&&near(focal.alignment,matched/requested)&&near(row.alignment,focal.alignment),'R focal alignment differs');
          check(cls!==(2)||label==='DIRECT_TARGET_SOURCE'&&focal.assessment.decision===label&&focal.assessment.material_fill_constraints_complete===true&&Object.values(focal.assessment.facets).every(f=>['MATCHED','NOT_REQUESTED'].includes(f.status)),'direct class lacks complete matched contribution');
          check(cls!==1||label==='INFERENTIAL_CONTEXT','context class changed');
          check(unit(row.local_lexical_fit)&&(rankingV2||near(row.source_alignment_index,['HOLD','NOINFO'].includes(label)?0:.75*row.alignment+.25*row.local_lexical_fit)),'R alignment/lexical formula differs');
        } else check(cls===0&&row.source_alignment_index===0&&row.priority_index===0&&!row.source_supported_fill_approved,'unreviewed R candidate promoted');
        if(rankingV2)rankingBindings.set(row.id,await verifyLiveRankingComponents(row,c,{page,processingProfile:settings.processing_profile_version}));
        check(near(row.priority_index,(cls+.99*row.source_alignment_index)/3),'R priority formula differs');
        if(index)check(candidates[index-1].priority_index>=row.priority_index,'R priority order changed');
      }
    }
    check(unique(allIds),'duplicate candidate identity');
    check(method.status===(method.readings.some(branch=>branch.candidates.length)?'SOURCE_SUGGESTIONS_RECORDED':'UNRESOLVED')&&method.source_page_union_used_for_candidate_support===false,'R method status/source scope changed');
    const selected=(profile8?method.readings.find(branch=>branch.candidates.some(row=>row.evidence_class>0))?.reading.id:null)??
      method.readings.find(branch=>branch.candidates.length)?.reading.id??method.readings[0]?.reading.id??null;
    check(method.selected_reading_id===selected||method.selected_reading_id===null&&method.readings.every(branch=>!branch.candidates.length),'R selected reading changed'); return;
  }
  facts=facts.filter(fact=>fact.required!==false);
  check(facts.length>0&&same(method.readings,[]) && Array.isArray(method.atoms) && method.atoms.length===facts.length && method.atoms.every((atom,i)=>atom.id===facts[i].id&&atom.text===facts[i].text&&same(atom.query_spans,facts[i].query_spans)),'required M/H component inventory changed');
  const rows=array(method.source_judgments), matrix=new Set(), hypothesis=c.task==='hypothesis';
  for(const row of rows){
    const fact=facts.find(f=>f.id===row.fact_id),page=pages.get(row.page_id),key=row.fact_id+'\0'+row.page_id;
    check(fact&&page&&!matrix.has(key)&&row.document_id===page.document_id&&row.date===page.date&&row.page_sha256===page.source_sha256,'M/H slot/source identity changed');matrix.add(key);
    check(['SUPPORT','OPPOSE','PARTIAL','CONTEXT','HOLD','NONE','REJECTED_ROW'].includes(row.effective_direction)&&unit(row.context_priority_index)&&row.inner_execution===false&&row.event_join_authority===false&&row.world_truth===false,'M/H direction/authority changed');
    if(row.citation){replay(row.citation);replay(row.qualification_citation);const env=row.qualification_envelope;check(env&&same(env.raw_quote_span,{start:row.citation.start,end:row.citation.end,text:row.citation.text})&&same(env.paragraph,{start:row.qualification_citation.start,end:row.qualification_citation.end,text:row.qualification_citation.text})&&env.paragraph.start<=env.raw_quote_span.start&&env.paragraph.end>=env.raw_quote_span.end,'M/H qualification envelope changed');check(env.full_page?.start===0&&env.full_page.end===Array.from(page.text).length&&env.full_page.text===page.text&&env.full_page.sha256===page.source_sha256,'M/H full page context changed');}
    const accepted=['SUPPORT','OPPOSE','PARTIAL','CONTEXT'].includes(row.effective_direction);
    if(accepted)check(row.unanimous_model_accept===true&&row.review?.decision==='ACCEPT'&&row.citation&&row.qualification_citation&&row.raw_model_row?.qualifications_retained===true&&row.raw_model_row?.operators_retained===true&&row.review.qualifications_retained===true&&row.review.operators_retained===true,'source account lacks retained separate review');
    if(['HOLD','NONE','REJECTED_ROW'].includes(row.effective_direction))check(row.context_priority_index===0,'held row has positive score');
    if(['shared-source-eight-pages/4','shared-source-eight-pages/5','shared-source-eight-pages/6','shared-source-eight-pages/7',PROFILE8,PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version)&&row.review_failure!==undefined)
      check(['HOLD','REJECTED_ROW'].includes(row.effective_direction)&&row.review===null&&row.unanimous_model_accept===false&&
        row.semantic_credit===0&&typeof row.review_failure==='string'&&row.review_failure.length>0&&Array.from(row.review_failure).length<=2000,
        'retained first pass cannot gain independent-review authority or semantic credit');
    if(row.requested_facet_weights){
      const fields=row.raw_model_row?.fields,weights=row.requested_facet_weights;let denominator=0,aligned=0,literal=0;
      check(object(fields)&&object(weights)&&Object.keys(weights).length>0,'M/H requested facets required');
      const expectedWeights={actors:.18,action:.20,arguments:.15,event_identity:.15,event_time:.06,quantity:.08,polarity:.06,modality:.05,attribution:.03,conditions:.04};
      check(exact(fields,Object.keys(expectedWeights))&&same(Object.keys(weights).sort(),Object.keys(fields).filter(key=>fields[key].state!=='NOT_REQUESTED').sort()),'all requested M/H facets required');
      for(const [key,weight]of Object.entries(weights)){check(weight===expectedWeights[key]&&fields[key]&&fields[key].state!=='NOT_REQUESTED','requested facet/weight mismatch');denominator+=weight;if(fields[key].state==='MATCHED'){literal+=weight;aligned+=weight;}else if(row.effective_direction==='OPPOSE'&&row.unanimous_model_accept===true&&fields[key].state==='CONFLICTING')aligned+=weight;}
      check(near(row.literal_agreement_coverage,literal/denominator)&&near(row.evidence_alignment_coverage,aligned/denominator)&&unit(row.local_lexical_fit?.value),'M/H directional alignment differs');
      check(near(row.context_priority_index,accepted?.75*row.evidence_alignment_coverage+.25*row.local_lexical_fit.value:0),'M/H index formula differs');
    }
    if(hypothesis&&accepted){const raw=row.raw_model_row;check(raw?.attribution&&row.review.direction===row.effective_direction&&raw.qualifications_retained===true&&raw.operators_retained===true,'H source voice/review mismatch');if(raw.attribution.kind==='DOCUMENT_REPORTING_VOICE')check(raw.attribution.speaker_quote===null,'document voice is not a named speaker');}
  }
  if(['shared-source-eight-pages/4','shared-source-eight-pages/5','shared-source-eight-pages/6','shared-source-eight-pages/7',PROFILE8,PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(settings.processing_profile_version))for(const failure of array(method.failures)){
    if(failure.status!=='REVIEW_HOLD_FIRST_PASS_RETAINED')continue;
    const factIds=array(failure.fact_ids),pageIds=array(failure.page_ids);
    check(factIds.length>0&&pageIds.length>0&&unique(factIds)&&unique(pageIds)&&factIds.every(id=>facts.some(f=>f.id===id))&&pageIds.every(id=>pages.has(id)),
      'retained first-pass batch scope differs');
    const retained=rows.filter(row=>factIds.includes(row.fact_id)&&pageIds.includes(row.page_id));
    check(retained.length===factIds.length*pageIds.length&&retained.every(row=>['HOLD','REJECTED_ROW'].includes(row.effective_direction)&&
      row.review===null&&row.unanimous_model_accept===false&&row.semantic_credit===0&&row.context_priority_index===0&&
      typeof row.review_failure==='string'&&row.review_failure.length>0&&Array.from(row.review_failure).length<=2000),
      'review-held batch cannot become approved evidence, absence or an omitted first pass');
  }
  for(const atom of method.atoms){
    const own=rows.filter(row=>row.fact_id===atom.id);check(same(atom.evidence,own),'atom borrows another source account');
    for(const row of atom.evidence)if(row.citation){replay(row.citation);replay(row.qualification_citation);}
    const documents=direction=>[...new Set(own.filter(row=>row.effective_direction===direction).map(row=>row.document_id))].sort();
    const support=documents('SUPPORT'),oppose=documents('OPPOSE'),partial=documents('PARTIAL'),context=documents('CONTEXT');
    const status=hypothesis?(support.length||oppose.length?'SOURCE_VIEWS_RECORDED':'UNRESOLVED'):support.length&&oppose.length?'CONFLICTED_SOURCE_ACCOUNTS':support.length?'SOURCE_ASCRIBED':oppose.length?'SOURCE_OPPOSED':partial.length?'PARTIAL_SOURCE_ACCOUNT':context.length?'CONTEXT_ONLY':'UNRESOLVED';
    check(atom.status===status&&same(atom.supporting_source_documents,support)&&same(atom.opposing_source_documents,oppose)&&atom.complete_by_source_review===(hypothesis?null:status==='SOURCE_ASCRIBED'),'M/H status or component completion changed');
    for(const sign of ['SUPPORT','OPPOSE','CONTEXT']){const per={};for(const row of own.filter(r=>r.effective_direction===sign))per[row.document_id]=Math.max(per[row.document_id]??0,row.context_priority_index);const bar=atom.directional_indices?.[sign];check(bar&&same(bar.per_document,per)&&bar.documents===Object.keys(per).length&&near(bar.value,Object.values(per).reduce((a,b)=>a+b,0)),'H document-MAX total differs');}
  }
  const scope=method.assessment_scope,original=native.retrieval?.live_source_schedule?.original_pages??pages.size;
  check(scope&&scope.original_pages===original&&scope.required_facts===facts.length&&scope.original_slots===original*facts.length&&scope.processed_slots===rows.length&&scope.unprocessed_slots===scope.original_slots-rows.length&&scope.partial_search===true,'assessment coverage denominator changed');
  check(scope.provider_reviewed_slots===rows.filter(r=>r.review!=null).length&&scope.accepted_slots===rows.filter(r=>r.unanimous_model_accept===true).length&&scope.held_slots===rows.filter(r=>['HOLD','REJECTED_ROW'].includes(r.effective_direction)).length&&scope.rejected_slots===rows.filter(r=>r.effective_direction==='REJECTED_ROW').length,'assessment held/reviewed counts changed');
  check(scope.inspected_pool_completely_processed===(scope.processed_slots===scope.original_slots)&&scope.inspected_pool_completely_assessed===(scope.processed_slots===scope.original_slots&&scope.held_slots===0),'incomplete source coverage was promoted');
  check(method.coverage===(hypothesis?null:method.atoms.filter(a=>a.complete_by_source_review).length/method.atoms.length),'H coverage is null; M coverage is not an averaged score');
  check(method.status===(hypothesis&&method.atoms.some(a=>a.status==='SOURCE_VIEWS_RECORDED')?'SOURCE_VIEWS_RECORDED':!hypothesis&&method.atoms.every(a=>a.complete_by_source_review)?'SOURCE_COMPONENTS_COMPLETE':'PARTIAL_SEARCH_UNRESOLVED')&&method.counts_are_independent_votes===false,'M/H method status/volume changed');
}

const asciiStable = value => ascii(stable(value));
async function validateDigest(method, tree, path, replay) {
  const digest=method.digest;check(object(digest)&&digest.used_for_inference===false&&typeof digest.available==='boolean','typed postrun digest required');
  const receipts=method.provider_receipts;check(Array.isArray(receipts)&&receipts.length<=method.source_call_attempts&&unique(receipts.map(r=>r.call_id))&&receipts.every(r=>r.kind==='MODEL_SEMANTIC_JUDGMENT'&&/^[a-f0-9]{32}$/.test(r.call_id)&&r.model==='gpt-6.1-sol'&&['request_ref','response_ref','provider_receipt_ref'].every(k=>safeRef(r[k]))),'provider receipt identities malformed');
  if(!digest.available)return;
  const input=digest.input,binding=input?.binding,dp=[...path,'digest'];
  check(digest.version==='live-selected-reviewed-source-digest/1'&&typeof digest.text==='string'&&digest.text.trim().split(/\s+/u).length>=50&&digest.text.trim().split(/\s+/u).length<=100&&digest.input_sha256===await sha(tree.raw([...dp,'input']))&&same(digest.sources,input.sources),'digest text/input/hash differs');
  check(same(input.public_case,method.public_case)&&input.method?.id===LIVE_SOURCE_METHOD&&input.method.native_method===false&&input.method.label===method.method_family&&same(input.source_policy,method.source_view_policy)&&input.postrun===true&&input.used_for_inference===false&&input.unchanged_native_is_not_primary_method===true,'digest belongs to another method/case');
  check(binding?.case_sha256===await sha(tree.raw([...path,'public_case']))&&binding.native_checksum===method.native_checksum&&binding.resource_binding_sha256===await sha(tree.raw([...path,'resource_binding']))&&binding.pipeline_sha256===method.pipeline_sha256&&binding.source_policy_sha256===await sha(tree.raw([...path,'source_view_policy']))&&binding.citation_map_sha256===await sha(tree.raw([...dp,'sources'])),'digest binding differs');
  check(same(receipts.at(-1),digest.receipt)&&digest.receipt.stage==='assessment','digest requires its own final retained provider receipt');
  const known=new Map();
  for(const [i,source]of digest.sources.entries()){
    check(source.id==='S'+(i+1)&&!known.has(source.id)&&Array.isArray(source.citations)&&source.citations.length>0,'ordered unique S map required');const ids=new Set();
    source.citations.forEach((item,j)=>{check(item.id==='C'+(j+1)&&!ids.has(item.id),'ordered unique C map required');ids.add(item.id);replay(item.citation,true);check(['corpus','document_id','date','canonical_page_id','page_sha256','earlier_page','source_edition','physical_page'].every(k=>source[k]===item.citation[k]),'S map changes cited source');});known.set(source.id,source);
  }
  check(unique(digest.sources.map(s=>s.canonical_page_id)),'one S identity per page');
  for(const match of digest.text.matchAll(/\bS(\d+)\b/g))check(known.has('S'+match[1]),'digest cites an unknown source');
  const visit=value=>{if(Array.isArray(value)){value.forEach(visit);return;}if(!object(value))return;if(Object.hasOwn(value,'source_id')){const source=known.get(value.source_id);check(source?.citations.some(c=>c.id===value.citation_id),'digest input cites an unknown S/C pair');}Object.values(value).forEach(visit);};visit(input);
  const citation=reference=>known.get(reference?.source_id)?.citations.find(c=>c.id===reference.citation_id)?.citation;
  const matchesSpan=(ref,pageId,span)=>{const c=citation(ref);return c&&c.canonical_page_id===pageId&&c.start===span.start&&c.end===span.end&&c.text===span.text;};
  check(same(input.assessment_scope,method.assessment_scope??{})&&input.distinct_documents_are_not_independent_votes===true&&input.source_dates_not_automatically_event_dates===true&&input.indices_are_source_context_not_probabilities===true,'digest scope/source interpretation differs');
  if(method.public_case.task==='redaction'){
    check(input.kind==='SOURCE_REALIZED_REDACTION'&&same(input.facts,method.atoms)&&same(input.readings.map(b=>({reading:b.reading,top5_ids:b.top5_ids,ids:b.candidates.map(c=>c.id)})),method.readings.map(b=>({reading:b.reading,top5_ids:b.top5_ids,ids:b.candidates.map(c=>c.id)})))&&input.selection?.reading_id===method.selected_reading_id&&input.selection.rule===method.selection_rule,'digest lost a reading/candidate');
    input.readings.forEach((branch,i)=>branch.candidates.forEach((row,j)=>{const original=method.readings[i].candidates[j],source=original.source;check(['id','fill','completed_input','rank'].every(key=>row[key]===original[key])&&same(row.transformation,original.transformation)&&row.evidence_state===original.source_focal_class&&row.source_ascribed_fill_approved===original.source_supported_fill_approved&&row.priority_index===fixed4(original.priority_index)&&row.whole_visible_event_certified===false,'digest candidate differs from selected source method');check(same(citation(row.quote),source.citation)&&matchesSpan(row.phrase,source.page_id,source.phrase)&&matchesSpan(row.full_qualification,source.page_id,source.qualification),'digest candidate changes its quote/phrase/qualification');const anchors=array(original.raw_focal_assessment?.bound_source_anchors);check(row.focal_sources.length===anchors.length&&row.focal_sources.every((ref,k)=>matchesSpan(ref,source.page_id,{...anchors[k],text:anchors[k].quote})),'digest candidate changes its own focal anchors');}));
    if(['shared-source-eight-pages/7',PROFILE8,PROFILE9,PROFILE10,PROFILE11,PROFILE12,PROFILE13,PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(method.pipeline.settings.processing_profile_version))
      input.readings.forEach((branch,i)=>branch.candidates.forEach((row,j)=>{
        const original=method.readings[i].candidates[j],keys=['source_context_incomplete','maximum_evidence_class','context_only_source_license_sha256'];
        check(same(row.ranking_components,original.ranking_components)&&same(row.role_compatibility,original.role_compatibility),'digest ranking/role components differ');
        if(bankProfile(method.pipeline.settings.processing_profile_version))check(row.open_context_approved===original.open_context_approved,'digest open-context approval changed');
        if(original.source_context_incomplete===true)check(row.source_context_incomplete===true&&row.maximum_evidence_class===1&&
          row.context_only_source_license_sha256===original.context_only_source_license.sha256&&row.source_ascribed_fill_approved===false&&
          same(citation(row.full_qualification)?.inspection_scope,contextInspectionScope(original.context_only_source_license.sha256)),'digest incomplete-context limit changed');
        else check(keys.every(key=>!Object.hasOwn(row,key)),'digest gives clean source a context license');
        if([PROFILE14,PROFILE15,PROFILE16,PROFILE17,PROFILE18,PROFILE19,PROFILE20].includes(method.pipeline.settings.processing_profile_version)&&original.source_local_derivation){
          const a=original.source_local_derivation.source_context_proof;
          check(same(row.conditional_context,{license_version:original.context_only_source_license.version,source_context_family:a.family,
            purpose:a.purpose??'ELIGIBLE_CORPUS_NOMINAL_CONDITION_CONTEXT',input_premises:a.input_premises??[],
            source_operator_spans:a.source_operator_spans,source_conditions_not_established_as_fulfilled:true,
            input_is_independent_corpus_evidence:false,source_ascription_authorized:false,inner_execution:false,
            identity_authority:false,event_join_authority:false,maximum_evidence_class:1}),
            'digest drops or rewrites the source condition/input-premise boundary');
        }else check(!Object.hasOwn(row,'conditional_context'),'old digest gained a local context claim');
      }));
  }else{
    check(input.kind==='REVIEWED_SOURCE_METHOD'&&same(input.current_result?.components.map(a=>[a.id,a.text,a.decision,a.query_spans,a.source_component_complete]),method.atoms.map(a=>[a.id,a.text,a.status,a.query_spans,a.complete_by_source_review]))&&input.current_result.required===method.atoms.length&&input.current_result.source_account_coverage===method.coverage&&input.current_result.source_components_complete===(method.coverage===null?null:method.atoms.filter(a=>a.complete_by_source_review).length),'digest result differs from current source method');
    input.current_result.components.forEach((component,i)=>{const rows=method.atoms[i].evidence.filter(r=>!['HOLD','REJECTED_ROW','NONE'].includes(r.effective_direction)&&r.citation);check(component.accounts.length===rows.length,'digest source-account inventory changed');component.accounts.forEach((account,j)=>{const row=rows[j],raw=row.raw_model_row;check(account.judgment_id===(row.appraisal_id??row.observation_row_id)&&account.direction===row.effective_direction&&same(citation(account.quote),row.citation)&&same(citation(account.qualification),row.qualification_citation)&&same(account.attribution,raw.attribution??null)&&same(account.kind,raw.kind??null)&&same(account.mode,raw.mode??null)&&same(account.qualifier_quotes,raw.qualifier_quotes??[])&&same(account.argument_quote,raw.argument_quote??null)&&same(account.facet_states,Object.fromEntries(Object.entries(raw.fields).map(([key,value])=>[key,value.state])))&&account.source_alignment_index===fixed4(row.context_priority_index)&&account.review_reason===row.review.reason,'digest source account changes actual voice/qualification/direction');});});
  }
}

function validateTrace(method,replay){
  const trace=method.trace;check(trace?.version==='private-live-source-account-trace/1'&&trace.source_only_paths===true&&trace.native_graph_trace_unchanged===true&&trace.world_event_or_identity_authority===false&&Array.isArray(trace.paths)&&unique(trace.paths.map(p=>p.id)),'source-only trace required');
  const expected=[];
  for(const branch of method.readings)for(const c of branch.candidates)expected.push({candidate_id:c.id,reading_id:c.reading_id,refs:[c.source.citation],mode:'SOURCE_DOCUMENT_EXCERPT_TRANSFORMATION_FILL',transformation:c.transformation});
  for(const row of array(method.source_judgments))if(row.citation)expected.push({atom_id:row.fact_id,refs:[row.citation,row.qualification_citation],mode:'SOURCE_DOCUMENT_EXCERPT_REVIEWED_ACCOUNT',direction:row.effective_direction});
  check(trace.paths.length===expected.length,'source trace inventory changed');
  trace.paths.forEach((p,i)=>{const e=expected[i];check(p.semantic_graph_edge_inferred===false&&p.route_mode===e.mode&&same(p.source_refs,e.refs)&&p.candidate_id===e.candidate_id&&p.reading_id===e.reading_id&&p.atom_id===e.atom_id&&p.direction===e.direction&&same(p.transformation,e.transformation),'source trace borrows a result or invents an edge');p.source_refs.forEach(replay);});
}

export function liveSourceSummary(value,{selectedReadingId}={}) {
  const {method}=bound(value),task=method.public_case.task;
  const interrupted=array(method.failures).length>0;
  const incomplete=()=>({method_id:LIVE_SOURCE_METHOD,title:'Analysis incomplete',tone:'incomplete',analysis_incomplete:true,native_method:false,world_truth_certified:false});
  if(task==='redaction'){const id=selectedReadingId??method.selected_reading_id??method.readings[0]?.reading.id,branch=method.readings.find(b=>b.reading.id===id),approved=array(branch?.candidates).filter(c=>c.source_supported_fill_approved).length;if(interrupted&&!array(branch?.candidates).length)return {...incomplete(),direct_candidates:0};return {method_id:LIVE_SOURCE_METHOD,title:approved?'Evidence-backed source suggestions':branch?.candidates.length?'Contextual source suggestions':'Source suggestions unresolved',tone:approved?'supported':'unresolved',direct_candidates:approved,native_method:false,world_truth_certified:false};}
  if(task==='hypothesis'){
    const support=method.atoms.some(a=>(a.directional_indices?.SUPPORT.value??0)>0),oppose=method.atoms.some(a=>(a.directional_indices?.OPPOSE.value??0)>0);
    if(interrupted&&!support&&!oppose)return {...incomplete(),coverage:null};
    return {method_id:LIVE_SOURCE_METHOD,title:support&&oppose?'Supporting and opposing source arguments':support?'Sources support this assessment':oppose?'Sources oppose this assessment':'Source assessment unresolved',
      tone:support&&oppose?'mixed':support?'supported':oppose?'opposed':'unresolved',coverage:null,native_method:false,world_truth_certified:false};
  }
  const complete=method.atoms.filter(a=>a.complete_by_source_review===true).length;
  if(interrupted&&complete===0)return {...incomplete(),complete,total:method.atoms.length};
  return {method_id:LIVE_SOURCE_METHOD,title:complete+' / '+method.atoms.length+' source components supported',tone:complete===method.atoms.length?'supported':'partial',complete,total:method.atoms.length,native_method:false,world_truth_certified:false};
}

// Exact counterpart of matryoshka_current.reporting.resource_binding; never
// replace the sealed condition's registry-corpus descriptor with this UI bridge.
export function liveSourceInspectionBinding(value){return bound(value).inspectionBinding;}

export function normalizeLiveSourceMethod(value,{selectedReadingId}={}) {
  const state=bound(value),{method,citeSpan}=state,c=method.public_case;
  const sourceLinks=[],proofMetadata=[],allowedProofs=[...state.citations],facts=method.atoms_full;
  const retain=(proof,factIds,direction)=>{sourceLinks.push({factId:factIds[0]??null,itemId:factIds[0]??null,proof,direction,basis:'RECORDED_SOURCE_ASSESSMENT',source_graph_edge:false});proofMetadata.push({proof,atom_ids:factIds,direction});return proof;};
  const makeR=branch=>{
    const proofs=[],links=[],metadata=[];
    const marker=c.focal_marker,start=Array.from(c.query.slice(0,c.query.indexOf(marker))).length,end=start+Array.from(marker).length;
    const focalFacts=facts.filter(fact=>fact.text.includes(marker)||array(fact.query_spans).some(span=>span.start<end&&span.end>start));
    const candidates=branch.candidates.map(row=>{
      const source=row.source,quote=source.citation,qualification=citeSpan(source.page_id,source.qualification,row.context_only_source_license?.sha256),focal=row.raw_focal_assessment;
      const openApproved=bankProfile(method.pipeline.settings.processing_profile_version)&&row.evidence_class===0&&row.open_context_approved===true;
      const anchors=array(focal?.bound_source_anchors).map(a=>citeSpan(source.page_id,{start:a.start,end:a.end,text:a.quote}));
      const direction=row.evidence_class===2&&row.source_supported_fill_approved&&row.source_focal_class==='DIRECT_TARGET_SOURCE'?'SUPPORT':
        row.evidence_class===0&&row.source_focal_class==='EXPLICIT_CONFLICT'&&focal?.assessment?.decision==='EXPLICIT_CONFLICT'&&focal.semantic_review_required===true?'OPPOSE':
        row.evidence_class===1&&row.source_focal_class==='INFERENTIAL_CONTEXT'||openApproved&&row.source_focal_class==='OPEN_CONTEXTUAL_OPTION'?'CONTEXT':null;
      const associate=(proof,sign,basis)=>{for(const fact of focalFacts){
        links.push({factId:fact.id,itemId:row.id,proof,direction:sign,basis,source_graph_edge:false});
        metadata.push({proof,atom_ids:[fact.id],direction:sign,basis,candidate_label:row.fill});
      }};
      // A nomination's quotation is context; only recorded final focal anchors carry its decision.
      associate(quote,'CONTEXT','RECORDED_SOURCE_PROPOSAL_FOR_FOCAL_READING');
      associate(qualification,'CONTEXT','RECORDED_SOURCE_QUALIFICATION');
      if(direction)anchors.forEach(proof=>associate(proof,direction,'RECORDED_FINAL_FOCAL_ASSESSMENT'));
      proofs.push(quote,qualification,...anchors);
      const review=(bankProfile(method.pipeline.settings.processing_profile_version)?row.focal_semantic_review:null)??row.focal_review??focal?.review??null;
      const accounts=[{direction:'CONTEXT',reason:row.contextual_proposal_review?.reason,review:row.contextual_proposal_review,proof:quote,qualification},
        ...anchors.map(proof=>({direction,reason:focal?.assessment?.reason,facets:focal?.assessment?.facets,review,proof,qualification}))];
      return {id:row.id,rank:row.rank,fill:row.fill,priority:row.priority_index,evidenceState:row.source_focal_class,label:row.source_supported_fill_approved?'Evidence-backed source suggestion':row.evidence_class===1?'Contextual source suggestion':openApproved?'Open contextual option':row.source_focal_class==='EXPLICIT_CONFLICT'?'Source conflict':'Source appraisal held',
        recordedIndex:{kind:'RECORDED_SOURCE_INDEX',probability:false,value:row.priority_index,
          method:row.ranking_components?.version??method.pipeline.settings.r_focal??'Recorded source-class priority',
          formula:row.ranking_components?.formula??method.pipeline.settings.rank_formula},
        proofs:[quote,qualification,...anchors],sourceWord:source.phrase.text,sourceSpan:source.phrase,
        details:{completed_input:row.completed_input,transformation:row.transformation,source_class:row.source_focal_class,grammar:row.grammar,
          full_qualification:qualification,facets:focal?.assessment?.facets,reason:focal?.assessment?.reason,review,proposal_review:row.contextual_proposal_review,role_compatibility:row.role_compatibility,ranking_components:row.ranking_components,accounts}};
    });
    const emptyReason=branch.status==='UNPROCESSED_READING_BUDGET'?'This declared reading was not processed under the recorded source budget.':branch.status==='UNPROCESSED_SOURCE_BUDGET'?'This declared reading has no processed source pages; see the recorded source scope.':branch.status==='NO_ELIGIBLE_INSPECTED_SOURCES'?'No eligible inspected source pages were retained for this reading.':'No admitted source-derived fills were retained for this declared reading.';
    return {id:branch.reading.id,label:[branch.reading.outer_family,branch.reading.role].filter(Boolean).join(' / ').replaceAll('_',' '),explanation:[branch.reading.explanation,candidates.length?'':emptyReason].filter(Boolean).join(' '),candidates,proofs,sourceLinks:links,proofMetadata:metadata,graphItems:candidates.map(c=>({id:c.id})),nativeCandidates:[]};
  };
  const branches=method.readings.length?method.readings:c.task==='redaction'?array(state.native.plan.readings_packet?.readings).map(reading=>({reading,candidates:[],top5_ids:[],status:'NO_ELIGIBLE_INSPECTED_SOURCES'})):[];
  const readings=c.task==='redaction'?branches.map(makeR):[];
  const readingId=selectedReadingId??method.selected_reading_id??readings[0]?.id??null;
  if(c.task==='redaction')check(readings.some(r=>r.id===readingId)||!readings.length&&readingId==null,'choose a declared Live reading');
  const selected=readings.find(r=>r.id===readingId);
  const relatedProofs=[],units=c.task==='redaction'?[]:method.atoms.map(atom=>{
    const eligible=array(atom.evidence).filter(row=>['SUPPORT','OPPOSE','PARTIAL','CONTEXT'].includes(row.effective_direction)&&row.citation),decisive=eligible.filter(row=>row.effective_direction!=='CONTEXT'),primary=decisive.length?decisive:eligible;
    const proofs=[];
    for(const row of eligible){const refs=[row.citation,row.qualification_citation];if(primary.includes(row)){refs.forEach(proof=>proofs.push(retain(proof,[atom.id],row.effective_direction)));}else relatedProofs.push(...refs);}
    const scores=primary.map(row=>row.context_priority_index);
    const accounts=eligible.map(row=>({direction:row.effective_direction,score:row.context_priority_index,
      reason:row.raw_model_row?.reason,fields:row.raw_model_row?.fields,review:row.review,
      source_attribution:row.source_attribution??row.raw_model_row?.attribution,
      kind:row.raw_model_row?.hypothesis_relation?.kind,issue:row.raw_model_row?.issue,
      proof:row.citation,qualification:row.qualification_citation,raw_account:row}));
    return {id:atom.id,text:atom.text,label:({SOURCE_ASCRIBED:'Supported source account',PARTIAL_SOURCE_ACCOUNT:'Partial source account',SOURCE_OPPOSED:'Opposing source account',CONFLICTED_SOURCE_ACCOUNTS:'Conflicting source accounts',CONTEXT_ONLY:'Context only',UNRESOLVED:'Unresolved',SOURCE_VIEWS_RECORDED:'Source views recorded'})[atom.status]||'Unresolved',status:atom.status,complete:atom.complete_by_source_review,score:scores.length?Math.max(...scores):null,proofs,directionalTotals:{SUPPORT:atom.directional_indices?.SUPPORT.value??0,OPPOSE:atom.directional_indices?.OPPOSE.value??0},evidence:primary.map(row=>({proof:row.citation,direction:row.effective_direction,score:row.context_priority_index,voice:row.source_attribution?.speaker_quote||row.raw_model_row?.attribution?.speaker_quote||''})),details:{assessment_scope:method.assessment_scope,full_qualifications:eligible.map(row=>row.qualification_citation),stored_status:atom.status,accounts}};
  });
  const proofs=c.task==='redaction'?(selected?.proofs??[]):units.flatMap(unit=>unit.proofs);
  const distinct=values=>[...new Map(values.map(proof=>[state.citationKey(proof),proof])).values()];
  const resultWarnings=array(method.failures).some(failure=>failure.status==='UNPROCESSED_PARTITION_HOLD')?['Additional candidate review incomplete.']:[];
  if(array(method.failures).some(failure=>failure.status!=='UNPROCESSED_PARTITION_HOLD'))resultWarnings.push('Some source assessments did not finish. Missing results are not evidence of absence.');
  return {task:c.task,caseInfo:c,facts,readings,selectedReadingId:readingId,summary:liveSourceSummary(value,{selectedReadingId:readingId}),candidates:selected?.candidates??[],units,proofs:distinct(proofs),relatedProofs:distinct(relatedProofs),proofMetadata:c.task==='redaction'?(selected?.proofMetadata??[]):proofMetadata,sourceLinks:c.task==='redaction'?(selected?.sourceLinks??[]):sourceLinks,graphItems:c.task==='redaction'?(selected?.graphItems??[]):units.map(u=>({id:u.id})),nativeCandidates:[],allowedProofs:[...allowedProofs,...state.citations],sourcePolicy:method.source_view_policy,method_id:LIVE_SOURCE_METHOD,inspectionBinding:state.inspectionBinding,resourceBinding:state.inspectionBinding,resultWarnings};
}

export function liveSourceAccountMap(value,selectedReadingId) {
  const data=normalizeLiveSourceMethod(value,{selectedReadingId}),paths=data.sourceLinks.map((link,index)=>({id:'live-source-account-'+index,candidate_or_atom_id:data.task==='redaction'?data.selectedReadingId+'/'+link.itemId:link.itemId,query_atom_id:link.factId,direction:link.direction,steps:[],graph_hops:0,route_mode:'DIRECT_SOURCE_HANDOFF',original_traversal_claimed:false,decision_source_refs:[link.proof],source_refs:[link.proof],display_association_basis:link.basis}));
  return {trace:{version:'source-account-presentation-map/1',task:data.task,reading_id:data.selectedReadingId,paths,steps:[],sources:{},original_traversal_claimed:false,source_graph_edges_created:false},plan:{atoms:data.facts},items:data.graphItems,nativeCandidates:[],proofs:data.proofs,sourcePolicy:data.sourcePolicy};
}

export function renderLiveSourceWorkspace(value, options={}) {
  const state=bound(value),data=normalizeLiveSourceMethod(value,{selectedReadingId:options.selectedReadingId});
  const current=()=>{bound(value);check(options.assertCurrent?.()!==false&&options.assertSelectionCurrent?.()!==false,'stale Live display');};
  const source=callback=>proof=>{current();check(state.citations.has(proof),'source callback outside verified own citations');return callback?.(proof);};
  const digest=async(host,context)=>{
    current();const packet=state.method.digest;
    if(data.summary.analysis_incomplete===true){const note=document.createElement('p');note.dataset.testid='interrupted-summary';note.textContent='The analysis was interrupted before a decision could be assessed. The original summary is retained in the saved result.';host.append(note);return;}
    if(options.renderDigest)return options.renderDigest(host,{...context,digest:packet,assertCurrent:current,onSource:source(options.onSource)});
    if(!packet.available){const note=document.createElement('p');note.textContent='Analyst summary unavailable.';host.append(note);return;}
    const paragraph=document.createElement('p');paragraph.style.whiteSpace='pre-wrap';let start=0;
    for(const match of packet.text.matchAll(/\[S(\d+)\]|\bS(\d+)\b/g)){paragraph.append(document.createTextNode(packet.text.slice(start,match.index)));const sourceRow=packet.sources[Number(match[1]||match[2])-1],button=document.createElement('button');button.type='button';button.textContent=match[0];button.addEventListener('click',()=>source(options.onSource)(sourceRow.citations[0].citation));paragraph.append(button);start=match.index+match[0].length;}
    paragraph.append(document.createTextNode(packet.text.slice(start)));host.append(paragraph);
  };
  const onMapMount=typeof options.onMapMount==='function'?(host,selection)=>{current();const selected=normalizeLiveSourceMethod(value,{selectedReadingId:selection.readingId});return options.onMapMount(host,{...selected,map:liveSourceAccountMap(value,selection.readingId),assertCurrent:current});}:undefined;
  const stage=(number,title,kicker)=>{const panel=options.stage(number,title,kicker);
    if(number==='05')for(const text of data.resultWarnings){const note=document.createElement('p');note.className='sw-note';
      note.dataset.testid='source-review-incomplete';note.setAttribute('role','note');note.textContent=text;panel.body.append(note);}
    return panel;};
  return renderStandardWorkbench({...options,...data,stage,assertCurrent:current,onSource:source(options.onSource),onKG:typeof options.onKG==='function'?source(options.onKG):undefined,onMapMount,renderDigest:digest,technicalDetails:{method:LIVE_SOURCE_METHOD,source_pool_scope:state.method.source_pool_scope,processing_budget:state.method.processing_budget,assessment_scope:state.method.assessment_scope,failures:state.method.failures,intake_is_not_a_task_verdict:true}});
}

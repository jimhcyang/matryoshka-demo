// Click-only archival comparison. Never an inference/source-evidence authority.
import {parseRaw,hash,ascii,stable,same} from './r-contract.js?v=20261202-local1';
import {RECOVERY_STUDIES_MANIFEST} from './workbench-recovery-studies.js?v=20261202-local1';
import {postrunReferenceRef,supplementaryPostrunReferenceRef,supplementaryOriginalCatalogRef} from './workbench-postrun-reference-catalog.js?v=20261202-local1';

const REVIEWED_SHA='92133b433d32c25aac2d4da7fc88449082d3ffed4c322f55b2b1e42c789338de';
const SUPPLEMENTARY_SHA='45eb8c6dd4edcb0de3bad456053bf6a72b38214a79d849cafd093d2feb8bc443';
const ORIGINAL_CATALOG_SHA='a0379e8d7d3c23df7dd575fdf6bc4c45e12675bfba676da82fd7433899233a4b';
const SHA=/^[a-f0-9]{64}$/,CASE=/^(?:cloze_[a-f0-9]{24}|postresume_cib_r_[a-f0-9]{24})$/;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&same(Object.keys(v).sort(),[...keys].sort());
const check=(v,message)=>{if(!v)throw Error('Post-run reference: '+message);};
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const textHash=text=>hash(ascii(text));
const cut=(text,start,end)=>Array.from(text).slice(start,end).join('');
const span=(text,s)=>Number.isSafeInteger(s?.start)&&Number.isSafeInteger(s?.end)&&s.start>=0&&s.end>s.start&&
  s.end<=Array.from(text).length&&cut(text,s.start,s.end)===s.text;
const safeRef=ref=>exact(ref,['path','sha256','bytes'])&&SHA.test(ref.sha256)&&Number.isSafeInteger(ref.bytes)&&
  ref.bytes>0&&ref.bytes<=2*1024**2&&typeof ref.path==='string'&&!/[\\?#:\x00-\x20]/.test(ref.path)&&
  !ref.path.startsWith('/')&&!ref.path.split('/').some(part=>!part||part==='.'||part==='..');
const root=new URL('./',import.meta.url);

export function postrunReferenceConfigured(){
  return postrunReferenceRef!==null||supplementaryPostrunReferenceRef!==null;
}

async function asset(ref,{signal,assertCurrent},maximum=256*1024){
  check(safeRef(ref)&&ref.bytes<=maximum,'closed bounded content reference required');
  const url=new URL(ref.path,root);check(url.origin===location.origin&&url.href===new URL('./'+ref.path,root).href,'same-origin reference required');
  assertCurrent();check(!signal?.aborted,'selection cancelled');
  const reviewedSidecar=ref.sha256===REVIEWED_SHA&&ref.path==='data/postrun-references-v1/'+REVIEWED_SHA+'.json'||
    ref.sha256===SUPPLEMENTARY_SHA&&ref.path==='data/postrun-references-v2/'+SUPPLEMENTARY_SHA+'.json';
  const savedOriginal=/^data\/fresh-saved-v1\/(?:publications|origins)\/([a-f0-9]{64})\.json$/.exec(ref.path);
  if((reviewedSidecar||savedOriginal&&savedOriginal[1]===ref.sha256)&&globalThis.PublicReplay?.staticBytes){
    const bytes=await globalThis.PublicReplay.staticBytes(ref,{signal});
    assertCurrent();check(!signal?.aborted&&bytes instanceof Uint8Array&&bytes.length===ref.bytes,'reference length/selection changed');
    const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
    check(digest===ref.sha256,'reference byte hash changed');return parseRaw(bytes);
  }
  const response=await fetch(url,{signal,credentials:'omit',mode:'same-origin',redirect:'error',cache:'no-store'});
  check(response.ok&&(!response.url||response.url===url.href),'exact local reference response required');
  const reader=response.body?.getReader();check(reader,'bounded response stream required');
  const bytes=new Uint8Array(ref.bytes);let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;
    if(size+value.length>bytes.length){await reader.cancel();throw Error('Post-run reference exceeds its exact byte pin');}
    bytes.set(value,size);size+=value.length;
  }}finally{reader.releaseLock();}
  assertCurrent();check(!signal?.aborted&&size===ref.bytes,'reference length/selection changed');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  check(digest===ref.sha256,'reference byte hash changed');return parseRaw(bytes);
}

export async function loadPostrunReference({caseInfo,resultBinding,event,signal,assertCurrent}={}){
  check(typeof assertCurrent==='function','current result guard required');assertCurrent();
  check(postrunReferenceConfigured(),'no reviewed reference sidecar is installed');
  check(event instanceof Event&&event.isTrusted&&event.type==='click','actual focal click required');
  check(exact(caseInfo,['case_id','corpus','task','query','date','document_id','focal_marker'])&&CASE.test(caseInfo.case_id)&&
    caseInfo.corpus==='cib'&&caseInfo.task==='redaction'&&typeof caseInfo.query==='string'&&typeof caseInfo.focal_marker==='string'&&
    caseInfo.focal_marker&&caseInfo.query.split(caseInfo.focal_marker).length===2,'exact original CIB focal input required');
  check(exact(resultBinding,['case_id','query_sha256','native_checksum','result_sha256'])&&resultBinding.case_id===caseInfo.case_id&&
    ['query_sha256','native_checksum','result_sha256'].every(k=>SHA.test(resultBinding[k]))&&
    resultBinding.query_sha256===await textHash(caseInfo.query),'completed result/public input binding required');
  const options={signal,assertCurrent};
  const catalog=(await asset(RECOVERY_STUDIES_MANIFEST,options)).data;
  check(catalog.version==='historical-recovery-studies-manifest/1'&&catalog.source_cases===10&&Array.isArray(catalog.cases)&&
    catalog.cases.length===10&&new Set(catalog.cases.map(e=>e.case_id)).size===10,'original historical manifest required');
  let metas=catalog.cases,meta=metas.find(e=>e.case_id===caseInfo.case_id),supplementary=false;
  if(!meta){
    check(safeRef(supplementaryOriginalCatalogRef)&&supplementaryOriginalCatalogRef.sha256===ORIGINAL_CATALOG_SHA&&
      supplementaryOriginalCatalogRef.path==='data/fresh-saved-v1/publications/'+ORIGINAL_CATALOG_SHA+'.json',
      'only the exact supplementary original catalog may activate');
    const originals=(await asset(supplementaryOriginalCatalogRef,options)).data;
    check(exact(originals,['version','kind','base_report_ref','records','source_only','QA_answers_or_grades_exported'])&&
      originals.version==='fresh-source-curated-original-catalog/1'&&originals.kind==='SOURCE_CURATED_ORIGINALS'&&
      originals.source_only===true&&originals.QA_answers_or_grades_exported===false&&Array.isArray(originals.records)&&
      originals.records.length===7&&new Set(originals.records.map(r=>r.case?.case_id)).size===7,
      'closed source-only supplementary original catalog required');
    metas=originals.records.map(r=>({case_id:r.case?.case_id,public_case_sha256:r.case_sha256,
      query_sha256:r.query_sha256,origin_ref:r.origin_ref,case:r.case}));
    meta=metas.find(e=>e.case_id===caseInfo.case_id);supplementary=true;
    check(meta&&same(meta.case,caseInfo),'no reviewed supplementary original for this exact input');
  }
  const sidecarRef=supplementary?supplementaryPostrunReferenceRef:postrunReferenceRef;
  const reviewedSHA=supplementary?SUPPLEMENTARY_SHA:REVIEWED_SHA,version=supplementary?2:1,count=supplementary?4:8;
  check(safeRef(sidecarRef)&&sidecarRef.sha256===reviewedSHA&&
    sidecarRef.path==='data/postrun-references-v'+version+'/'+reviewedSHA+'.json','only the exact reviewed sidecar may activate');
  const data=(await asset(sidecarRef,options)).data;
  check(exact(data,['version','status','publication_authorized','inference_input_authorized','source_support_authority',
    'recovery_or_accuracy_grade','changes_existing_Origin_flags',...(supplementary?['original_catalog_ref','source_review_sha256']:
      ['historical_catalog_ref','active_input_selection_sha256']),'entry_count','entries','unknown_reference_policy'])&&
    data.version==='postrun-original-reference-sidecar/'+version&&
    data.status==='STAGED_FOR_PARENT_REVIEW_NOT_INSTALLED'&&['publication_authorized','inference_input_authorized','source_support_authority',
      'recovery_or_accuracy_grade','changes_existing_Origin_flags'].every(k=>data[k]===false)&&
    (supplementary?same(data.original_catalog_ref,supplementaryOriginalCatalogRef)&&SHA.test(data.source_review_sha256):
      same(data.historical_catalog_ref,RECOVERY_STUDIES_MANIFEST)&&SHA.test(data.active_input_selection_sha256))&&
    data.unknown_reference_policy==='Keep unknowns unknown; never derive an answer from a candidate.'&&
    data.entry_count===count&&Array.isArray(data.entries)&&data.entries.length===count&&new Set(data.entries.map(e=>e.case_id)).size===count,
    'closed reference-only sidecar required');
  check(data.entries.every(entry=>metas.some(meta=>meta.case_id===entry.case_id)),'sidecar contains a case outside its original catalog');
  const entry=data.entries.find(e=>e.case_id===caseInfo.case_id);
  check(entry&&meta,'no original reference is attached for this exact input');
  check(exact(entry,['case_id','date','display_opaque_proof_ids','document_id','focal_marker','original_masked_origin_ref','paired_pdfs',
    'public_case_sha256','query_sha256','reference','source_handling','source_proof','title'])&&entry.display_opaque_proof_ids===false&&
    entry.document_id===caseInfo.document_id&&entry.date===caseInfo.date&&entry.focal_marker===caseInfo.focal_marker&&
    entry.public_case_sha256===await hash(ascii(stable(caseInfo)))&&entry.public_case_sha256===meta.public_case_sha256&&
    entry.query_sha256===resultBinding.query_sha256&&entry.query_sha256===meta.query_sha256&&
    same(entry.original_masked_origin_ref,meta.origin_ref),'case/query/focal/original Origin commitment changed');
  check(safeRef(meta.origin_ref)&&meta.origin_ref.path===(supplementary?'data/fresh-saved-v1/origins/':
    'data/recovery-studies-v1/origins/'+caseInfo.case_id+'/')+meta.origin_ref.sha256+'.json',
    'closed original Origin path required');
  const origin=(await asset(meta.origin_ref,{signal,assertCurrent})).data;
  check(origin.version==='historical-recovery-study-origin/1'&&same(origin.case,caseInfo)&&origin.query_sha256===entry.query_sha256&&
    origin.source_document_id===caseInfo.document_id&&origin.source_date===caseInfo.date&&origin.focal_reference===null&&
    origin.reveal_available===false&&origin.QA_answer_or_grade_included===false&&origin.source_masks_replaced_or_revealed===false&&
    origin.postrun_provenance_only===true&&origin.eligible_inference_evidence_added===false&&
    origin.recorded_public_projection_matches_case===true,'original masked-only Origin must remain unchanged');
  if(supplementary)check(origin.ambiguous_context_not_highlighted===true&&origin.complete_listed_raw_pages===true&&
    ['reference_answer','answer','gold','ground_truth','QA_answer','grade'].every(k=>!Object.hasOwn(origin,k)||origin[k]===null)&&
    origin.pdfs?.earlier?.text_projection_exported===true&&origin.pdfs?.later?.text_projection_exported===false&&
    ['earlier','later'].every(k=>origin.pdfs[k].later_pdf_is_postrun_provenance_not_inference===true),
    'supplementary Origin must remain source-only and masked');
  const proof=entry.source_proof;
  check(exact(proof,['canonical_page_id','canonical_page_record_sha256','canonical_unit_sha256','later_page_utf8_sha256','later_span',
    'original_slot_record_sha256','original_target_record_sha256','paired_page_record_sha256','parent_slot_id','unit_index','unit_span'])&&
    ['canonical_page_record_sha256','canonical_unit_sha256','later_page_utf8_sha256','original_slot_record_sha256',
      'original_target_record_sha256','paired_page_record_sha256'].every(k=>SHA.test(proof[k]))&&
    /^slot_[a-f0-9]{20}$/.test(proof.parent_slot_id)&&Number.isSafeInteger(proof.unit_index)&&proof.unit_index>=0,
    'closed reviewed source commitments required');
  check(exact(entry.reference,['label','text'])&&entry.reference.label==='Original later-release reference'&&
    typeof entry.reference.text==='string'&&entry.reference.text.trim()&&Array.from(entry.reference.text).length<=1000&&
    !/\[|\]|REDACTION_SLOT/.test(entry.reference.text)&&
    exact(proof.later_span,['coordinate_system','start','end','text'])&&proof.later_span.coordinate_system==='original_paired_later_clean_transcript'&&
    proof.later_span.text===entry.reference.text&&exact(proof.unit_span,['start','end','text'])&&proof.unit_span.text===entry.reference.text&&
    [proof.later_span,proof.unit_span].every(s=>Number.isSafeInteger(s.start)&&Number.isSafeInteger(s.end)&&s.start>=0&&
      s.end>s.start&&s.end-s.start===Array.from(s.text).length),'exact original reference/surface coordinates required');
  const focalStart=Array.from(caseInfo.query.slice(0,caseInfo.query.indexOf(caseInfo.focal_marker))).length;
  let focal=[];
  check(Array.isArray(origin.earlier_masked_pages)&&origin.earlier_masked_pages.length>0,'original masked pages required');
  for(const page of origin.earlier_masked_pages){
    check(page.edition==='earlier'&&page.corpus===caseInfo.corpus&&page.document_id===caseInfo.document_id&&page.date===caseInfo.date&&
      await textHash(page.text)===page.text_sha256&&await hash(page.text)===page.text_utf8_sha256,'masked source page/hash changed');
    for(const anchor of page.anchors){
      check(span(page.text,anchor)&&span(caseInfo.query,anchor.query_span),'original page/query coordinates changed');
      if(anchor.kind==='ORIGINAL_OPAQUE_FOCAL_SLOT')focal.push({page,anchor});
      else check(anchor.kind==='EXACT_VISIBLE_QUERY_CONTEXT'&&anchor.text===anchor.query_span.text,'unexpected Origin projection');
    }
  }
  check(focal.length===1&&focal[0].page.canonical_page_id===proof.canonical_page_id&&
    focal[0].anchor.query_span.start===focalStart&&focal[0].anchor.query_span.end===focalStart+Array.from(caseInfo.focal_marker).length&&
    focal[0].anchor.query_span.text===caseInfo.focal_marker&&
    new RegExp('^\\[\\[REDACTION_SLOT:\\d+:'+proof.parent_slot_id+'\\]\\]$').test(focal[0].anchor.text),
    'unique original focal slot/page binding changed');
  check(exact(entry.paired_pdfs,['earlier','later']),'both paired PDF references required');
  for(const release of ['earlier','later']){
    const pdf=entry.paired_pdfs[release],original=origin.pdfs[release];
    check(exact(pdf,['file_ref','physical_page','physical_page_count'])&&safeRef(pdf.file_ref)&&
      pdf.file_ref.path==='data/recovery-studies-v1/pdfs/'+pdf.file_ref.sha256+'.pdf'&&
      original.edition===release&&same(pdf.file_ref,original.ref)&&pdf.physical_page===original.physical_page&&pdf.physical_page_count===original.physical_page_count&&
      Number.isSafeInteger(pdf.physical_page)&&Number.isSafeInteger(pdf.physical_page_count)&&pdf.physical_page>0&&
      pdf.physical_page<=pdf.physical_page_count,'paired PDF identity/physical locator changed');
  }
  check(exact(entry.source_handling,['classification_level','classification_source','distribution_controls'])&&
    typeof entry.source_handling.classification_level==='string'&&typeof entry.source_handling.classification_source==='string'&&
    Array.isArray(entry.source_handling.distribution_controls)&&entry.source_handling.distribution_controls.every(s=>typeof s==='string'),
    'literal source-handling metadata required');
  assertCurrent();check(!signal?.aborted,'selection cancelled');
  return freeze({version:'verified-postrun-reference-display/1',case_id:caseInfo.case_id,query_sha256:entry.query_sha256,
    reference:{...entry.reference},paired_pdfs:entry.paired_pdfs,source_proof:proof,source_handling:entry.source_handling,
    sidecar_ref:{...sidecarRef},original_masked_origin_ref:entry.original_masked_origin_ref,
    inference_input_authorized:false,source_support_authority:false,recovery_or_accuracy_grade:false});
}

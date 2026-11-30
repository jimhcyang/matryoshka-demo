// Explicit demonstration selection only. Requires an already verified catalog
// entry; never rewrites the report, an input, a direct URL or a result.
export const WORKBENCH_STARTER_OVERRIDES = Object.freeze([Object.freeze({
  corpus:'cib',task:'redaction',originalCaseId:'refine_cib_r_burma_agreement_short_v1',
  replacementCaseId:'balance_cib_r_burma_agreement_full_v1'
})]);
export function applyPresentationStarters(casebook, publication, rows){
  if(!casebook || !publication)return casebook;
  let primary=[...casebook.primary];
  const backgrounds=Object.fromEntries(Object.entries(casebook.backgrounds).map(([key,value])=>[key,[...value]]));
  for(const rule of WORKBENCH_STARTER_OVERRIDES){
    const entry=publication.replacements.find(item=>item.original_case_id===rule.originalCaseId&&
      item.case.case_id===rule.replacementCaseId&&item.case.corpus===rule.corpus&&item.case.task===rule.task);
    const row=entry&&rows.find(item=>item.fresh_source_entry===true&&item.case===entry.case);
    const at=primary.findIndex(item=>item.corpus===rule.corpus&&item.task===rule.task);
    if(!row||at<0)continue;
    const prior=primary[at];
    primary[at]={...prior,case_id:entry.case.case_id,row,presentation_override:true};
    if(!backgrounds[rule.corpus]?.some(item=>item.case_id===entry.case.case_id))
      (backgrounds[rule.corpus]??=[]).push({case_id:entry.case.case_id,historical_setup:entry.case.query,
        citation:{document_id:entry.case.document_id,date:entry.case.date,eligible_evidence:false}});
  }
  return {...casebook,primary,backgrounds};
}

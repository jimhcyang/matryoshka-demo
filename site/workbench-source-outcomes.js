// Outcomes repeat verified source accounts; they do not recompute decisions.
import {evidenceProofIdentity,outcomeDirection} from './evidence-outcomes.js?v=20261201-final1';

const list=value=>Array.isArray(value)?value:[];
const numeric=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;

// Only exact owner/account/source matches supply a display contribution. A unit's
// aggregate maximum must not be borrowed by a quotation from another document.
export function sourceAccountContribution(data,{path,outcome,citation}){
  const task=data.task==='reconstruction'?'mosaic':data.task,sign=outcomeDirection(path?.direction);
  if(!sign||outcome?.task!==task||path.candidate_or_atom_id!==outcome.owner_id)return null;
  if(task!=='redaction'&&(outcome.kind==='COMPLETE'?'SUPPORT':outcome.kind)!==sign)return null;
  const owner=task==='redaction'?list(data.candidates).find(candidate=>
    path.candidate_or_atom_id===data.selectedReadingId+'/'+candidate.id&&outcome.reading_id===data.selectedReadingId&&outcome.fill===candidate.fill):
    list(data.units).find(unit=>unit.id===outcome.owner_id&&unit.id===outcome.fact_id&&path.query_atom_id===unit.id);
  if(!owner||task==='mosaic'&&outcome.kind==='COMPLETE'&&owner.complete!==true||
    !list(owner.proofs).some(proof=>evidenceProofIdentity(proof)===evidenceProofIdentity(citation))||
    !list(path.decision_source_refs?.length?path.decision_source_refs:path.source_refs).some(proof=>
      evidenceProofIdentity(proof)===evidenceProofIdentity(citation)))return null;
  const accounts=list(owner.details?.accounts).filter(account=>{
    if(account.eligibilityHeld===true||account.temporal_eligibility_hold||outcomeDirection(account.direction)!==sign||
      ![account.proof,account.qualification].some(proof=>proof&&evidenceProofIdentity(proof)===evidenceProofIdentity(citation)))return false;
    const raw=account.raw_account;
    if(raw&&(outcomeDirection(raw.effective_direction??raw.direction)!==sign||
      ![raw.citation,raw.qualification_citation].some(proof=>proof&&evidenceProofIdentity(proof)===evidenceProofIdentity(citation))||
      raw.context_priority_index!==account.score))return false;
    if(account.context_priority_index!=null&&account.context_priority_index!==account.score)return false;
    return true;
  });
  if(!accounts.length)return null;
  if(task==='redaction')return numeric(owner.priority)?owner.priority:null;
  const scores=accounts.map(account=>account.score).filter(numeric);
  return scores.length?Math.max(...scores):null;
}

export function sourceAccountOutcomes(data,map){
  const task=data.task==='reconstruction'?'mosaic':data.task,rows=new Map();
  if(task==='redaction'&&(typeof data.selectedReadingId!=='string'||!data.selectedReadingId.trim()||
    map.trace?.reading_id!==data.selectedReadingId))return {version:'evidence-map-outcomes/1',rows:[]};
  const facts=new Set(list(data.facts).map(fact=>fact.id));
  const reading=map.trace?.reading_id||data.selectedReadingId;
  const candidates=list(data.candidates),units=list(data.units);
  for(const path of list(map.trace?.paths)){
    const direction=outcomeDirection(path.direction);
    if(!direction)continue;
    const owner=task==='redaction'
      ?candidates.find(candidate=>path.candidate_or_atom_id===reading+'/'+candidate.id)
      :units.find(unit=>unit.id===path.candidate_or_atom_id);
    if(!owner||task!=='redaction'&&(!facts.has(path.query_atom_id)||path.query_atom_id!==owner.id))continue;
    if(task==='mosaic'&&direction==='SUPPORT'&&owner.complete!==true)continue;
    const owned=new Set(list(owner.proofs).map(evidenceProofIdentity));
    const citations=list(path.decision_source_refs?.length?path.decision_source_refs:path.source_refs)
      .filter(proof=>typeof proof==='object'&&owned.has(evidenceProofIdentity(proof)));
    if(!citations.length)continue;
    const kind=task==='redaction'?'CANDIDATE':task==='mosaic'&&direction==='SUPPORT'?'COMPLETE':direction;
    const id=JSON.stringify([task,path.candidate_or_atom_id,kind]);
    if(!rows.has(id))rows.set(id,{id,task,owner_id:path.candidate_or_atom_id,kind,bindings:[],
      ...(task==='redaction'?{reading_id:reading,fill:owner.fill}:{fact_id:path.query_atom_id})});
    const row=rows.get(id);
    for(const citation of citations)if(!row.bindings.some(binding=>binding.path_id===path.id&&
      evidenceProofIdentity(binding.citation)===evidenceProofIdentity(citation)))row.bindings.push({path_id:path.id,citation});
  }
  return {version:'evidence-map-outcomes/1',rows:[...rows.values()]};
}

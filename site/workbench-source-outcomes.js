// Outcomes repeat verified source accounts; they do not recompute decisions.
import {evidenceProofIdentity,outcomeDirection} from './evidence-outcomes.js?v=20261201-closure1';

const list=value=>Array.isArray(value)?value:[];

export function sourceAccountOutcomes(data,map){
  const task=data.task==='reconstruction'?'mosaic':data.task,rows=new Map();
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

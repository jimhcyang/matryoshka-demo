// A presentation of recorded source accounts, never a new retrieval certificate.
import {mountEvidenceMap} from './evidence-map.js?v=20261201-final1';
import {sourceAccountOutcomes,sourceAccountContribution} from './workbench-source-outcomes.js?v=20261201-final1';

export function mountSourceAccountMap(host,{data,onSource,onKG,onDetails,formatText,assertCurrent}){
  assertCurrent();const map=data.map;
  if(!map||!Array.isArray(map.trace?.paths))throw Error('Verified source-account map required');
  const view=mountEvidenceMap(host,{...map,task:data.task==='reconstruction'?'mosaic':data.task,
    outcomes:sourceAccountOutcomes(data,map),candidateLabels:data.candidates,formatText,onSource:proof=>{assertCurrent();onSource(proof);},
    contributionWeight:context=>{assertCurrent();return sourceAccountContribution(data,context);},
    onNode:record=>{
      assertCurrent();
      const step=map.trace.steps?.find(step=>step.kind==='SOURCE_CONNECTION'&&step.nodes?.some(node=>node.id===record.id));
      const path=step&&map.trace.paths.find(path=>path.steps?.includes(step.id));
      const proof=path&&(path.decision_source_refs?.[0]||path.source_refs?.[0]);
      if(proof&&typeof onKG==='function')return onKG(proof);
      if(record.bindings?.length)return onDetails?.({title:record.fill||record.kind,
        text:record.reason||record.kind,details:{fact_id:record.fact_id,fill:record.fill,decision:record.kind}});
      onDetails?.(record);
    },
    onEdge:edge=>{
      assertCurrent();onDetails?.({title:edge.record?.relation||'Source account',
        text:edge.record?.kind==='SOURCE'?'Source-verified graph connection.':'This connects a fact, quotation or recorded decision in the evidence map.',
        kind:edge.kind,source:edge.source,target:edge.target,proof:edge.citation});
    }});
  host.dataset.mapMethod='RECORDED_SOURCE_ACCOUNTS';
  host.dataset.originalTraversalClaimed='false';
  const help=host.querySelector('[data-testid="evidence-map-provenance-help"]');if(help)help.hidden=true;
  const compact=host.querySelector('[data-testid="evidence-map-compact"]');
  if(compact){compact.checked=true;compact.dispatchEvent(new Event('change'));}
  return view;
}

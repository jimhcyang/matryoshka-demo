// Home navigation only. No output, status, rank or source-policy changes.
import {HOME_CURATION} from './home-curation-v1.js?v=20261201-closure1';
export const CIB_STARTER_ORIGINAL_CASE_ID='refine_cib_r_burma_agreement_short_v1';
export const HOME_CORPORA=[['iran','Iran cables'],['vietnam','Vietnam cables'],['cib','Central Intelligence Bulletins']];
export const HOME_TASKS=[['mosaic','Mosaic'],['hypothesis','Hypothesis'],['redaction','Redaction']];
const require=(ok,message)=>{if(!ok)throw Error('Home catalog: '+message);};
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const sameCase=(a,b)=>['case_id','corpus','task','query','date','document_id','focal_marker'].every(k=>a[k]===b[k]);
const sameRef=(a,b)=>a&&b&&['path','sha256','bytes'].every(k=>a[k]===b[k]);

// Parent Workbench integration may reuse this selection; it never removes records.
export function homeCurationSelection(publication,{publicationRef,curation=HOME_CURATION}={}){
  require(curation?.version==='home-presentation-curation/1'&&sameRef(publicationRef,curation.publication_ref),'curation publication differs');
  const selected=curation.selected_additional_case_ids,reserves=curation.reserve_case_ids;
  require(Array.isArray(selected)&&selected.length===12&&Array.isArray(reserves)&&reserves.length===2&&
    new Set([...selected,...reserves]).size===14,'curation partition differs');
  require(Array.isArray(curation.case_bindings)&&curation.case_bindings.length===14&&
    new Set(curation.case_bindings.map(b=>b.case_id)).size===14,'curation bindings differ');
  const entries=new Map(publication.entries.map(e=>[e.case.case_id,e]));
  for(const id of [...selected,...reserves]){
    const entry=entries.get(id),binding=curation.case_bindings.find(b=>b.case_id===id);
    require(entry&&binding&&entry.case.corpus==='cib'&&entry.case.task==='redaction'&&
      binding.decision===(reserves.includes(id)?'RESERVE':'SELECTED')&&
      ['original_case_id','run_id','source_method_sha256','query_sha256'].every(k=>binding[k]===entry[k])&&
      sameRef(binding.wire_ref,entry.wire_ref),'curation source binding differs');
  }
  return freeze({selected_additional_case_ids:[...selected],reserve_case_ids:[...reserves],
    unknown_answer_case_id:curation.unknown_answer_case_id});
}

export function homeCaseURL(record){
  require(typeof record?.case_id==='string'&&/^[A-Za-z0-9_-]+$/.test(record.case_id),'explicit case required');
  return 'workbench-v6.html?'+new URLSearchParams({[record.historical?'recovery':'case']:record.case_id,arm:'A'});
}

export function buildHomeCatalog(report,publication,{historicalCases=[],episodeGroups=[],publicationRef,curation=HOME_CURATION}={}){
  require(Array.isArray(report?.cases)&&Array.isArray(publication?.entries)&&publication.entries.length>0,'verified current catalogs required');
  const selection=homeCurationSelection(publication,{publicationRef,curation});
  const base=new Map(report.cases.map(row=>[row.case.case_id,row]));
  const historical=new Map(historicalCases.map(row=>[row.case_id,row]));
  require(base.size===report.cases.length&&historical.size===historicalCases.length,'duplicate originals');
  const records=publication.entries.map(entry=>{
    const isHistorical=entry.original_catalog_kind==='HISTORICAL_RECOVERY_TEN';
    require(isHistorical||entry.original_catalog_kind==='BASE_REPORT','known original catalog required');
    const original=isHistorical?historical.get(entry.original_case_id):base.get(entry.original_case_id);
    require(original,'published entry has no original metadata');
    if(isHistorical)require(entry.replacement===false&&entry.case.case_id===original.case_id&&entry.case.corpus===original.corpus&&entry.case.task==='redaction','historical identity differs');
    else{
      require(entry.case.corpus===original.case.corpus&&entry.case.task===original.case.task&&entry.case.date===original.case.date&&
        entry.case.document_id===original.case.document_id,'original identity differs');
      require(entry.replacement?entry.case.case_id!==entry.original_case_id:sameCase(entry.case,original.case),'replacement identity differs');
    }
    const title=isHistorical?original.title:original.presentation_title;
    require(typeof title==='string'&&title.trim(),'published title required');
    const record={case_id:entry.case.case_id,original_case_id:entry.original_case_id,corpus:entry.case.corpus,task:entry.case.task,
      title:title.trim(),historical:isHistorical,starter:original.selected_demo===true,
      unknownStudy:!isHistorical&&(original.collection==='withheld_delegation'||original.reference_answer_kind==='unknown_still_withheld')};
    return {...record,href:homeCaseURL(record)};
  });
  const ids=new Set(records.map(r=>r.case_id));require(ids.size===records.length,'duplicate published cases');
  const hidden=new Set(),seen=new Set();
  for(const group of episodeGroups){
    require(Array.isArray(group.case_ids)&&group.case_ids.includes(group.preferred_case_id),'reviewed episode representative required');
    const present=records.filter(r=>group.case_ids.includes(r.case_id));
    if(present.length<2)continue;
    require(present.some(r=>r.case_id===group.preferred_case_id)&&present.every(r=>r.corpus===present[0].corpus&&r.task===present[0].task),'episode group differs');
    for(const r of present){require(!seen.has(r.case_id),'overlapping episode groups');seen.add(r.case_id);
      if(r.case_id!==group.preferred_case_id)hidden.add(r.case_id);}
  }
  const active=records.filter(r=>!hidden.has(r.case_id));
  const corpora=HOME_CORPORA.map(([corpus,title])=>{
    const story=(Array.isArray(report.investigations)?report.investigations:[]).find(row=>row.corpus===corpus);
    const tasks=HOME_TASKS.map(([task,label])=>{
      const matches=active.filter(row=>row.corpus===corpus&&row.task===task&&!row.unknownStudy&&
        (corpus==='cib'&&task==='redaction'?row.original_case_id===CIB_STARTER_ORIGINAL_CASE_ID:row.starter));
      require(matches.length===1,'one current '+corpus+'/'+task+' starter required');
      return {...matches[0],label};
    });
    require(typeof story?.title==='string'&&story.title,'verified narrative title required');
    return {corpus,title,narrative:story.title,graphHref:'graph-full-v6.html?'+new URLSearchParams({corpus}),tasks};
  });
  const ordinary=active.filter(row=>row.corpus==='cib'&&row.task==='redaction'&&!row.unknownStudy&&row.original_case_id!==CIB_STARTER_ORIGINAL_CASE_ID);
  require(ordinary.length===14&&ordinary.every(r=>[...selection.selected_additional_case_ids,...selection.reserve_case_ids].includes(r.case_id)),'curation does not cover current additional cases');
  const additional=selection.selected_additional_case_ids.map(id=>ordinary.find(row=>row.case_id===id));
  const reserves=selection.reserve_case_ids.map(id=>ordinary.find(row=>row.case_id===id));
  const delegation=active.filter(row=>row.unknownStudy);
  require(delegation.length===1&&delegation[0].case_id===selection.unknown_answer_case_id,'unknown-answer study differs');
  const shown=[...corpora.flatMap(c=>c.tasks),...additional,...delegation];
  const accounted=[...shown,...reserves];
  require(new Set(accounted.map(r=>r.case_id)).size===accounted.length&&accounted.length===active.length,'current inputs must be presented or reserved exactly once');
  return freeze({corpora,additional,reserves,delegation,case_ids:active.map(r=>r.case_id),presented_case_ids:shown.map(r=>r.case_id),
    aliases:records.filter(r=>hidden.has(r.case_id)),
    counts:{current:active.length,presented:shown.length,reserves:reserves.length,corpusTasks:corpora.reduce((n,c)=>n+c.tasks.length,0),
      additional:additional.length,delegation:delegation.length,redactionDemonstrations:additional.length+corpora.length}});
}

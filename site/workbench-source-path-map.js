// Projection of producer-issued inspection guides, not a retrieval or evidence compiler.
import {assertInspectionGuide} from './workbench-evidence-navigation.js?v=20261201-closure1';
import {savedSourceScope} from './saved-source-policy.js?v=20261201-closure1';
import {evidenceProofIdentity} from './evidence-outcomes.js?v=20261201-closure1';

const list=value=>Array.isArray(value)?value:[];
const check=(value,message)=>{if(!value)throw Error('Source path map: '+message);};
const encode=value=>Array.isArray(value)?'['+value.map(encode).join(',')+']':value&&typeof value==='object'?
  '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+encode(value[key])).join(',')+'}':JSON.stringify(value);
const canonical=value=>encode(value).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const equal=(a,b)=>canonical(a)===canonical(b);
export const sourceGraphProofKey=evidenceProofIdentity;

async function queryHash(query){
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(query))))]
    .map(value=>value.toString(16).padStart(2,'0')).join('');
}

function ownCitation(citation,proof){
  return citation?.canonical_page_id===proof.canonical_page_id&&citation.document_id===proof.document_id&&
    citation.date===proof.date&&citation.page_sha256===proof.page_sha256&&
    Number.isSafeInteger(citation.start)&&Number.isSafeInteger(citation.end)&&
    citation.start>=proof.start&&citation.end<=proof.end&&citation.end>citation.start&&
    Array.from(proof.text).slice(citation.start-proof.start,citation.end-proof.start).join('')===citation.text;
}

function catalogCitation(guide,edge,proof){
  const route=guide.source_graph_path;
  if(!route)return false;
  // assertInspectionGuide replays the route capability and its protected source inventory.
  check(route.version==='verified-source-graph-path/1'&&route.route_mode==='POSTSELECTION_SOURCE_INSPECTION'&&
    route.original_traversal_claimed===false&&sourceGraphProofKey(route.proof)===sourceGraphProofKey(proof)&&
    list(route.edges).some(record=>equal(record,edge)),'catalog edge is outside this producer-bound route');
  const citation=edge.citation,page=list(route.source_pages).find(page=>page.id===citation?.canonical_page_id);
  return page&&citation.document_id===page.document_id&&citation.date===page.date&&citation.page_sha256===page.source_sha256&&
    Number.isSafeInteger(citation.start)&&Number.isSafeInteger(citation.end)&&citation.start>=0&&
    citation.end>citation.start&&citation.end<=Array.from(page.text).length&&
    Array.from(page.text).slice(citation.start,citation.end).join('')===citation.text;
}

function sourceActions(guide,proof){
  const key=sourceGraphProofKey(proof),sources=list(guide.sources).filter(source=>sourceGraphProofKey(source.proof)===key);
  check(sources.length===1,'guide quotation is foreign or ambiguous');
  const blocks=[];let block=[];
  for(const action of guide.actions){
    block.push(action);
    if(action.kind==='SOURCE_READOUT'){blocks.push(block);block=[];}
  }
  check(!block.length,'guide has an unterminated source route');
  const selected=blocks.filter(actions=>sourceGraphProofKey(actions.at(-1).proof)===key);
  check(selected.length===1,'exact source readout is foreign or ambiguous');
  const actions=selected[0].filter(action=>action.kind==='SOURCE_CONNECTION');
  const all=list(guide.actions).filter(action=>action.kind==='SOURCE_CONNECTION');
  check(new Set(all.map(action=>action.edge?.id)).size===guide.graph_hop_count&&
    all.length===guide.source_connection_step_count,'guide source-edge inventory changed');
  let previous=null;
  const seen=new Set();
  for(const action of actions){
    const edge=action.edge,from=action.from_node_id,to=action.node_id,browser=action.browser_edge;
    check(edge?.kind==='SOURCE'&&edge.route_class==='SOURCE_ASSERTION'&&typeof edge.id==='string'&&edge.id&&
      typeof edge.relation_evidence_id==='string'&&edge.relation_evidence_id&&!edge.slot_navigation&&!edge.investigative_only,
      'action is not a native SOURCE assertion');
    check(from!==to&&action.previous_node?.id===from&&action.node?.id===to&&
      [edge.source,edge.target].includes(from)&&[edge.source,edge.target].includes(to)&&
      action.reverse_lookup===(edge.source!==from)&&action.graph_hops===1,'source traversal endpoints or reverse lookup changed');
    check(guide.source_graph_path?catalogCitation(guide,edge,proof):list(edge.citations).some(citation=>ownCitation(citation,proof)),
      'edge does not own its producer-bound exact source quotation');
    check(browser&&((browser.source===edge.source&&browser.target===edge.target)||
      (browser.target===edge.source&&browser.source===edge.target))&&browser.channel_counts?.explicit_relation>0&&
      !browser.slot_navigation&&!browser.investigative_only,'native edge lost its real browser connection');
    check(!seen.has(edge.id)&&(!previous||previous===from),'source actions do not form one unambiguous walk');
    seen.add(edge.id);previous=to;
  }
  return actions;
}

/** No fetch or mutable authority injection: only the producer's WeakMap can issue a guide. */
export async function attachSourceGraphPaths(map,guideByProof){
  check(map?.trace&&Array.isArray(map.trace.paths)&&Array.isArray(map.trace.steps),'source map trace required');
  check(guideByProof instanceof Map,'guideByProof must be a Map of exact proof keys');
  if(!guideByProof.size)return {...map,trace:{...map.trace,paths:[...map.trace.paths],steps:[...map.trace.steps]}};
  const context=map.inspectionContext,{caseInfo,config,binding,sourcePolicy}=context||{};
  check(caseInfo&&typeof caseInfo.case_id==='string'&&typeof caseInfo.query==='string'&&typeof config==='string'&&
    binding&&sourcePolicy,'explicit case/config/binding/sourcePolicy context required');
  const snapshot=canonical([map,context]);
  const scope=savedSourceScope(caseInfo,sourcePolicy);
  if(caseInfo.document_id==='')scope.whole_origin_excluded=null;
  check(map.sourcePolicy==null||equal(map.sourcePolicy,sourcePolicy),'map source policy differs from its caller context');
  const querySHA=await queryHash(caseInfo.query),used=new Set(),steps=[...map.trace.steps],paths=[],notes=[];
  check(canonical([map,context])===snapshot,'map changed during query binding');
  const ids=new Set(steps.map(step=>step.id)),pathIds=new Set();
  for(const path of map.trace.paths){
    check(typeof path.id==='string'&&!pathIds.has(path.id),'path IDs must be unique');pathIds.add(path.id);
    const lookup=map.trace.sources||map.trace.source_refs_by_id||{};
    const final=list(path.decision_source_refs?.length?path.decision_source_refs:path.source_refs)
      .map(proof=>typeof proof==='string'?lookup[proof]:proof);
    check(final.every(proof=>proof&&typeof proof.text==='string'),'source path has unresolved final proof');
    const proofs=[...new Map(final.map(proof=>[sourceGraphProofKey(proof),proof])).values()];
    const supplied=proofs.filter(proof=>guideByProof.has(sourceGraphProofKey(proof)));
    if(!supplied.length){paths.push(path);continue;}
    for(const proof of supplied){
      const guide=assertInspectionGuide(guideByProof.get(sourceGraphProofKey(proof)));used.add(guide);
      check(guide.version==='workbench-evidence-navigation/2'&&guide.route_mode==='POSTSELECTION_SOURCE_INSPECTION'&&
        guide.original_traversal_claimed===false&&guide.case_id===caseInfo.case_id&&guide.corpus===caseInfo.corpus&&
        guide.config===config&&guide.query_sha256===querySHA&&equal(guide.resource_binding,binding)&&
        equal(guide.viewer.resource_binding,binding)&&equal(guide.scope,scope),'guide case/query/resource/scope differs');
      sourceActions(guide,proof);
    }
    // The existing renderer accepts one walk per path. Never join unrelated proof routes.
    if(proofs.length!==1){paths.push(path);notes.push({path_id:path.id,reason:'MULTI_PROOF_PATH_LEFT_UNCHANGED'});continue;}
    const proof=proofs[0],guide=guideByProof.get(sourceGraphProofKey(proof)),actions=sourceActions(guide,proof);
    if(!actions.length){paths.push(path);continue;}
    const originalSteps=list(path.steps).map(id=>map.trace.steps.find(step=>step.id===id));
    check(path.original_traversal_claimed!==true&&(!path.graph_hops||path.graph_hops===0)&&
      originalSteps.every(step=>step&&list(step.edges).length===0),'existing graph traversal cannot be silently replaced');
    const added=[];
    for(const [index,action]of actions.entries()){
      const id='source-guide:'+JSON.stringify([path.id,action.edge.id,index]);
      check(!ids.has(id),'source guide step ID collides');ids.add(id);added.push(id);
      steps.push({id,kind:'SOURCE_CONNECTION',label:action.title,
        nodes:[action.previous_node,action.node],
        edges:[{...action.edge,traversal_from:action.from_node_id,traversal_to:action.node_id,
          reverse_lookup:action.reverse_lookup,browser_edge:action.browser_edge}],
        source_refs:[proof],inspection_only:true,original_traversal_claimed:false});
    }
    paths.push({...path,steps:[...list(path.steps),...added],graph_hops:new Set(actions.map(action=>action.edge.id)).size,
      route_mode:'POSTSELECTION_SOURCE_INSPECTION',original_traversal_claimed:false});
  }
  for(const guide of used)assertInspectionGuide(guide);
  check(canonical([map,context])===snapshot,'source map changed during projection');
  return {...map,trace:{...map.trace,paths,steps},
    sourceGraphPathNotes:notes};
}

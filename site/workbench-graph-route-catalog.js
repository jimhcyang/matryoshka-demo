/* Finite, byte-pinned postselection source routes. No inference or ambient fetch. */
import {normalizeLiveSourceMethod,liveSourceInspectionBinding} from './workbench-live-source.js?v=20261201-closure1';
import {savedSourcePolicy,savedSourceScope,sourcePagePolicyAllows} from './saved-source-policy.js?v=20261201-closure1';

export const GRAPH_ROUTE_CATALOG_VERSION='source-relation-catalog/1';
const catalogs=new WeakMap(),paths=new WeakMap(),SHA=/^[a-f0-9]{64}$/;
const check=(ok,message)=>{if(!ok)throw Error('Source route catalog: '+message);};
const encode=v=>Array.isArray(v)?'['+v.map(encode).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+encode(v[k])).join(',')+'}':JSON.stringify(v);
const canonical=v=>encode(v).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const equal=(a,b)=>canonical(a)===canonical(b);
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const sha=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
const digest=v=>sha(new TextEncoder().encode(canonical(v)));
const abort=signal=>{if(signal?.aborted)throw new DOMException('Source route cancelled','AbortError');};
const bindingKeys=['corpus','resource_id','graph_id','hierarchy_id','index_sha256','registry_sha256','source_status'];
const proofKeys=['canonical_page_id','document_id','date','page_sha256','start','end','text'];
const sameProof=(a,b)=>proofKeys.every(k=>a?.[k]===b?.[k]);
const veto=/\bNOFORN\b|\bNO\s+FOREIGN\s+DISSEM(?:INATION)?\b/i;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=600&&!/[\u0000-\u001f]/.test(v);

function validRef(ref){
  check(ref&&SHA.test(ref.sha256)&&Number.isSafeInteger(ref.bytes)&&ref.bytes>0&&
    /^data\/graph-route-catalog-v1\/(?:auth|manifests|shards)\/[a-f0-9]{64}\.json(?:\.gz)?$/.test(ref.path),'closed immutable static ref required');
  check(ref.path.endsWith('/'+ref.sha256+(ref.path.endsWith('.gz')?'.json.gz':'.json')),'content-addressed asset name differs');
}
async function readBytes(state,ref,signal){
  validRef(ref);abort(signal);const snapshot=canonical(ref);
  check(ref.bytes<=4*1024*1024,'stored asset bound');
  const raw=await state.fetchBytes(freeze({...ref}),{signal});abort(signal);
  check(raw instanceof Uint8Array&&raw.byteLength===ref.bytes&&canonical(ref)===snapshot,'exact immutable static bytes required');
  check(await sha(raw)===ref.sha256,'stored bytes hash differs');return raw;
}
async function readJSON(state,ref,signal){
  let raw=await readBytes(state,ref,signal);
  if(ref.encoding==='gzip'){
    check(Number.isSafeInteger(ref.decoded_bytes)&&ref.decoded_bytes>0&&ref.decoded_bytes<=4194304&&SHA.test(ref.decoded_sha256),'decoded shard bound/pin');
    const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks=[];let size=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>ref.decoded_bytes){await reader.cancel();throw Error('Source route catalog: decoded bound exceeded');}chunks.push(value);}}
    finally{reader.releaseLock();}
    check(size===ref.decoded_bytes,'decoded byte length differs');raw=new Uint8Array(size);let at=0;
    for(const chunk of chunks){raw.set(chunk,at);at+=chunk.length;}
    check(await sha(raw)===ref.decoded_sha256,'decoded bytes hash differs');
  }
  abort(signal);return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
}

export async function loadGraphRouteCatalog({manifestRef,fetchBytes,signal}={}){
  check(typeof fetchBytes==='function','explicit pinned static-byte transport required');
  validRef(manifestRef);check(manifestRef.path.includes('/manifests/')&&manifestRef.bytes<=1048576,'manifest location/bound');
  const state={fetchBytes,loaded:new Map()},manifest=await readJSON(state,manifestRef,signal);
  check(manifest.version===GRAPH_ROUTE_CATALOG_VERSION&&manifest.scope==='POSTSELECTION_SOURCE_INSPECTION_ONLY'&&
    manifest.original_retrieval_claimed===false&&manifest.label_identity_joins===false&&manifest.cooccurrence_edges_exported===false&&manifest.api_calls===0,'closed source-only manifest required');
  check(equal(Object.keys(manifest.profiles).sort(),['cib_earlier','cib_later','iran_earlier','vietnam_earlier']),'closed profile inventory');
  for(const [key,p]of Object.entries(manifest.profiles)){
    check(p.key===key&&p.binding&&bindingKeys.every(k=>id(p.binding[k]))&&SHA.test(p.binding.index_sha256)&&SHA.test(p.binding.registry_sha256)&&
      p.native_index_ref?.sha256===p.binding.index_sha256&&p.actual_index_ref?.sha256===p.binding.index_sha256&&
      p.coverage?.complete_corpus===false&&p.coverage.kind==='RECORDED_SEED_AND_SELECTED_SOURCE_PAGE_INDUCED_SUBGRAPH'&&
      Array.isArray(p.shards)&&p.shards.length>0&&p.shards.length<=32,'profile binding/coverage invalid');
    check(p.shards.reduce((n,r)=>n+r.decoded_bytes,0)<=20*1024*1024,'profile decoded bound');
  }
  state.manifest=freeze(manifest);state.manifestRef=freeze({...manifestRef});
  const result=freeze({version:GRAPH_ROUTE_CATALOG_VERSION,manifest_sha256:manifestRef.sha256,
    profiles:Object.keys(manifest.profiles),complete_corpus:false});catalogs.set(result,state);return result;
}

async function authorities(state,profile,signal){
  const refs=profile.authority_refs,b=profile.binding;
  const pm=await readJSON(state,refs.proof_manifest,signal),pb=pm.corpora?.[b.corpus]?.binding;
  check(pm.version==='graph-native-node-source-proof-shards/3'&&pm.inspection_only===true&&pm.graph_or_source_modified===false&&
    equal(pb,profile.proof_binding)&&pb.native_graph_id===b.graph_id&&pb.resource_id===(b.corpus==='cib'?b.resource_id:null),'original proof graph/resource differs');
  if(b.corpus!=='cib'){
    check(profile.edition==='earlier'&&pb.index_sha256===b.index_sha256&&b.source_status==='INCUMBENT_NOT_MIGRATED','incumbent binding differs');return null;
  }
  const er=await readJSON(state,refs.execution_registry,signal),context=er.corpora?.cib,registry=context?.native_registry;
  const im=await readJSON(state,refs.index_manifest,signal);
  const erBody={...er};delete erBody.sha256;
  check(er.sha256===b.registry_sha256&&context?.resource_id===b.resource_id&&context.graph_id===b.graph_id&&context.hierarchy_id===b.hierarchy_id&&
    im.index_sha256===b.index_sha256&&im.registry_digest===registry?.registry_digest&&im.resource_id===b.resource_id&&
    profile.native_index_ref.registry_digest===registry.registry_digest&&await digest(erBody)===er.sha256&&
    profile.native_index_ref.manifest?.sha256===refs.index_manifest.sha256&&
    profile.native_index_ref.manifest?.path===refs.index_manifest.original_ref?.path,'actual execution registry/index manifest differs');
  if(profile.edition==='earlier'){
    check((registry.native_source_view||'earlier')==='earlier'&&pb.index_sha256===b.index_sha256,'earlier proof/index differs');return null;
  }
  const parent=await readJSON(state,refs.parent_registry,signal),pim=await readJSON(state,refs.parent_index_manifest,signal);
  check(registry.native_source_view==='later'&&registry.source_view_contract==='public-native-later-source-projection/1'&&
    registry.projection_parent_registry_ref?.sha256===refs.parent_registry.sha256&&
    registry.projection_parent_registry_ref?.path===refs.parent_registry.original_ref?.path&&
    ['corpus','resource_id','alias_id','graph_id','hierarchy_id'].every(k=>id(registry[k])&&registry[k]===parent[k])&&
    (parent.native_source_view||'earlier')==='earlier'&&pim.registry_digest===parent.registry_digest&&
    pim.index_sha256===pb.index_sha256&&pim.resource_id===b.resource_id&&b.index_sha256!==pb.index_sha256,
    'typed later projection parent/index chain differs');
  return freeze({version:'source-inspection-later-parent-bridge/1',source_view_contract:registry.source_view_contract,
    execution_binding:structuredClone(b),proof_parent_binding:structuredClone(pb),
    child_index_manifest_ref:refs.index_manifest,parent_registry_ref:refs.parent_registry,
    parent_index_manifest_ref:refs.parent_index_manifest,postselection_only:true,earlier_index_eligibility_upgraded:false});
}

function replay(proof,page){
  check(page&&proof.canonical_page_id===page.id&&proof.document_id===page.document_id&&proof.date===page.date&&
    proof.page_sha256===page.source_sha256&&Number.isSafeInteger(proof.start)&&Number.isSafeInteger(proof.end)&&
    proof.start>=0&&proof.end>proof.start&&proof.end<=Array.from(page.text).length&&
    Array.from(page.text).slice(proof.start,proof.end).join('')===proof.text,'exact source ownership/span differs');
}
function allowed(page,caseInfo,scope,edition){
  const policy=scope.source_view_policy;
  if(page.corpus!==caseInfo.corpus||!page.permitted||page.edition!==edition||
    !/^\d{4}-\d{2}-\d{2}$/.test(page.date)||
    (policy.date_relation==='<'?page.date>=caseInfo.date:page.date>caseInfo.date)||
    scope.whole_origin_excluded&&page.document_id===scope.whole_origin_excluded)return false;
  if(caseInfo.corpus==='cib')return edition==='later'?policy.id==='later_release_inclusive'&&page.visibility==='later':
    policy.id!=='later_release_inclusive'&&['both','earlier'].includes(page.visibility)&&!['SECRET','TOP SECRET','TOPSECRET'].includes(page.classification);
  return edition==='earlier'&&page.classification==='CONFIDENTIAL'&&page.document_wide_handling_checked===true&&
    page.document_handling_veto===false&&!veto.test(page.text)&&!page.handling.some(x=>veto.test(String(x)));
}

async function loadProfileData(state,key,signal){
  if(state.loaded.has(key))return state.loaded.get(key);
  const profile=state.manifest.profiles[key],pages=new Map(),nodes=new Map(),observations=new Map(),edges=new Map();
  const bridge=await authorities(state,profile,signal);
  for(const pin of profile.shards){
    const packet=await readJSON(state,pin,signal);
    check(packet.version==='source-relation-catalog-shard/1'&&packet.profile===key&&equal(packet.binding,profile.binding),'shard profile binding differs');
    for(const page of packet.pages){
      check(!pages.has(page.id)&&page.corpus===profile.binding.corpus&&page.edition===profile.edition&&page.permitted===true&&
        typeof page.text==='string'&&await digest(page.text)===page.source_sha256&&
        await sha(new TextEncoder().encode(page.text))===page.raw_text_sha256&&Array.isArray(page.handling),'full source page hash/edition differs');
      pages.set(page.id,freeze(page));
    }
    for(const node of packet.nodes){
      check(id(node.id)&&['Entity','Claim','Event'].includes(node.type)&&
        (node.instance_identity_asserted===null||typeof node.instance_identity_asserted==='boolean'),'typed exact node required');
      check(!nodes.has(node.id)||equal(nodes.get(node.id),node),'node identity authority differs across shards');nodes.set(node.id,freeze(node));
    }
    for(const o of packet.observations){
      const page=pages.get(o.citation.canonical_page_id),original=o.original_proof;
      replay(o.citation,page);
      check(!observations.has(o.id)&&nodes.get(o.node_id)?.type===o.node_type&&original?.node_id===o.node_id&&
        original.observation_id===o.observation_id&&original.node_type===o.node_type&&sameProof(original,o.citation)&&
        original.inspection_only===true&&original.source_ascription_only===true&&original.proof_kind==='native_observation_span'&&
        original.browser_node_present!==false,'original node-source witness differs');
      if(original.source_scope_proof){const s=original.source_scope_proof;
        check(Number.isSafeInteger(s.start)&&Number.isSafeInteger(s.end)&&s.start>=0&&s.end<=Array.from(page.text).length&&s.end>s.start&&
          await sha(new TextEncoder().encode(Array.from(page.text).slice(s.start,s.end).join('')))===s.sha256,'native later target hash differs');}
      observations.set(o.id,freeze(o));
    }
    for(const edge of packet.edges){
      const page=pages.get(edge.citation.canonical_page_id);replay(edge.citation,page);
      check(!edges.has(edge.id)&&edge.kind==='SOURCE'&&edge.route_class==='SOURCE_ASSERTION'&&id(edge.relation)&&edge.source!==edge.target&&
        nodes.has(edge.source)&&nodes.has(edge.target)&&edge.id===edge.native?.semantic_edge_id+':'+edge.native?.relation_evidence_id&&
        SHA.test(edge.native?.original_relation_sha256||'')&&edge.historical_relation_certified===false&&edge.identity_equivalence_implied===false,
        'exact native SOURCE assertion required');
      for(const [side,identity]of [['source',edge.source],['target',edge.target]]){
        check(Array.isArray(edge[side+'_witnesses'])&&edge[side+'_witnesses'].length>0,'missing endpoint witness');
        for(const oid of edge[side+'_witnesses']){const o=observations.get(oid);
          check(o?.node_id===identity&&o.citation.canonical_page_id===page.id&&o.citation.page_sha256===page.source_sha256,'edge endpoint witness belongs to another source');}
      }
      edges.set(edge.id,freeze(edge));
    }
  }
  check(pages.size===profile.coverage.pages&&nodes.size===profile.coverage.nodes&&observations.size===profile.coverage.observations&&edges.size===profile.coverage.edges,'catalog inventory differs');
  const result={profile,pages,nodes,observations,edges,bridge};state.loaded.set(key,result);return result;
}

async function loadProfile(state,key,signal){
  state.loading??=new Map();
  if(state.loaded.has(key)){abort(signal);return state.loaded.get(key);}
  if(!state.loading.has(key)){
    // A selection may stop waiting without cancelling another quote's shared static load.
    const pending=loadProfileData(state,key);
    state.loading.set(key,pending);
    pending.then(()=>state.loading.delete(key),()=>state.loading.delete(key));
  }
  const result=await state.loading.get(key);abort(signal);return result;
}

const terms=text=>[...new Set(String(text).toLowerCase().match(/[a-z0-9]{3,}/g)||[])].filter(t=>!new Set(['the','and','that','for','with','was','were','had','has','have','this','from','its','would','could','into','been','their','they']).has(t));
function witnessOverlap(o,proof){return o.citation.canonical_page_id===proof.canonical_page_id&&
  o.citation.page_sha256===proof.page_sha256&&((o.citation.start>=proof.start&&o.citation.end<=proof.end)||
    (o.citation.start<=proof.start&&o.citation.end>=proof.end));}

async function findPath(catalog,{handle,proof,seed,endpointNodeId,maxHops=4,config='llm_readings',signal,assertCurrent=()=>{}}={},excluded=new Set()){
  const state=catalogs.get(catalog);check(state,'catalog did not come from the verified loader');
  check(Number.isSafeInteger(maxHops)&&maxHops>=0&&maxHops<=6,'hop bound');
  check(config==='llm_readings','catalog belongs only to the verified source-method configuration');
  const current=()=>{abort(signal);check(assertCurrent()!==false,'selected input changed');liveSourceInspectionBinding(handle);};current();
  const data=normalizeLiveSourceMethod(handle),binding=liveSourceInspectionBinding(handle),caseInfo=handle.method.public_case;
  check(data.allowedProofs.includes(proof),'quotation not owned by the verified Live handle');
  const selection=()=>[proof,caseInfo,binding,data.sourcePolicy,seed??null,endpointNodeId??null,maxHops,config];
  const original=canonical(selection());
  const ensure=()=>{current();check(canonical(selection())===original,'selected source changed');};
  const policy=savedSourcePolicy(data.sourcePolicy);check(policy.id!=='supplied_documents_inclusive','supplied editions have no catalog profile');
  const scope=savedSourceScope(caseInfo,policy),edition=policy.id==='later_release_inclusive'?'later':'earlier';
  const profile=await loadProfile(state,caseInfo.corpus+'_'+edition,signal);ensure();
  check(equal(profile.profile.binding,binding),'catalog belongs to another exact native execution binding');
  const own=handle.method.source_pages.find(p=>p.id===proof.canonical_page_id);
  check(own&&sourcePagePolicyAllows(own,caseInfo,scope),'owned selected page violates its original source scope');replay(proof,own);
  const page=profile.pages.get(proof.canonical_page_id);
  const base={version:'verified-source-graph-path/1',route_mode:'POSTSELECTION_SOURCE_INSPECTION',original_traversal_claimed:false,
    caseInfo:structuredClone(caseInfo),config,source_policy:structuredClone(policy),execution_binding:structuredClone(binding),
    proof_parent_binding:profile.profile.proof_binding,binding_bridge:profile.bridge,
    manifest_ref:state.manifestRef,coverage:profile.profile.coverage,proof:structuredClone(proof),
    source_support_or_identity_chain_certified:false,excluded_projection_edge_ids:[...excluded]};
  const finish=value=>{ensure();const result=freeze({...base,...value});paths.set(result,{ensure,
    exclude:ids=>{
      const next=new Set(excluded);
      for(const identity of ids){check(profile.edges.has(identity),'excluded edge is not in the exact catalog');next.add(identity);}
      check(next.size<=64,'projection exclusion bound');
      return findPath(catalog,{handle,proof,seed,endpointNodeId,maxHops,config,signal,assertCurrent},next);
    }});return result;};
  if(!page)return finish({status:'SOURCE_NOT_IN_BOUNDED_CATALOG',graph_hop_count:0,nodes:[],edges:[],source_pages:[],endpoint:null,seed:null});
  replay(proof,page);check(allowed(page,caseInfo,scope,edition),'catalog selected source violates scope');
  const eligible=new Map([...profile.observations].filter(([,o])=>allowed(profile.pages.get(o.citation.canonical_page_id),caseInfo,scope,edition)));
  const endpoints=[...eligible.values()].filter(o=>witnessOverlap(o,proof)&&(!endpointNodeId||o.node_id===endpointNodeId));
  endpoints.sort((a,b)=>Number(!['Claim','Event'].includes(a.node_type))-Number(!['Claim','Event'].includes(b.node_type))||
    Number(a.citation.start<proof.start||a.citation.end>proof.end)-Number(b.citation.start<proof.start||b.citation.end>proof.end)||a.node_id.localeCompare(b.node_id));
  if(endpointNodeId)check(endpoints.length,'requested endpoint does not own the exact selected quote');
  if(!endpoints.length)return finish({status:'NO_EXACT_GRAPH_ANCHOR',graph_hop_count:0,nodes:[],edges:[],source_pages:[page],endpoint:null,seed:null});
  const endpoint=endpoints[0],wanted=endpoint.node_id,queryTerms=terms([caseInfo.query,...data.facts.map(f=>f.text)].join('\n'));
  let candidates;
  if(seed){
    const matches=[...eligible.values()].filter(o=>o.node_id===seed.node_id&&sameProof(o.citation,seed.source_proof));
    check(matches.length,'candidate seed has no exact eligible source witness');candidates=matches.map(o=>({o,matched:queryTerms.filter(t=>terms(o.citation.text).includes(t))}));
  }else{
    const best=new Map();
    for(const o of eligible.values()){
      if(o.node_id===wanted)continue;
      const sourceTerms=terms(o.citation.text),matched=queryTerms.filter(t=>sourceTerms.includes(t));
      if(!matched.length)continue;
      const c={o,matched,score:matched.length/Math.sqrt(Math.max(1,sourceTerms.length))};
      if(!best.has(o.node_id)||c.score>best.get(o.node_id).score)best.set(o.node_id,c);
    }
    candidates=[...best.values()].sort((a,b)=>b.score-a.score||a.o.node_id.localeCompare(b.o.node_id)).slice(0,64);
  }
  const adjacency=new Map();
  for(const edge of profile.edges.values())if(!excluded.has(edge.id)&&allowed(profile.pages.get(edge.citation.canonical_page_id),caseInfo,scope,edition)){
    for(const [a,b]of [[edge.source,edge.target],[edge.target,edge.source]]){
      if(!adjacency.has(a))adjacency.set(a,[]);adjacency.get(a).push({next:b,edge});
    }
  }
  for(const list of adjacency.values())list.sort((a,b)=>a.edge.id.localeCompare(b.edge.id));
  let selected=null;
  for(const candidate of candidates){
    const start=candidate.o.node_id,previous=new Map([[start,null]]),depth=new Map([[start,0]]),queue=[start];
    for(let at=0;at<queue.length&&!previous.has(wanted)&&queue.length<10000;at++){
      const identity=queue[at];if(depth.get(identity)>=maxHops)continue;
      for(const step of adjacency.get(identity)||[])if(!previous.has(step.next)){
        if(previous.size>=10000)break;
        previous.set(step.next,{from:identity,edge:step.edge});depth.set(step.next,depth.get(identity)+1);queue.push(step.next);
        if(step.next===wanted)break;
      }
    }
    if(previous.has(wanted)&&wanted!==start){
      const steps=[];let at=wanted;
      while(previous.get(at)){const prior=previous.get(at);steps.push({edge:prior.edge,traversal_from:prior.from,traversal_to:at,reverse_lookup:prior.edge.source!==prior.from});at=prior.from;}
      steps.reverse();selected={candidate,steps};break;
    }
  }
  if(!selected)return finish({status:'QUOTE_OWNED_NODE_ONLY',graph_hop_count:0,nodes:[profile.nodes.get(wanted)],edges:[],source_pages:[page],endpoint,seed:null});
  const nodeIds=[selected.steps[0].traversal_from,...selected.steps.map(s=>s.traversal_to)],pageIds=new Set([page.id,selected.candidate.o.citation.canonical_page_id,...selected.steps.map(s=>s.edge.citation.canonical_page_id)]);
  return finish({status:'PATH',graph_hop_count:selected.steps.length,nodes:nodeIds.map(n=>profile.nodes.get(n)),
    edges:selected.steps.map(s=>({...s.edge,traversal_from:s.traversal_from,traversal_to:s.traversal_to,reverse_lookup:s.reverse_lookup,
      citations:[s.edge.citation],relation_evidence_id:s.edge.native.relation_evidence_id,
      endpoint_witnesses:[...s.edge.source_witnesses,...s.edge.target_witnesses].map(oid=>profile.observations.get(oid))})),
    source_pages:[...pageIds].map(p=>profile.pages.get(p)),endpoint,
    seed:{selection_basis:seed?'EXPLICIT_SOURCE_BOUND_CANDIDATE':'POSTSELECTION_CANDIDATE_SOURCE_SEARCH',
      node_id:selected.candidate.o.node_id,source_proof:selected.candidate.o.citation,observation:selected.candidate.o,
      query_terms:queryTerms,matched_terms:selected.candidate.matched,retrieval_used_this_path:false},
    bounded_search:{max_hops:maxHops,maximum_candidates:64,maximum_visited_nodes:10000,shortest_for_selected_seed:true,globally_shortest_claimed:false}});
}

export function findSourceGraphPath(catalog,options){return findPath(catalog,options);}

export function excludeSourceGraphEdges(value,edgeIds){
  assertSourceGraphPath(value);check(Array.isArray(edgeIds)&&edgeIds.length>0&&edgeIds.length<=64&&edgeIds.every(id),'bounded exact projection exclusions required');
  return paths.get(value).exclude(edgeIds);
}

export function assertSourceGraphPath(value){
  const authority=paths.get(value);check(authority,'route was not produced by the verified catalog');authority.ensure();return value;
}

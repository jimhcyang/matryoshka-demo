// Graph inspection consumes the verified method; it never creates evidence.
import {normalizeLiveSourceMethod,liveSourceInspectionBinding} from './workbench-live-source.js?v=20261202-local1';
import {savedSourceScope} from './saved-source-policy.js?v=20261202-local1';
import {buildInspectionGuide} from './workbench-evidence-navigation.js?v=20261202-local1';
import {loadGraphRouteCatalog,findSourceGraphPath} from './workbench-graph-route-catalog.js?v=20261202-local1';
import {graphRouteManifestRef,methodRouteManifestRef} from './workbench-graph-route-config.js?v=20261202-local1';
import {createMethodRouteCatalogResolver} from './workbench-method-route-catalog.js?v=20261202-local1';
import {createInspectionJSONCache} from './workbench-inspection-cache.js?v=20261202-local1';

export const SOURCE_GRAPH_INDEXES=Object.freeze({
  iran:Object.freeze({url:'./data/source-inspection-v1/iran/manifest.json',content_sha256:'fd35f3aa6131edd0b4027ac4fbe23249ead78b0a6b97c71654ed8b7b681b7260'}),
  vietnam:Object.freeze({url:'./data/source-inspection-v1/vietnam/manifest.json',content_sha256:'d7ab02e78974462334e9c6d5db6bc1b5db119fd940b72e829906d25bf9347c3b'}),
  cib:Object.freeze({url:'./data/source-inspection-v1/cib/manifest.json',content_sha256:'006f944a08c38fa10d898dc19a28c706e4cf3a01b2fba99afb842a1d05385b15'})
});

const memo=new WeakMap();
const transports=new WeakMap();
function sharedInspectionJSON(handle,fetchJSON){
  let byTransport=transports.get(handle);
  if(!byTransport){byTransport=new WeakMap();transports.set(handle,byTransport);}
  if(!byTransport.has(fetchJSON))byTransport.set(fetchJSON,createInspectionJSONCache(fetchJSON));
  return byTransport.get(fetchJSON);
}
const fields=['corpus','canonical_page_id','document_id','date','page_sha256','start','end','text'];
const proofKey=proof=>JSON.stringify(fields.map(key=>proof?.[key]));
const check=(ok,message)=>{if(!ok)throw Error('Source graph path: '+message);};
const catalogForMethod=createMethodRouteCatalogResolver({rootRef:methodRouteManifestRef,defaultRef:graphRouteManifestRef,
  fetchBytes:graphRouteBytes,loadCatalog:loadGraphRouteCatalog});

export async function graphRouteBytes(reference,{signal}={}){
  check(reference&&/^(?:data\/graph-route-catalog-v1\/(?:manifests|auth)\/[a-f0-9]{64}\.json|data\/graph-route-catalog-v1\/shards\/[a-f0-9]{64}\.json\.gz)$/.test(reference.path),
    'unbound route catalog asset');
  check(Number.isSafeInteger(reference.bytes)&&reference.bytes>0&&reference.bytes<=20*1024*1024,'route catalog size exceeds its bound');
  const url=new URL(reference.path,new URL('./',import.meta.url));
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest();request.open('GET',url.href);request.responseType='arraybuffer';request.timeout=60000;
    const cancel=()=>request.abort(),clean=()=>signal?.removeEventListener('abort',cancel);
    request.onprogress=event=>{if(event.loaded>reference.bytes)request.abort();};
    request.onload=()=>{
      clean();const bytes=request.response&&new Uint8Array(request.response);
      if(request.status!==200||request.responseURL!==url.href||!bytes||bytes.length!==reference.bytes)
        reject(Error('Graph route asset size or location differs.'));
      else resolve(bytes);
    };
    request.onerror=request.ontimeout=()=>{clean();reject(Error('Graph route asset unavailable.'));};
    request.onabort=()=>{clean();reject(new DOMException('Graph path cancelled','AbortError'));};
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted)cancel();else request.send();
  });
}

function sourceRouteCatalog(handle){
  liveSourceInspectionBinding(handle);
  return catalogForMethod(handle.method);
}

export function verifiedSourceGraphOptions(handle,proof,{config='llm_readings',assertCurrent=()=>{}}={}){
  check(assertCurrent()!==false,'the selected input is stale');
  const data=normalizeLiveSourceMethod(handle),binding=liveSourceInspectionBinding(handle);
  check(data.allowedProofs.includes(proof),'the quotation is not owned by this verified method');
  const page=handle.method.source_pages.find(value=>value.id===proof.canonical_page_id);
  check(page&&page.source_sha256===proof.page_sha256&&page.document_id===proof.document_id&&page.date===proof.date,
    'the quotation has another source page');
  const original=proofKey(proof),caseInfo=handle.method.public_case;
  const scope=savedSourceScope(caseInfo,data.sourcePolicy);
  if(caseInfo.document_id==='')scope.whole_origin_excluded=null;
  const current=()=>{
    check(assertCurrent()!==false,'the selected input is stale');liveSourceInspectionBinding(handle);
    check(proofKey(proof)===original,'the selected quotation changed');
  };
  const getSourcePage=async selected=>{
    current();check(proofKey(selected)===original,'a different source was requested');
    return Object.freeze({page,resource_binding:binding,source_view_policy:data.sourcePolicy,
      cutoff:caseInfo.date,whole_origin_excluded:scope.whole_origin_excluded});
  };
  return {caseInfo,config,binding,facts:data.facts,proof,sourcePolicy:data.sourcePolicy,
    sourceIndex:SOURCE_GRAPH_INDEXES[caseInfo.corpus],assertCurrent:current,getSourcePage,
    // Missing native incident records are not replaced by invented relationships.
    getNode:async()=>{current();return null;}};
}

export function prepareSourceGraphPath(handle,proof,{fetchJSON,signal,config,assertCurrent}={}){
  const caller=()=>{
    if(signal?.aborted)throw new DOMException('Graph path cancelled','AbortError');
    check(assertCurrent?.()!==false,'the selected input is stale');
  };
  caller();
  // A cached route belongs to its verified method, not a replaced DOM panel.
  // Caller cancellation must not revoke a route shared by another reading.
  const options=verifiedSourceGraphOptions(handle,proof,{config});
  check(typeof fetchJSON==='function','verified graph transport is required');
  const verifiedJSON=sharedInspectionJSON(handle,fetchJSON);
  let cache=memo.get(handle);if(!cache){cache=new Map();memo.set(handle,cache);}
  const key=JSON.stringify([config||'llm_readings',proofKey(proof)]);
  if(!cache.has(key)){
    const pending=(async()=>{
      const catalog=await sourceRouteCatalog(handle);options.assertCurrent();
      const sourceGraphPath=await findSourceGraphPath(catalog,{handle,proof,config:options.config,assertCurrent:options.assertCurrent});
      return buildInspectionGuide({...options,proofs:[proof],fetchJSON:verifiedJSON,sourceGraphPath});
    })();
    cache.set(key,pending);
    pending.catch(()=>{if(cache.get(key)===pending)cache.delete(key);});
  }
  return cache.get(key).then(guide=>{caller();options.assertCurrent();return guide;});
}

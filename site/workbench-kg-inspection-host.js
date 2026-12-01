import {buildInspectionGuide,openInspectionGuide,assertInspectionGuide} from './workbench-evidence-navigation.js?v=20261201-closure1';
import {renderPresentationText} from './workbench-text.js?v=20261201-closure1';

const abort = signal => { if(signal?.aborted)throw new DOMException('Inspection cancelled','AbortError'); };
const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
const bytesJSON = bytes => JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
const canonical=value=>JSON.stringify(value,(key,item)=>item&&typeof item==='object'&&!Array.isArray(item)
  ?Object.fromEntries(Object.keys(item).sort().map(name=>[name,item[name]])):item)
  .replace(/[\u007f-\uffff]/g,char=>'\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'));

// Public graph transport remains separate from retained Live evidence.
export async function inspectionJSON(path,{signal,sha256,wire_sha256,maxBytes=128*1024*1024,maxWireBytes=64*1024*1024}={}){
  abort(signal);
  const root=new URL('./',import.meta.url),url=new URL(path.replace(/^\/(?!\/)/,''),root);
  if(url.origin!==root.origin||!url.href.startsWith(root.href))throw Error('Nonlocal source inspection asset.');
  const relative=url.pathname.slice(root.pathname.length);
  let bytes,wire;
  if(relative.startsWith('api/')||relative.startsWith('graph-assets-v4/')){
    const packet=await globalThis.PublicReplay.verified(url,signal);bytes=packet.decoded;wire=packet.wire;
  }else{
    if(!/^(?:data\/source-inspection-v1\/|graph-source-proofs\/)/.test(relative)||url.search||url.hash)throw Error('Unbound source inspection path.');
    wire=await new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('GET',url.href);xhr.responseType='arraybuffer';xhr.timeout=60000;
      const cancel=()=>xhr.abort(),clean=()=>signal?.removeEventListener('abort',cancel);
      xhr.onprogress=e=>{if(e.loaded>maxWireBytes)xhr.abort();};
      xhr.onload=()=>{clean();if(xhr.status!==200||!xhr.response||xhr.response.byteLength>maxWireBytes)reject(Error('Source inspection asset unavailable or oversized.'));else resolve(new Uint8Array(xhr.response));};
      xhr.onerror=xhr.ontimeout=()=>{clean();reject(Error('Source inspection asset unavailable.'));};
      xhr.onabort=()=>{clean();reject(new DOMException('Inspection cancelled','AbortError'));};
      signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();else xhr.send();
    });
    bytes=wire;
    if(wire[0]===31&&wire[1]===139){
      const stream=new Blob([wire]).stream().pipeThrough(new DecompressionStream('gzip'));
      const reader=stream.getReader(),chunks=[];let size=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();throw Error('Decoded inspection asset is oversized.');}chunks.push(value);}}finally{reader.releaseLock();}
      bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    }
  }
  if(bytes.length>maxBytes||wire.length>maxWireBytes)throw Error('Inspection asset exceeds its bound: '+relative+' ('+bytes.length+'/'+maxBytes+' decoded, '+wire.length+'/'+maxWireBytes+' stored).');
  if(sha256&&await hash(bytes)!==sha256||wire_sha256&&await hash(wire)!==wire_sha256)throw Error('Inspection asset hash differs.');
  abort(signal);return bytesJSON(bytes);
}

function readyBridge(frame,signal){
  return new Promise((resolve,reject)=>{
    const start=performance.now();let timer;
    const clean=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);};
    const cancel=()=>{clean();reject(new DOMException('Inspection cancelled','AbortError'));};
    const poll=()=>{
      try{
        abort(signal);const bridge=frame.contentWindow?.MatryoshkaGraphInspection;
        if(bridge?.describe()?.ready){clean();resolve(bridge);return;}
        if(performance.now()-start>90000){clean();reject(Error('The existing corpus map did not become ready.'));return;}
        timer=setTimeout(poll,100);
      }catch(error){clean();reject(error);}
    };
    signal?.addEventListener('abort',cancel,{once:true});poll();
  });
}

function inspectionDisplayTitle(action){
  const title=action.title;
  if(action.kind!=='SOURCE_CONNECTION'||title!==action.edge?.relation||!/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(title))return title;
  const words=title.toLowerCase().replaceAll('_',' ');return words[0].toUpperCase()+words.slice(1);
}

function labelInspectionGuide(controller,guide){
  controller.element.querySelector('.kg-guide-label').textContent='KG Navigator';
  for(const button of controller.element.querySelectorAll('[data-inspection-step]')){
    const index=Number(button.dataset.inspectionStep),action=guide.actions[index];
    if(action.kind==='SOURCE_CONNECTION')button.textContent=`${index+1}. ${inspectionDisplayTitle(action)}`;
  }
  const status=controller.element.querySelector('.kg-guide-status');
  const update=()=>{
    for(const [index,action]of guide.actions.entries()){
      const display=inspectionDisplayTitle(action);if(display===action.title)continue;
      for(const prefix of ['Opening ',`${index+1} / ${guide.actions.length}: `]){
        if(status.textContent===prefix+action.title)status.textContent=prefix+display;
      }
    }
  };
  const observer=new MutationObserver(update);observer.observe(status,{childList:true,characterData:true,subtree:true});update();
  return ()=>observer.disconnect();
}

export async function mountEvidenceInspection(options){
  const {host,caseInfo,config,binding,facts,proof,sourcePolicy,getSourcePage,getNode,sourceIndex,
    signal,assertCurrent=()=>{},onSource}=options;
  if(typeof onSource!=='function')throw Error('Exact source callback required.');
  const lifetime=new AbortController();let disposed=false,controller=null,observer=null,guide=null,labelCleanup=null;
  const ensure=()=>{abort(lifetime.signal);abort(signal);assertCurrent();};ensure();
  const doc=host.ownerDocument;
  if(!doc.querySelector('link[data-kg-navigation-styles]')){
    const css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('./workbench-kg-navigation.css?v=20261201-closure1',import.meta.url).href;
    css.dataset.kgNavigationStyles='';doc.head.append(css);
  }
  const layout=doc.createElement('div'),canvas=doc.createElement('div'),aside=doc.createElement('aside');
  layout.className='kg-inspection-layout';canvas.className='kg-inspection-canvas';aside.className='kg-inspection-details';
  aside.setAttribute('aria-label','Selected source details');
  const status=doc.createElement('p'),controls=doc.createElement('div'),frame=doc.createElement('iframe');
  controls.className='kg-inspection-navigation';controls.setAttribute('aria-label','Source inspection navigation');
  status.className='kg-inspection-summary';
  const toolbar=doc.createElement('div');toolbar.className='kg-inspection-window-controls';
  toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Navigator view');
  const expand=doc.createElement('button'),fullscreen=doc.createElement('button');
  expand.type=fullscreen.type='button';expand.textContent='Expand';fullscreen.textContent='Fullscreen';
  expand.dataset.testid='kg-expand';fullscreen.dataset.testid='kg-fullscreen';
  expand.setAttribute('aria-pressed','false');fullscreen.setAttribute('aria-pressed','false');
  toolbar.append(expand,fullscreen);
  const drawer=host.closest('.detail-drawer');
  const destroy=()=>{
    if(disposed)return;disposed=true;lifetime.abort();labelCleanup?.();controller?.close();observer?.disconnect();frame.remove();
    signal?.removeEventListener('abort',destroy);doc.removeEventListener('fullscreenchange',syncFullscreen);
    drawer?.classList.remove('workbench-kg-expanded');host.classList.remove('kg-inspection-expanded');
    if(doc.fullscreenElement===host)void doc.exitFullscreen().catch(()=>{});
  };
  const handoff=async selected=>{
    ensure();assertInspectionGuide(guide);
    // onSource may replace this drawer and abort its parent signal synchronously.
    destroy();return onSource(selected);
  };
  const fail=error=>{if(!disposed&&error?.name!=='AbortError')status.textContent=error.message;};
  const syncFullscreen=()=>{fullscreen.setAttribute('aria-pressed',String(doc.fullscreenElement===host));};
  expand.onclick=()=>{ensure();const value=!host.classList.contains('kg-inspection-expanded');
    host.classList.toggle('kg-inspection-expanded',value);drawer?.classList.toggle('workbench-kg-expanded',value);
    expand.setAttribute('aria-pressed',String(value));expand.textContent=value?'Restore':'Expand';};
  fullscreen.disabled=typeof host.requestFullscreen!=='function';
  fullscreen.onclick=()=>{ensure();const pending=doc.fullscreenElement===host?doc.exitFullscreen():host.requestFullscreen();
    void pending.catch(fail);};
  doc.addEventListener('fullscreenchange',syncFullscreen);signal?.addEventListener('abort',destroy,{once:true});
  const readout=doc.createElement('button');readout.type='button';readout.textContent='Inspect source';readout.disabled=true;readout.hidden=true;
  readout.onclick=()=>{if(guide&&!disposed)void handoff(guide.sources[0].proof).catch(fail);};
  frame.title='Knowledge Graph source navigator';frame.className='workbench-kg-frame';frame.dataset.testid='existing-kg-inspection-frame';
  status.textContent='Locating the selected quotation in the corpus map…';status.setAttribute('role','status');
  const sourceTitle=doc.createElement('h3');sourceTitle.textContent='Selected source';
  const citation=doc.createElement('p');citation.className='kg-inspection-citation';citation.textContent=proof.document_id+' · '+proof.date;
  const quote=doc.createElement('blockquote');quote.dataset.testid='inspection-selected-quote';
  const showQuote=selected=>{
    quote.dataset.originalText=selected.text;quote.dataset.rawStart=String(selected.start);quote.dataset.rawEnd=String(selected.end);
    quote.replaceChildren(renderPresentationText(selected.text,{corpus:caseInfo.corpus}));
  };
  const notice=doc.createElement('p');notice.className='kg-inspection-scope';
  notice.textContent='Source graph route';
  notice.title='This route inspects the selected evidence in its bound graph; it does not change the recorded retrieval or verdict.';
  aside.append(controls,status,sourceTitle,citation,quote,readout,notice);
  canvas.append(frame,toolbar);layout.append(canvas,aside);host.classList.add('kg-inspection');host.replaceChildren(layout);
  // Drawer replacement must stop autoplay and iframe work even without a parent abort.
  let connected=host.isConnected;
  if(typeof MutationObserver==='function'){
    observer=new MutationObserver(()=>{connected=connected||host.isConnected;if(connected&&!host.isConnected)destroy();});
    observer.observe(doc.documentElement,{childList:true,subtree:true});
  }
  try{
  guide=options.guide||await buildInspectionGuide({caseInfo,config,binding,facts,proofs:[proof],sourcePolicy,fetchJSON:options.fetchJSON||inspectionJSON,
    signal:lifetime.signal,getSourcePage,getNode,sourceIndex});ensure();assertInspectionGuide(guide);
  if(guide.case_id!==caseInfo.case_id||guide.config!==config||guide.corpus!==caseInfo.corpus||
    canonical(guide.resource_binding)!==canonical(binding)||canonical(guide.scope.source_view_policy)!==canonical(sourcePolicy)||
    guide.query_sha256!==await hash(new TextEncoder().encode(canonical(caseInfo.query)))||guide.sources.length!==1||
    canonical(guide.sources[0].proof)!==canonical(proof))throw Error('The graph route belongs to a different input or source.');
  showQuote(guide.sources[0].proof);
  host.dataset.graphHops=String(guide.graph_hop_count);host.dataset.routeMode=guide.route_mode;
  const url=new URL('./graph-full-v6.html',import.meta.url);
  url.search=new URLSearchParams({corpus:caseInfo.corpus,inspection_embed:'1',level:'evidence',as_of:caseInfo.date,
    release:guide.viewer.view==='current_later'?'later':'earlier'});
  frame.src=url.href;
  const bridge=await readyBridge(frame,lifetime.signal);ensure();
  controller=await openInspectionGuide({guide,host:controls,signal:lifetime.signal,playInterval:2200,
    onOpen:async(action,{signal:actionSignal})=>{ensure();assertInspectionGuide(guide);await bridge.apply(action,{...guide.viewer,
      corpus:guide.corpus,resource_binding:guide.resource_binding},{signal:actionSignal,preserveNeighborhood:true});ensure();},
    inspect:async selected=>{ensure();
      quote.dataset.testid='inspection-endpoint-quote';
      showQuote(selected);readout.disabled=false;readout.hidden=false;readout.focus({preventScroll:true});
    }});
  labelCleanup=labelInspectionGuide(controller,guide);
  status.textContent=guide.graph_hop_count?`${guide.graph_hop_count} source connection${guide.graph_hop_count===1?'':'s'} · selected quotation`:
    guide.actions.some(a=>a.node_id)?'Source node and its community':'Selected source quotation';
  host.dataset.graphHops=String(guide.graph_hop_count);host.dataset.routeMode=guide.route_mode;
  return {guide,controller,destroy};
  }catch(error){destroy();throw error;}
}

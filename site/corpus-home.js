import {loadSavedCatalog} from './narrative-catalog-v1.js?v=20261201-final1';
import {gateWalkthrough} from './narrative-guide-access-v1.js?v=20261201-final1';
import {loadFreshPublication} from './workbench-fresh-saved.js?v=20261201-final1';
import * as freshCatalogRefs from './workbench-fresh-publication-catalog.js?v=20261201-final1';
import {sourceCuratedHomeMetadata} from './home-source-originals.js?v=20261201-final1';
import {loadRecoveryStudies} from './workbench-recovery-studies.js?v=20261201-final1';
import {casebookEpisodeGroups} from './workbench-display-catalog.js?v=20261201-final1';
import {buildHomeCatalog} from './home-catalog-v2.js?v=20261201-final1';
const {manifestRef,reportRef,secondaryCatalogRef,supplementaryCatalogRef=null}=freshCatalogRefs;

const ABOUT={
  cib:'Daily intelligence bulletins bring together political and military reporting. These questions follow alliances, independent nuclear policy and military influence in civilian affairs.',
  iran:"Diplomatic cables follow Iran's political transition. These questions examine civilian authority, military command and competing claims to government.",
  vietnam:'Diplomatic cables record competing offshore claims and military responses. These questions connect island garrisons, naval clashes and proposals for negotiation.'
};
const node=(tag,text,className)=>{const value=document.createElement(tag);if(text!=null)value.textContent=text;if(className)value.className=className;return value;};

function caseCard(record){
  const link=node('a',null,'case-card');link.href=record.href;link.dataset.caseId=record.case_id;
  link.append(node('h3',record.title));return link;
}

function render(model){
  const corpora=document.querySelector('#narrative-stories');
  corpora.replaceChildren(...model.corpora.map(corpus=>{
    const card=node('article',null,'corpus-card');card.dataset.corpus=corpus.corpus;
    card.append(node('h3',corpus.title));
    const about=node('div',null,'corpus-about');about.append(node('p',ABOUT[corpus.corpus]),node('p',corpus.narrative,'corpus-narrative'));
    card.append(about);
    const links=node('nav',null,'corpus-actions');links.setAttribute('aria-label',corpus.title+' destinations');
    const graph=node('a','Knowledge graph');graph.href=corpus.graphHref;graph.setAttribute('aria-label',corpus.title+' knowledge graph');links.append(graph);
    for(const task of corpus.tasks){const link=node('a',task.label);link.href=task.href;link.dataset.caseId=task.case_id;links.append(link);}
    card.append(links);return card;
  }));
  corpora.dataset.status='ready';
  document.querySelector('#additional-redaction-cases').replaceChildren(...model.additional.map(caseCard));
  document.querySelector('#additional-heading').textContent=`Additional CIB redactions (${model.counts.additional})`;
  const studies=document.querySelector('#delegation-studies');
  studies.replaceChildren(...model.delegation.map(record=>caseCard({...record,title:'Visiting military delegation: answer remains unknown'})));
  document.querySelector('#delegation-section').hidden=model.delegation.length===0;
  document.querySelector('#home-status').hidden=true;
  document.querySelector('main').dataset.currentCases=String(model.counts.current);
  document.querySelector('main').dataset.additionalCases=String(model.counts.additional);
  document.querySelector('main').dataset.redactionDemonstrations=String(model.counts.redactionDemonstrations);
}

async function openHome(){
  const status=document.querySelector('#home-status');
  try{
    const {report}=await loadSavedCatalog();
    if(typeof globalThis.PublicReplay?.staticBytes!=='function')throw Error('Verified saved transport unavailable');
    const [publication,studies]=await Promise.all([
      loadFreshPublication({manifestRef,reportRef,secondaryCatalogRef,supplementaryCatalogRef,fetchBytes:(ref,options)=>globalThis.PublicReplay.staticBytes(ref,options)}),
      loadRecoveryStudies()
    ]);
    const model=buildHomeCatalog(report,publication,{historicalCases:studies.cases,sourceCuratedCases:sourceCuratedHomeMetadata(publication),episodeGroups:casebookEpisodeGroups,publicationRef:manifestRef});
    render(model);gateWalkthrough(report);
  }catch(error){
    document.querySelector('#narrative-stories').dataset.status='unavailable';
    status.hidden=false;status.textContent='The current case catalog could not be verified. The knowledge graph and analyst workbench remain available.';
    document.querySelector('main').dataset.catalogError=error.message;
  }
}

// Preserve old case bookmarks without rewriting their identity or parameters.
const previous=new URL(location.href);
if(previous.searchParams.has('case')&&previous.searchParams.get('view')!=='home'){
  const target=new URL('workbench-v6.html',location.href);target.search=previous.search;target.hash=previous.hash;location.replace(target.href);
}else await openHome();

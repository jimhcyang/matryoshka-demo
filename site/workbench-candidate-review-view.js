// Presentation only. Eligible DOM and history inspection authority stay with their producers.
import {deriveRecordedCandidateReviews,verifyRecordedCandidateReviewProof} from './workbench-candidate-reviews.js?v=20261201-final1';
import {exactExcerpt} from './workbench-evidence-details.js?v=20261201-final1';

const mounts=new WeakMap();
const node=(tag,text,className)=>{
  const el=document.createElement(tag);if(text!=null)el.textContent=text;
  if(className)el.className=className;return el;
};
const require=(ok,message)=>{if(!ok)throw Error('Candidate presentation: '+message);};
const reasons=Object.freeze({
  REJECTED_WRONG_ISSUE:'Source concerns a different issue or episode.',
  LOCAL_GRAMMAR_HOLD:'Local grammar or declared-reading check not cleared.',
  SOURCE_LICENSE_HOLD:'Source owner, relation or qualification check not cleared.',
  INDEPENDENT_REVIEW_HOLD:'Independent source review not cleared.',
  RECORDED_SOURCE_CONFLICT:'A source conflict was recorded.'
});
const recordedReason=row=>{
  const checks=row.failed_checks||[];
  const final=checks.filter(check=>check.path==='candidate.focal_semantic_review').map(check=>check.details?.reason);
  const other=checks.filter(check=>['reason','local_context_hold'].includes(check.path)).map(check=>check.value);
  const reason=[...final,...other]
    .find(value=>typeof value==='string'&&value.trim().includes(' '));
  return reason?exactExcerpt(reason,{maxWords:30,maxChars:190}).text:reasons[row.bucket];
};

/** Move original eligible cards; append verified inspection-only alternatives, never rerank. */
export async function mountCandidateReviewView(host,{handle,selectedReadingId,eligibleCards,heading=true,
  onSource,formatText=value=>value,assertCurrent=()=>true}={}){
  require(host instanceof Element&&host.ownerDocument===document,'local host required');
  const previous=mounts.get(host);if(previous)previous.active=false;
  const ticket={active:true},connected=host.isConnected;mounts.set(host,ticket);
  const current=()=>{
    if(!ticket.active||mounts.get(host)!==ticket||connected&&!host.isConnected||assertCurrent()===false)
      throw new DOMException('Input changed','AbortError');
  };
  const format=value=>{const text=formatText(String(value));require(typeof text==='string','plain-text formatter required');return text;};
  try{
    current();
    require(Array.isArray(eligibleCards),'complete ordered eligibleCards array required');
    const cards=[...eligibleCards];
    require(new Set(cards).size===cards.length&&cards.every(card=>card instanceof Element&&
      card.ownerDocument===document&&card.matches('[data-testid="standard-candidate"]')&&
      card!==host&&!card.contains(host)),'original distinct eligible card Elements required');
    const review=await deriveRecordedCandidateReviews(handle,{selectedReadingId});current();
    require(review.caseInfo.task==='redaction','redaction reading required');
    const branch=handle.method.readings.find(row=>row.reading.id===review.readingId);
    const eligible=branch?.candidates||[];
    require(cards.length===eligible.length&&cards.every((card,i)=>card.dataset.candidateId===eligible[i].id),
      'eligible card inventory or native order differs');
    const admitted=new Set(handle.method.readings.flatMap(row=>row.candidates.map(candidate=>candidate.fill)));
    const groups=new Map();
    for(const row of review.records){
      if(!Object.hasOwn(reasons,row.bucket)||admitted.has(row.fill))continue;
      require(row.eligible===false&&row.accepted===false&&row.reading_id===review.readingId,
        'held record cannot grant admission');
      verifyRecordedCandidateReviewProof(review.capability,row.proof);
      if(!groups.has(row.fill))groups.set(row.fill,[]);
      groups.get(row.fill).push(row);
    }
    const heldCard=rows=>{
      const first=rows[0],card=node('article',null,'sw-result sw-fill candidate-review-card');
      card.dataset.testid='recorded-candidate-review';card.dataset.fill=first.fill;
      card.dataset.bucket=first.bucket;card.dataset.authority='INSPECTION_ONLY';
      card.dataset.eligible='false';card.dataset.historyRecordCount=String(rows.length);
      const header=node('header');header.append(node('span','#Unranked','sw-fact-label'),node('h3',format(first.fill)));card.append(header);
      card.append(node('p',format(recordedReason(first)),'sw-result-label candidate-review-reason'));
      card.append(node('p','Not admitted to ranking','candidate-review-status'));
      const sources=node('div',null,'sw-proof-links candidate-review-sources'),seen=new Set();
      for(const row of rows){
        const proof=row.proof;
        const key=JSON.stringify([proof.corpus,proof.document_id,proof.canonical_page_id,proof.page_sha256,proof.start,proof.end,proof.text]);
        if(seen.has(key))continue;seen.add(key);
        const preview=exactExcerpt(proof.text,{maxWords:38,maxChars:260});
        const button=node('button',format(preview.text),'candidate-review-source');
        button.type='button';button.dataset.testid='review-source';button.dataset.originalText=proof.text;
        button.setAttribute('aria-label','Inspect unranked option source context');
        button.addEventListener('click',()=>{current();verifyRecordedCandidateReviewProof(review.capability,proof);onSource?.(proof);});
        button.disabled=typeof onSource!=='function';sources.append(button);
        sources.append(node('p',[proof.document_id,proof.date,proof.canonical_page_id].filter(Boolean).join(' / '),'candidate-review-citation'));
      }
      card.append(sources);
      const details=node('details',null,'sw-details candidate-review-checks');details.append(node('summary','Recorded checks'));
      for(const row of rows){
        details.append(node('p',row.label));
        for(const reason of [...new Set(row.original_reasons||[])])details.append(node('p',format(reason)));
        for(const check of row.failed_checks||[]){
          const value=typeof check.value==='string'?check.value:check.value?.reason||check.value?.decision;
          if(typeof value==='string')details.append(node('p',format(value)));
        }
        if(typeof row.recorded_score==='number'&&Number.isFinite(row.recorded_score))
          details.append(node('p','Original held-account index: '+row.recorded_score.toFixed(4)+'. Not an eligible rank or a comparable score.','candidate-review-original-index'));
      }
      card.append(details);return card;
    };
    const held=[...groups.values()].map(heldCard),ordered=[...cards,...held];
    const grid=node('div',null,'candidate-review-grid');grid.dataset.testid='unified-candidate-grid';
    const children=[];
    if(heading)children.push(node('h3','Redaction candidates','candidate-review-heading'));
    // All asynchronous verification completes before moving any original card.
    current();
    ordered.slice(0,5).forEach(card=>grid.append(card));children.push(grid);
    if(ordered.length>5){
      const more=node('details',null,'candidate-review-more');more.dataset.testid='more-candidates';
      more.append(node('summary','More candidates ('+(ordered.length-5)+')'));
      const rest=node('div',null,'candidate-review-grid');ordered.slice(5).forEach(card=>rest.append(card));
      more.append(rest);children.push(more);
    }
    if(!ordered.length)grid.append(node('p','No admitted fills or source-verified unranked options were retained.','candidate-review-empty'));
    host.classList.add('candidate-review');host.dataset.testid='recorded-candidate-reviews';
    host.dataset.readingId=review.readingId;host.dataset.eligibleRankingChanged='false';
    host.setAttribute('aria-label','Redaction candidates');host.replaceChildren(...children);
    const style=new URL('./workbench-candidate-review-view.css?v=20261201-final1',import.meta.url);style.search=new URL(import.meta.url).search;
    if(![...document.querySelectorAll('link[rel=stylesheet]')].some(link=>link.href===style.href)){
      const link=node('link');link.rel='stylesheet';link.href=style.href;document.head.append(link);
    }
    return {review,shown:ordered.length,eligibleCount:cards.length,unrankedCount:held.length,destroy:()=>{ticket.active=false;}};
  }catch(error){ticket.active=false;throw error;}
}

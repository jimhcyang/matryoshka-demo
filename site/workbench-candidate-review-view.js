// Held options explain the search without entering the eligible ranking.
import {deriveRecordedCandidateReviews,verifyRecordedCandidateReviewProof} from './workbench-candidate-reviews.js?v=20261201-closure1';
import {exactExcerpt} from './workbench-evidence-details.js?v=20261201-closure1';

const node=(tag,text,className)=>{
  const el=document.createElement(tag);if(text!=null)el.textContent=text;
  if(className)el.className=className;return el;
};

export async function mountCandidateReviewView(host,{handle,selectedReadingId,onSource,formatText=value=>value,assertCurrent=()=>true}){
  const current=()=>{if(assertCurrent()===false)throw new DOMException('Input changed','AbortError');};
  current();
  const review=await deriveRecordedCandidateReviews(handle,{selectedReadingId});current();
  const rows=review.records.filter(row=>row.bucket!=='ACCOUNT_HISTORY_ALREADY_ELIGIBLE');
  if(!rows.length){host.remove();return {review,shown:0};}
  const style=new URL('./workbench-candidate-review-view.css?v=20261201-closure1',import.meta.url);style.search=new URL(import.meta.url).search;
  if(![...document.querySelectorAll('link[rel=stylesheet]')].some(link=>link.href===style.href)){
    const link=node('link');link.rel='stylesheet';link.href=style.href;document.head.append(link);
  }
  host.classList.add('candidate-review');host.dataset.testid='recorded-candidate-reviews';
  host.dataset.readingId=selectedReadingId;host.dataset.eligibleRankingChanged='false';
  host.replaceChildren(node('h3','Other options examined'),node('p','Not in the eligible ranking. Each option retains its recorded reason.','candidate-review-intro'));
  const grid=node('div',null,'candidate-review-grid');host.append(grid);
  const card=row=>{
    const el=node('article',null,'candidate-review-card');el.dataset.testid='recorded-candidate-review';
    el.dataset.bucket=row.bucket;el.dataset.fill=row.fill;
    el.append(node('h4',formatText(row.fill)),node('p',row.label,'candidate-review-state'));
    const reasons=[...new Set((row.original_reasons||[]).filter(value=>typeof value==='string'&&value.trim()))];
    const checks=(row.failed_checks||[]).filter(value=>value&&typeof value==='object');
    if(reasons.length)el.append(node('p',formatText(reasons[0]),'candidate-review-reason'));
    const score=node('p',typeof row.recorded_score==='number'&&Number.isFinite(row.recorded_score)
      ?'Recorded index: '+row.recorded_score.toFixed(4):'Not scored','candidate-review-score');
    el.append(score);
    if(row.proof){
      const preview=exactExcerpt(row.proof.text,{maxWords:38,maxChars:260}),button=node('button',formatText(preview.text),'candidate-review-source');
      button.type='button';button.dataset.testid='review-source';button.setAttribute('aria-label','Inspect this option\'s source context');
      button.onclick=()=>{current();verifyRecordedCandidateReviewProof(review.capability,row.proof);onSource(row.proof);};
      el.append(button);
    }
    if(reasons.length>1||checks.length||row.recorded_score_components){
      const details=node('details'),title=node('summary','Recorded checks');details.append(title);
      for(const reason of reasons.slice(1))details.append(node('p',formatText(reason)));
      for(const check of checks){
        const value=typeof check.value==='string'?check.value:check.value?.reason||check.value?.decision;
        if(typeof value==='string')details.append(node('p',formatText(value)));
      }
      el.append(details);
    }
    return el;
  };
  rows.slice(0,6).forEach(row=>grid.append(card(row)));
  if(rows.length>6){
    const more=node('details',null,'candidate-review-more');more.append(node('summary','More examined options ('+(rows.length-6)+')'));
    const rest=node('div',null,'candidate-review-grid');rows.slice(6).forEach(row=>rest.append(card(row)));more.append(rest);host.append(more);
  }
  return {review,shown:rows.length};
}

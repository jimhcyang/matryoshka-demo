// Only exposes arithmetic already accepted by the existing score validators.
import {computeDecisionScores} from './decision-scores.js?v=20261201-closure1';
export function nativeScorePresentation(record,readingId,item,task){
  const scores=computeDecisionScores(record);
  if(!scores)return null;
  const branch=scores.readings.find(row=>(row.id??row.reading_id)===readingId);
  const rows=task==='redaction'?branch?.candidates:scores.atoms;
  const card=rows?.find(row=>row.id===item.id);
  if(!card || !Number.isFinite(card.score) || task==='redaction'&&card.fill!==item.fill)return null;
  const points=['terminal-evidence-fit/4','terminal-evidence-fit/5','terminal-evidence-fit/6','terminal-evidence-fit/7'].includes(scores.version);
  return {value:card.score,label:task!=='redaction'?'Signed evidence index':points?'Recorded ranking points':'Recorded priority index',
    method:scores.version,formula:typeof card.formula==='string'?card.formula:null,
    components:Object.entries(card.ranking_components??card.components??{}).filter(([,value])=>typeof value==='number'&&Number.isFinite(value)),
    evidence:Object.entries(card).filter(([key,value])=>['support','oppose','context','fit','criteria_coverage'].includes(key)&&Number.isFinite(value)),
    range:task==='redaction'?(points?{min:0,max:300}:Array.isArray(card.score_range)?{min:card.score_range[0],max:card.score_range[1]}:null):null};
}

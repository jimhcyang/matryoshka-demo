// Exact presentation bindings only; this does not assess evidence or score a fill.
const list=value=>Array.isArray(value)?value:[];
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const SHA=/^[a-f0-9]{64}$/;
const kinds={mosaic:['COMPLETE','PARTIAL','CONTEXT','OPPOSE'],
  hypothesis:['SUPPORT','OPPOSE','CONTEXT','PARTIAL'],redaction:['CANDIDATE','REJECTED']};

export function evidenceProofIdentity(p){
  return JSON.stringify([p?.corpus??null,p?.canonical_page_id,p?.document_id,p?.date,p?.page_sha256,p?.start,p?.end,p?.text]);
}

export function outcomeDirection(value){
  if(['SUPPORT','SUPPORTED','FOR'].includes(value))return 'SUPPORT';
  if(['OPPOSE','OPPOSED','AGAINST','COUNTER','COUNTEREVIDENCE'].includes(value))return 'OPPOSE';
  if(['CONTEXT','CONTEXT_ONLY'].includes(value))return 'CONTEXT';
  if(['PARTIAL','PARTIAL_SOURCE_ACCOUNT'].includes(value))return 'PARTIAL';
  return null;
}

function exactProof(p){
  return p&&nonempty(p.canonical_page_id)&&nonempty(p.document_id)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date||'')&&
    SHA.test(p.page_sha256||'')&&Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.end)&&
    p.start>=0&&p.end>p.start&&typeof p.text==='string'&&Array.from(p.text).length===p.end-p.start;
}

export function bindEvidenceOutcomes({outcomes,task,readingId,sources=[],candidates=[]}){
  const admitted=[],held=[];
  if(outcomes==null)return {admitted,held};
  if(outcomes.version!=='evidence-map-outcomes/1'||!Array.isArray(outcomes.rows))
    return {admitted,held:[{id:null,reason:'OUTCOME_SCHEMA'}]};
  const ids=new Map();
  for(const row of outcomes.rows)ids.set(row?.id,(ids.get(row?.id)||0)+1);
  for(const row of outcomes.rows){
    let failure=null;
    if(!row||!nonempty(row.id)||ids.get(row.id)!==1||row.task!==task||!Object.hasOwn(kinds,task)||!kinds[task].includes(row.kind)||!nonempty(row.owner_id)||row.reason!=null&&!nonempty(row.reason))failure='OUTCOME_ID_TASK_KIND';
    else if(!Array.isArray(row.bindings)||!row.bindings.length)failure='NO_EXACT_BINDINGS';
    else if(task==='redaction'){
      const owners=list(candidates).filter(c=>c.owner_id===row.owner_id&&c.reading_id===readingId);
      if(!nonempty(readingId)||row.reading_id!==readingId||!nonempty(row.fill)||!owners.length||owners.some(c=>c.fill!==row.fill))failure='CANDIDATE_READING_FILL';
      else if(row.kind==='REJECTED'&&!nonempty(row.reason))failure='REJECTION_REASON_REQUIRED';
    }else if(!nonempty(row.fact_id))failure='FACT_OWNER_REQUIRED';
    const bindings=[];
    if(!failure)for(const binding of row.bindings){
      if(!binding||!nonempty(binding.path_id)||!exactProof(binding.citation)){failure='EXACT_SOURCE_IDENTITY_REQUIRED';break;}
      const matches=list(sources).filter(source=>source.path_id===binding.path_id&&source.owner_id===row.owner_id&&
        exactProof(source.citation)&&evidenceProofIdentity(source.citation)===evidenceProofIdentity(binding.citation));
      if(matches.length!==1||matches[0].path_unique!==true){failure='SOURCE_PATH_OWNER_MISMATCH';break;}
      const own=matches[0],direction=outcomeDirection(own.direction);
      if(!direction){failure='UNRECORDED_DIRECTION';break;}
      if(task!=='redaction'){
        if(!list(own.fact_ids).includes(row.fact_id)){failure='FACT_PATH_MISMATCH';break;}
        const expected=row.kind==='COMPLETE'?'SUPPORT':row.kind;
        if(direction!==expected){failure='OUTCOME_DIRECTION_MISMATCH';break;}
      }
      if(bindings.some(b=>b.path_id===own.path_id&&evidenceProofIdentity(b.citation)===evidenceProofIdentity(own.citation))){failure='DUPLICATE_BINDING';break;}
      bindings.push(own);
    }
    if(failure)held.push({id:row?.id??null,reason:failure});
    else admitted.push({outcome:row,bindings});
  }
  return {admitted,held};
}

export function evidenceOutcomeLabel(row,factLabel){
  if(row.task==='redaction')return row.fill;
  const label={COMPLETE:'Complete evidence',PARTIAL:'Partial evidence',SUPPORT:'Support',OPPOSE:'Opposition',CONTEXT:'Context'}[row.kind];
  return label+' for '+factLabel;
}

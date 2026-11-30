// Replays declared current-wire projections. No fetch, inference or new evidence.
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const stable=v=>Array.isArray(v)?v.map(stable):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const encoded=v=>JSON.stringify(stable(v)).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const same=(a,b)=>encoded(a)===encoded(b);
const exact=(v,keys)=>object(v)&&same(Object.keys(v).sort(),[...keys].sort());
const need=(ok,message)=>{if(!ok)throw Error('Live source protocol9: '+message);};
const cp=v=>Array.from(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const hash=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(encoded(v))))].map(n=>n.toString(16).padStart(2,'0')).join('');
const BINDING=['case_id','reading_id','input_sha256','partition_index','partition_count'];
const REVIEW=['decision','source_fidelity','category','grammar','context','unknown_mask_inferred','qualifications_preserved','reason'];
const MASK=/\[\[REDACTION_SLOT:|\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]/i;
const span=(text,value)=>object(value)&&integer(value.start)&&integer(value.end)&&value.end>value.start&&
  value.end<=cp(text).length&&typeof value.text==='string'&&cp(text).slice(value.start,value.end).join('')===value.text;

export async function verifyProposalReviewWires(method,native,pages){
  const wires=method.proposal_review_wires;
  need(Array.isArray(wires)&&wires.length<=17&&same(wires,method.view.proposal_review_wires),'review wire inventory');
  const result=new Map();
  for(const wire of wires){
    need(exact(wire,['id','version','binding','required_proposal_ids','review_input','raw_response','canonical_response','receipt',
      'raw_response_sha256','canonical_response_sha256','operation','raw_response_rewritten','decisions_changed','source_or_factual_credit_added'])&&
      wire.version==='keyed-source-proposal-review/1'&&wire.operation==='REQUIRED_BANK_KEYS_TO_PROPOSAL_IDS_IN_DECLARED_ORDER'&&
      wire.raw_response_rewritten===false&&wire.decisions_changed===false&&wire.source_or_factual_credit_added===false,'closed review projection');
    const input=wire.review_input,binding=wire.binding,raw=wire.raw_response,ids=wire.required_proposal_ids;
    need(exact(binding,BINDING)&&binding.case_id===method.public_case.case_id&&integer(binding.partition_index)&&
      integer(binding.partition_count)&&binding.partition_count>binding.partition_index&&binding.partition_count<=256&&
      /^[a-f0-9]{64}$/.test(binding.input_sha256)&&same(input.binding,binding)&&same(input.case,native.case)&&
      method.readings.some(branch=>branch.reading.id===binding.reading_id&&same(branch.reading,input.reading))&&
      same(input.query_only_facts,method.atoms),'review input/case/reading binding');
    const original={...input};delete original.binding;
    need(await hash(original)===binding.input_sha256,'review input hash');
    need(Array.isArray(input.proposals)&&input.proposals.length>0&&input.proposals.length<=8&&Array.isArray(ids)&&
      same(ids,input.proposals.map(row=>row.proposal.proposal_id))&&new Set(ids).size===ids.length&&
      ids.every(id=>/^p[1-8]$/.test(id)),'exact required review ids');
    need(exact(raw,[...BINDING,'version','review_bank'])&&raw.version===wire.version&&exact(raw.review_bank,ids)&&
      BINDING.every(k=>same(raw[k],binding[k])),'raw review bank/binding');
    const canonical=Object.fromEntries(BINDING.map(k=>[k,raw[k]]));
    canonical.reviews=ids.map(id=>({proposal_id:id,...raw.review_bank[id]}));
    for(const row of canonical.reviews)need(exact(row,['proposal_id',...REVIEW])&&
      ['ACCEPT_CONTEXTUAL','HOLD','REJECT'].includes(row.decision)&&['FAITHFUL','UNSUPPORTED','UNRESOLVED'].includes(row.source_fidelity)&&
      ['category','grammar'].every(k=>['FITS','MISMATCH','UNRESOLVED'].includes(row[k]))&&
      ['RELEVANT','UNRELATED','UNRESOLVED'].includes(row.context)&&typeof row.unknown_mask_inferred==='boolean'&&
      typeof row.qualifications_preserved==='boolean'&&typeof row.reason==='string'&&cp(row.reason).length>0&&cp(row.reason).length<=512,
      'closed individual review');
    need(same(canonical,wire.canonical_response)&&wire.raw_response_sha256===await hash(raw)&&
      wire.canonical_response_sha256===await hash(canonical)&&
      wire.id==='proposal_review_wire_'+(await hash([binding,raw,wire.receipt])).slice(0,32)&&!result.has(wire.id)&&
      method.provider_receipts.some(receipt=>same(receipt,wire.receipt)),'review hashes/identity/receipt');
    const sources=new Map();
    need(Array.isArray(input.sources)&&input.sources.length>0&&input.sources.length<=8,'review source pool');
    for(const source of input.sources){
      const page=pages.get(source.page_id);
      need(page&&!sources.has(source.page_id)&&source.document_id===page.document_id&&source.date===page.date&&
        source.page_sha256===page.source_sha256&&Array.isArray(source.windows)&&source.windows.length===1&&
        source.windows[0].text===page.text&&source.windows[0].start===0&&source.windows[0].end===cp(page.text).length,
        'review must retain own eligible whole pages');
      sources.set(source.page_id,page);
    }
    const proposals=new Map();
    for(const item of input.proposals){
      const proposal=item.proposal,proof=item.literal_proof,page=sources.get(proposal.page_id);
      need(exact(item,['row_index','proposal','literal_proof'])&&integer(item.row_index)&&item.row_index<8&&page&&
        exact(proposal,['proposal_id','fill','page_id','quote','source_phrase','transformation'])&&
        exact(proof,['quote_span','phrase_span','qualification_paragraph','source_context_incomplete','completed_input_sha256',
          'raw_source_binding_validated','transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'])&&
        exact(proposal.transformation,['kind','description'])&&['UNCHANGED','INFLECTION','PARAPHRASE'].includes(proposal.transformation.kind)&&
        typeof proposal.transformation.description==='string'&&cp(proposal.transformation.description).length>0&&
        cp(proposal.transformation.description).length<=512&&
        typeof proposal.fill==='string'&&proposal.fill.trim()===proposal.fill&&!MASK.test(proposal.fill)&&
        span(page.text,proof.quote_span)&&span(page.text,proof.phrase_span)&&span(page.text,proof.qualification_paragraph)&&
        proof.quote_span.text===proposal.quote&&proof.phrase_span.text===proposal.source_phrase&&
        !MASK.test(proposal.quote)&&!MASK.test(proposal.source_phrase)&&proof.quote_span.start<=proof.phrase_span.start&&
        proof.quote_span.end>=proof.phrase_span.end&&proof.qualification_paragraph.start<=proof.quote_span.start&&
        proof.qualification_paragraph.end>=proof.quote_span.end,'literal proposal/source proof');
      const at=page.text.indexOf(proposal.quote),within=proposal.quote.indexOf(proposal.source_phrase);
      need(at>=0&&page.text.indexOf(proposal.quote,at+1)<0&&within>=0&&
        proposal.quote.indexOf(proposal.source_phrase,within+1)<0,'exact unique source quote/phrase');
      const boundary=page.text.slice(0,at).lastIndexOf('\n\n'),lo=boundary<0?0:boundary+2;
      const next=page.text.indexOf('\n\n',at+proposal.quote.length),hi=next<0?page.text.length:next;
      const rawSpan=(start,end)=>({start:cp(page.text.slice(0,start)).length,end:cp(page.text.slice(0,end)).length,text:page.text.slice(start,end)});
      need(same(proof.quote_span,rawSpan(at,at+proposal.quote.length))&&
        same(proof.phrase_span,rawSpan(at+within,at+within+proposal.source_phrase.length))&&
        same(proof.qualification_paragraph,rawSpan(lo,hi))&&proof.source_context_incomplete===MASK.test(proof.qualification_paragraph.text)&&
        (proposal.transformation.kind!=='UNCHANGED'||proposal.fill===proposal.source_phrase),'full qualification/source realization replay');
      const completed=method.public_case.query.replace(method.public_case.focal_marker,proposal.fill);
      need(proof.completed_input_sha256===await hash(completed)&&proof.raw_source_binding_validated===true&&
        ['transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'].every(k=>proof[k]===false),
        'proposal proof cannot create semantic credit');
      proposals.set(proposal.proposal_id,{proposal,proof,completed,review:canonical.reviews.find(row=>row.proposal_id===proposal.proposal_id)});
    }
    result.set(wire.id,{wire,proposals});
  }
  return result;
}

export async function verifyReviewedProposalCandidate(row,reading,wires){
  const wire=wires.get(row.proposal_review_wire_id),item=wire?.proposals.get(row.contextual_proposal_review?.proposal_id);
  need(wire?.wire.binding.reading_id===reading.id&&item&&same(item.review,row.contextual_proposal_review)&&item.proposal.fill===row.fill&&
    item.proposal.page_id===row.source.page_id&&same(item.proposal.transformation,row.transformation)&&
    same(item.proof.quote_span,row.source.quote)&&same(item.proof.phrase_span,row.source.phrase)&&
    same(item.proof.qualification_paragraph,row.source.qualification)&&row.completed_input===item.completed,
    'candidate cannot borrow another proposal review');
  const proof={...item.proof,completed_input:item.completed};
  need(row.id==='live_source_'+(await hash([reading.id,item.proposal,proof])).slice(0,32),'source candidate identity');
  return true;
}

export async function verifyCoordinatedNominalGrammar(row,caseInfo,reading){
  const grammar=row.grammar;
  if(!['reviewed-source-proposal-local-grammar/2','reviewed-source-proposal-local-grammar/3'].includes(grammar.version)){
    need(!Object.hasOwn(grammar,'coordinate_np_outer_head'),'old grammar gained a coordinated license');return true;
  }
  const license=grammar.coordinate_np_outer_head,projection=license?.inserted_dependency_projection;
  const syntaxResolved=grammar.version==='reviewed-source-proposal-local-grammar/3';
  const text=row.completed_input,chars=cp(text),left=cp(caseInfo.query.split(caseInfo.focal_marker)[0]).length;
  const end=left+cp(row.fill).length;
  need(exact(license,['version','state','reason','reading_sha256','completed_input_sha256','inserted_span','original_span_root',
    'coordinator','visible_governor','nominal_head','inserted_dependency_projection','inserted_dependency_projection_sha256',
    'query_attachment_spans','declared_connective_operators','reading_modified','pos_coercion','source_or_actor_identity_certified',
    'factual_support_certified','full_english_grammar_certified',...(syntaxResolved?['syntactic_scope_resolution','syntactic_scope_resolution_sha256']:[])])&&
    license.version===(syntaxResolved?'source-coordinated-nominal-outer-head/3':'source-coordinated-nominal-outer-head/2')&&
    license.state==='pass'&&license.reason==='DECLARED_NOMINAL_WITH_LITERAL_IN_SPAN_CONJUNCT'&&
    license.reading_sha256===await hash(reading)&&license.completed_input_sha256===await hash(text)&&
    same(license.inserted_span,[left,end])&&['reading_modified','pos_coercion','source_or_actor_identity_certified',
      'factual_support_certified','full_english_grammar_certified'].every(k=>license[k]===false)&&
    grammar.historical_parser_modified===false&&reading.outer_family==='nominal'&&reading.constructor_form==='nominal',
    'bounded nominal license, not POS or identity authority');
  need(exact(projection,['version','coordinate_system','maximum_tokens','inserted_tokens','visible_governor','previous_visible_token',
    'original_span_root_span','coordinator_span','nominal_head_span'])&&projection.version==='raw-completed-insertion-dependencies/1'&&
    projection.coordinate_system==='RAW_COMPLETED_INPUT_CODEPOINTS'&&projection.maximum_tokens===128&&
    await hash(projection)===license.inserted_dependency_projection_sha256,'dependency projection hash/contract');
  const token=(t)=>exact(t,['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'])&&
    typeof t.text==='string'&&Array.isArray(t.span)&&t.span.length===2&&t.span.every(integer)&&t.span[1]>t.span[0]&&
    t.span[1]<=chars.length&&chars.slice(...t.span).join('')===t.text&&typeof t.pos==='string'&&typeof t.tag==='string'&&
    typeof t.dep==='string'&&Array.isArray(t.head_span)&&t.head_span.length===2&&t.head_span.every(integer)&&
    t.head_span[1]>t.head_span[0]&&t.head_span[1]<=chars.length&&typeof t.is_punct==='boolean'&&
    typeof t.is_space==='boolean'&&Array.isArray(t.VerbForm)&&t.VerbForm.every(v=>typeof v==='string');
  const tokens=projection.inserted_tokens,governor=projection.visible_governor;
  need(Array.isArray(tokens)&&tokens.length>=2&&tokens.length<=128&&tokens.every(token)&&token(governor)&&
    ['NOUN','PROPN'].includes(governor.pos)&&governor.span[1]<=left,'literal token/governor projection');
  const bySpan=new Map();let previousEnd=left;
  for(const t of tokens){
    need(t.span[0]>=previousEnd&&t.span[0]>=left&&t.span[1]<=end&&
      /^\s*$/u.test(chars.slice(previousEnd,t.span[0]).join(''))&&!bySpan.has(t.span.join(':')),'ordered literal insertion tokens');
    previousEnd=t.span[1];bySpan.set(t.span.join(':'),t);
  }
  need(tokens[0].span[0]===left&&previousEnd===end,'full inserted-token boundaries');
  const coordinator=tokens[0],head=bySpan.get(projection.nominal_head_span?.join(':'));
  need(coordinator.text.toLowerCase()==='and'&&coordinator.pos==='CCONJ'&&coordinator.dep==='cc'&&
    same(coordinator.head_span,governor.span)&&same(coordinator.span,projection.coordinator_span)&&
    tokens.slice(1).every(t=>t.pos!=='CCONJ')&&tokens.every(t=>!(['VERB','AUX'].includes(t.pos)&&
      (['VBD','VBP','VBZ','MD'].includes(t.tag)||t.VerbForm.includes('Fin'))))&&
    head&&head.dep==='conj'&&['NOUN','PROPN'].includes(head.pos)&&same(head.head_span,governor.span)&&
    tokens.filter(t=>t.dep==='conj'&&['NOUN','PROPN'].includes(t.pos)&&same(t.head_span,governor.span)).length===1,
    'one literal coordinator and nominal conjunct, no finite insertion');
  const oldToken=projection.previous_visible_token;
  need(oldToken===null||token(oldToken)&&oldToken.span[1]<=left&&oldToken.is_space===false&&oldToken.pos!=='CCONJ'&&
    /^\s*$/u.test(chars.slice(oldToken.span[1],left).join('')),'no duplicated visible coordinator');
  for(const t of tokens){
    if(t===coordinator||t===head||t.is_punct)continue;
    const seen=new Set();let cursor=t;
    while(cursor!==head){
      const key=cursor.span.join(':');need(!seen.has(key),'cyclic inserted dependency');seen.add(key);
      cursor=bySpan.get(cursor.head_span.join(':'));need(cursor,'detached inserted token');
    }
  }
  const attachments=(reading.attachment_spans??[]).filter(s=>span(caseInfo.query,s)&&s.end<=left&&
    s.start<=governor.span[0]&&s.end>=governor.span[1]);
  const allOperators=(reading.operators??[]).filter(op=>op.kind==='connective'&&op.realization==='hypothetical');
  const operators=allOperators.filter(op=>attachments.some(s=>same(s,op.scope)));
  need(attachments.length&&same(attachments,license.query_attachment_spans)&&
    same(syntaxResolved?allOperators:operators,license.declared_connective_operators),'original nominal attachment/operator inventory');
  if(reading.function==='coordinate_member'||operators.length){
    need(!syntaxResolved,'a declared scope must retain its original grammar contract');
  }else{
    const resolution=license.syntactic_scope_resolution;
    need(syntaxResolved&&reading.function==='argument'&&reading.role==='actor_argument'&&
      (reading.operators??[]).filter(op=>op.kind==='connective').length===1&&
      (reading.attachment_spans??[]).length===1&&
      allOperators.length===1&&allOperators[0].scope===null&&allOperators[0].cue===null&&attachments.length===1&&
      exact(resolution,['version','authority','coordinate_system','maximum_visible_np_tokens','original_reading_sha256','original_operator','original_operator_scope',
        'original_operator_scope_unchanged','resolved_visible_np_attachment','exact_attachment_cue','visible_governor',
        'inserted_nominal_conjunct','visible_np_tokens','no_reading_rewrite','no_pos_coercion',
        'logical_operator_scope_certified','factual_support_certified','actor_identity_certified','event_join_authority'])&&
      resolution.version==='unscoped-hypothetical-coordinate-np-resolution/1'&&
      resolution.coordinate_system==='RAW_COMPLETED_INPUT_CODEPOINTS'&&resolution.maximum_visible_np_tokens===128&&
      await hash(resolution)===license.syntactic_scope_resolution_sha256&&
      resolution.authority==='SYNTACTIC_ATTACHMENT_ONLY'&&resolution.original_reading_sha256===license.reading_sha256&&
      same(resolution.original_operator,allOperators[0])&&resolution.original_operator_scope===null&&
      resolution.original_operator_scope_unchanged===true&&resolution.no_reading_rewrite===true&&resolution.no_pos_coercion===true&&
      ['logical_operator_scope_certified','factual_support_certified','actor_identity_certified','event_join_authority']
        .every(k=>resolution[k]===false),'unscoped connective is syntactic only, never logical or factual authority');
    const attachment=attachments[0],cues=(reading.cues??[]).filter(c=>c.kind==='attachment'&&same(c.span,attachment));
    need(cues.length===1&&same(resolution.exact_attachment_cue,cues[0])&&
      same(resolution.resolved_visible_np_attachment,attachment)&&!MASK.test(attachment.text)&&
      same(resolution.visible_governor,governor)&&same(resolution.inserted_nominal_conjunct,head),
      'one unchanged visible attachment cue and original dependency heads');
    const np=resolution.visible_np_tokens,npMap=new Map();let at=attachment.start;
    need(Array.isArray(np)&&np.length>=1&&np.length<=128&&np.every(token),'bounded visible noun-phrase projection');
    for(const t of np){
      need(t.span[0]>=at&&t.span[0]>=attachment.start&&t.span[1]<=attachment.end&&
        /^\s*$/u.test(chars.slice(at,t.span[0]).join(''))&&!npMap.has(t.span.join(':'))&&
        t.pos!=='CCONJ'&&!(['VERB','AUX'].includes(t.pos)&&
          (['VBD','VBP','VBZ','MD'].includes(t.tag)||t.VerbForm.includes('Fin'))),'literal nonfinite visible noun phrase');
      at=t.span[1];npMap.set(t.span.join(':'),t);
    }
    need(np[0].span[0]===attachment.start&&at===attachment.end&&
      same(npMap.get(governor.span.join(':')),governor)&&
      (!npMap.has(governor.head_span.join(':'))||same(governor.head_span,governor.span)),
      'the visible nominal governor is the attachment root');
    for(const t of np){
      if(same(t,governor)||t.is_punct)continue;
      const seen=new Set();let cursor=t;
      while(!same(cursor,governor)){
        const key=cursor.span.join(':');need(!seen.has(key),'cyclic visible noun phrase');seen.add(key);
        cursor=npMap.get(cursor.head_span.join(':'));need(cursor,'detached visible noun phrase');
      }
    }
  }
  need(same(license.coordinator,{text:coordinator.text,span:coordinator.span,dependency:coordinator.dep,head_span:governor.span})&&
    same(license.visible_governor,{text:governor.text,pos:governor.pos,span:governor.span,head_span:governor.head_span})&&
    same(license.nominal_head,{text:head.text,pos:head.pos,tag:head.tag,dependency:head.dep,span:head.span,head_span:governor.span})&&
    chars.slice(...projection.original_span_root_span).join('')===license.original_span_root,'named dependency projection');
  const checks=grammar.applicable_checks,final=checks?.find(c=>c.name==='applicable_existing_final_form_fit');
  const originalFinal=final?.details?.original_final_form_fit,root=bySpan.get(projection.original_span_root_span?.join(':'));
  need(Array.isArray(checks)&&checks.length===4&&checks.every(c=>c.state==='pass')&&
    same(checks.map(c=>c.name).sort(),['separate_review_grammar_and_category','literal_completed_insertion_boundaries',
      'applicable_existing_final_form_fit','applicable_existing_completed_slot_fit'].sort())&&
    same(final.details.coordinate_np_outer_head,license)&&final.details.original_final_form_fit?.state==='missing'&&
    final.details.original_final_form_fit.reason==='DECLARED_NOMINAL_HEAD_NOT_ESTABLISHED'&&grammar.local_grammatical_fit===1,
    'only the original nominal-head hold may be resolved');
  need(root&&originalFinal.version==='narrative-completed-outer-form/2'&&originalFinal.constructor_form==='nominal'&&
    originalFinal.outer_family==='nominal'&&originalFinal.pos_coercion===false&&originalFinal.reading_modified===false&&
    same(originalFinal.inserted_span,[left,end])&&originalFinal.completed_query_sha256===license.completed_input_sha256&&
    same(originalFinal.head?.span,root.span)&&originalFinal.head.text===root.text&&originalFinal.head.pos===root.pos&&
    originalFinal.head.tag===root.tag&&originalFinal.head.dependency===root.dep,'original attested span root is unchanged');
  return true;
}

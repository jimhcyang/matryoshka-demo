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
  const profile14=['shared-source-protected-pages/14','shared-source-protected-native-union/15','shared-source-protected-native-union/16','shared-source-protected-native-union/17','shared-source-protected-native-union/18','shared-source-protected-native-union/19','shared-source-protected-native-union/20'].includes(method.pipeline?.settings?.processing_profile_version);
  const union=['shared-source-protected-native-union/15','shared-source-protected-native-union/16','shared-source-protected-native-union/17','shared-source-protected-native-union/18','shared-source-protected-native-union/19','shared-source-protected-native-union/20'].includes(method.pipeline?.settings?.processing_profile_version)&&method.public_case.task==='redaction';
  const protectedProfile=profile14||method.pipeline?.settings?.processing_profile_version==='shared-source-protected-pages/13';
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
    const local=profile14&&input.version==='independent-source-literal-review/1';
    if(local){
      need(exact(input,['binding','case','partition','proposals','query_only_facts','reading','sources','version','proposal_method'])&&
        input.proposal_method==='LOCAL_SOURCE_FORM_NOT_PROVIDER_NOMINATION'&&same(input.partition,{index:0,count:1})&&
        binding.partition_index===0&&binding.partition_count===1,'closed local form review, not a fabricated model nomination');
    }else if(protectedProfile){
      const scoped=method.source_view_policy.id==='later_release_inclusive';
      need(exact(input,['binding','case','partition','proposals','query_only_facts','reading','source_packet_sha256',
        'source_response_sha256','sources','version',...(scoped?['source_authority']:[])])&&
        input.version==='independent-realized-fill-review/7'&&
        same(input.partition,{index:binding.partition_index,count:binding.partition_count})&&
        /^[a-f0-9]{64}$/.test(input.source_response_sha256),'closed original proposal/review input shape');
      const packet={version:scoped?method.pipeline.settings.scoped_proposal_version:method.pipeline.settings.proposal_version,
        case:input.case,reading:input.reading,query_only_facts:input.query_only_facts,sources:input.sources,partition:input.partition};
      if(scoped){
        need(same(input.source_authority,{version:'trusted-source-proposal-policy-binding/1',source_view_policy:method.source_view_policy,
          execution_context:native.execution_context,intake_sha256:method.native_record_sha256,query_sha256:method.query_sha256}),
          'later proposal authority must use the same trusted native execution and exact source policy');
        packet.source_authority=input.source_authority;
      }
      need(input.source_packet_sha256===await hash(packet),'original source proposal packet hash');
    }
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
    need(Array.isArray(input.sources)&&input.sources.length>0&&input.sources.length<=(union?32:protectedProfile?16:8),'review source pool');
    for(const source of input.sources){
      const page=pages.get(source.page_id);
      need(page&&!sources.has(source.page_id)&&source.document_id===page.document_id&&source.date===page.date&&
        source.page_sha256===page.source_sha256&&Array.isArray(source.windows)&&source.windows.length===1&&
        source.windows[0].text===page.text&&source.windows[0].start===0&&source.windows[0].end===cp(page.text).length,
        'review must retain own eligible whole pages');
      if(protectedProfile)need(exact(source,['classification','clipped','corpus','date','document_id','handling','inspected_position',
        'page_id','page_sha256','page_utf8_sha256','source_scope','visibility','windows'])&&source.clipped===false&&
        source.corpus===page.corpus&&same(source.classification,page.classification??null)&&same(source.handling,page.handling??[])&&
        source.inspected_position===[...pages.keys()].indexOf(page.id)&&source.visibility===page.visibility&&
        source.source_scope==='COMPLETE_INSPECTED_PAGE_NOT_WHOLE_DOCUMENT'&&source.page_utf8_sha256===
          [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(page.text)))].map(n=>n.toString(16).padStart(2,'0')).join(''),
        'complete source projection must preserve canonical metadata/presence and raw UTF8 binding');
      sources.set(source.page_id,page);
    }
    const proposals=new Map();
    for(const item of input.proposals){
      const proposal=item.proposal,proof=item.literal_proof,page=sources.get(proposal.page_id);
      need(exact(item,['row_index','proposal','literal_proof',...(local?['source_local_derivation']:[])])&&integer(item.row_index)&&item.row_index<8&&page&&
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
      if(local){
        need(item.row_index===input.proposals.indexOf(item),'local form matrix row order changed');
        await verifySourceLocalDerivation(item.source_local_derivation,method.public_case,input.reading,page);
        need(same(item.source_local_derivation.proposal,proposal)&&
          same(item.source_local_derivation.literal_proof,{...proof,completed_input:completed}),
          'local review must bind the unchanged complete literal form proof');
      }
      proposals.set(proposal.proposal_id,{proposal,proof,completed,review:canonical.reviews.find(row=>row.proposal_id===proposal.proposal_id),
        ...(local?{derivation:item.source_local_derivation}:{})});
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
  if(item.derivation)need(same(row.source_local_derivation,item.derivation)&&
    same(row.source_context_evidence?.derivation,item.derivation),'local candidate cannot borrow another derivation');
  else need(!Object.hasOwn(row,'source_local_derivation'),'ordinary proposal gained a local derivation');
  return true;
}

export async function verifyDeclaredFormWork(method,pages,wires){
  const work=method.reading_work,branches=method.readings,allowed=branches.slice(0,4),ids=allowed.map(b=>b.reading.id);
  const profile=method.pipeline.settings.processing_profile_version,profile16=['shared-source-protected-native-union/16','shared-source-protected-native-union/17','shared-source-protected-native-union/18','shared-source-protected-native-union/19','shared-source-protected-native-union/20'].includes(profile);
  const profile14=['shared-source-protected-pages/14','shared-source-protected-native-union/15','shared-source-protected-native-union/16','shared-source-protected-native-union/17','shared-source-protected-native-union/18','shared-source-protected-native-union/19','shared-source-protected-native-union/20'].includes(profile);
  const pageLimit=['shared-source-protected-native-union/15','shared-source-protected-native-union/16','shared-source-protected-native-union/17','shared-source-protected-native-union/18','shared-source-protected-native-union/19','shared-source-protected-native-union/20'].includes(profile)&&method.public_case.task==='redaction'?32:16;
  need(exact(work,['version','records','maximum_records','receipt_links_are_successful_stage_proofs',
    'failed_provider_attempts_remain_in_method_events'])&&work.version===(profile16?'receipt-bound-declared-form-work/2':'receipt-bound-declared-form-work/1')&&
    work.maximum_records===128&&work.receipt_links_are_successful_stage_proofs===true&&
    work.failed_provider_attempts_remain_in_method_events===true&&same(work,method.view.reading_work)&&
    method.reading_work_order===(profile16?'DECLARED_FORMS_COMPLEMENTS_EARLY_LITERAL_ACCOUNTS_BREADTH_LATE_LITERAL':'DECLARED_FORMS_FIRST_THEN_COMPLEMENTS_THEN_BREADTH')&&
    Array.isArray(work.records)&&work.records.length<=128,'closed receipt-bound forms-first work required');
  for(const branch of branches){
    if(profile16)need(!Object.hasOwn(branch,'source_local_form_attempt')&&Array.isArray(branch.source_local_form_attempts)&&
      branch.source_local_form_attempts.length<=2,'profile16 owns only a bounded plural literal-form ledger');
    else need(!Object.hasOwn(branch,'source_local_form_attempts'),'old profiles cannot borrow indexed literal-form attempts');
  }
  const receipts=method.provider_receipts,used=new Set(),partitions=new Map(),first=[],later=[],accounts=[],breadth=[],localForms=[];
  let lastReceipt=-1,phase=0;
  const order=['live_r_proposal_v1','live_r_proposal_review_v1','live_r_focal_assessment_v1','live_r_focal_review_v1'];
  for(const [ordinal,record]of work.records.entries()){
    const account=record.phase==='FRESH_CONTEXT_ACCOUNT',late=profile16&&record.phase==='LATE_SOURCE_LITERAL_CONTEXT_FORMS',
      local=profile14&&(record.phase==='NEW_SOURCE_LITERAL_CONTEXT_FORMS'||late),error=Object.hasOwn(record,'error_type');
    need(exact(record,['ordinal','reading_id','phase','pages','receipt_links','status',
      ...(account?['candidate_id']:local?(profile16?['attempt_index','attempt_sha256']:[]):['partition_index','partition_count']),...(error?['error_type','private_error_reason']:[])])&&
      record.ordinal===ordinal&&ids.includes(record.reading_id)&&
      ['DECLARED_FORM_FIRST_PASS','SOURCE_COMPLEMENT','BREADTH','FRESH_CONTEXT_ACCOUNT',...(profile14?['NEW_SOURCE_LITERAL_CONTEXT_FORMS']:[]),
        ...(profile16?['LATE_SOURCE_LITERAL_CONTEXT_FORMS']:[])].includes(record.phase)&&
      Array.isArray(record.pages)&&record.pages.length>0&&record.pages.length<=pageLimit&&
      new Set(record.pages.map(p=>p.page_id)).size===record.pages.length&&record.pages.every(p=>
        exact(p,['page_id','page_sha256'])&&pages.get(p.page_id)?.source_sha256===p.page_sha256)&&
      Array.isArray(record.receipt_links)&&record.receipt_links.length<=(account?2:local?3:4),'work record owns exact retained source pages');
    if(error)need(record.status===(local?'NEW_SOURCE_FORM_REVIEW_HOLD':'UNPROCESSED_PARTITION_HOLD')&&typeof record.error_type==='string'&&record.error_type&&
      typeof record.private_error_reason==='string'&&cp(record.private_error_reason).length<=2000,'work failure cannot be a completed stage');
    const expected=account?order.slice(2):local?order.slice(1):order;
    for(const [index,link]of record.receipt_links.entries()){
      const at=receipts.findIndex(r=>r.call_id===link.call_id),receipt=receipts[at];
      need(exact(link,['stage','call_id','receipt_sha256'])&&link.stage===expected[index]&&at>lastReceipt&&!used.has(link.call_id)&&
        receipt&&receipt.stage===(link.stage.includes('review')?'review':'assessment')&&link.receipt_sha256===await hash(receipt),
        'ordered work links must replay successful distinct provider proofs');lastReceipt=at;used.add(link.call_id);
    }
    const next=record.phase==='DECLARED_FORM_FIRST_PASS'?0:record.phase==='SOURCE_COMPLEMENT'?1:late?5:local?2:record.phase==='FRESH_CONTEXT_ACCOUNT'?3:4;
    need(next>=phase,'complements/accounts/breadth cannot precede every declared form');phase=next;
    if(account){
      const branch=allowed.find(b=>b.reading.id===record.reading_id),audit=(branch.account_reassessments??[]).find(a=>a.candidate_id===record.candidate_id);
      need(audit&&record.status===audit.status&&same(record.pages,[...pages.values()].map(p=>({page_id:p.id,page_sha256:p.source_sha256}))),
        'account work retains its exact audit and complete source pool');
      if(audit.status==='ACCEPTED_NEW_CONTEXT_ACCOUNT')need(same(record.receipt_links.map(l=>l.call_id),
        [audit.new_account.focal_assessment_receipt.call_id,audit.new_account.focal_review_receipt.call_id]),'accepted account work has both new receipts');
      accounts.push(record);continue;
    }
    if(local){
      const branch=allowed.find(b=>b.reading.id===record.reading_id);
      if(profile16)need(integer(record.attempt_index)&&record.attempt_index<2,'literal attempt index is an exact bounded integer');
      const attempt=profile16?branch.source_local_form_attempts[record.attempt_index]:branch.source_local_form_attempt;
      need(attempt&&attempt.version===(profile16?'source-literal-qualified-context/2':LOCAL_FORM)&&attempt.prior_judgments_changed===false&&attempt.automatically_admitted===false&&
        exact(attempt,['version','proposed','prior_judgments_changed','automatically_admitted',
          ...(profile16?['seed_refs','sha256']:[]),
          ...(Object.hasOwn(attempt,'new_review_receipt')?['new_review_receipt','proposal_review_wire_id','review_input_sha256']:[]),
          ...(Object.hasOwn(attempt,'grammar_passed')?['grammar_passed']:[])])&&
        Array.isArray(attempt.proposed)&&attempt.proposed.length>0&&attempt.proposed.length<=8&&
        same(record.pages,[...pages.values()].map(p=>({page_id:p.id,page_sha256:p.source_sha256})))&&
        ['UNPROCESSED_CALL_BUDGET','NEW_SOURCE_FORM_REVIEW_HOLD','PROCESSED_NEW_CONTEXT_FORMS'].includes(record.status)&&
        (record.status!=='PROCESSED_NEW_CONTEXT_FORMS'||!error&&record.receipt_links.length>0)&&
        (!Object.hasOwn(attempt,'grammar_passed')||integer(attempt.grammar_passed)&&attempt.grammar_passed<=attempt.proposed.length),
        'closed pending literal forms and their full source work required');
      if(profile16){
        need(record.attempt_sha256===attempt.sha256&&attempt.sha256===await hash(withoutSeal(attempt)),
          'local work must bind the actual selfsealed indexed attempt');
        need(!Object.hasOwn(attempt,'grammar_passed')||Object.hasOwn(attempt,'new_review_receipt'),
          'unreviewed local work cannot claim grammar completion');
        await verifyLocalAttemptSeeds(attempt,record,branch,method,wires,late);
      }
      for(const value of attempt.proposed){
        if(late)need(value.source_context_proof?.family==='SOURCE_CONTEXT_NOMINAL/1','late local forms cannot re-enumerate source properties');
        await verifySourceLocalDerivation(value,method.public_case,branch.reading,pages.get(value.proposal?.page_id));
      }
      if(!profile16)await verifyNominalAttemptIdentity(attempt,branch);
      if(record.status==='UNPROCESSED_CALL_BUDGET')need(!record.receipt_links.length&&
        method.source_call_attempts>=method.processing_budget.maximum_model_stages-3,'three new stages required before local-form work');
      if(attempt.new_review_receipt){
        const value=wires.get(attempt.proposal_review_wire_id),wire=value?.wire;
        need(wire&&wire.review_input.version==='independent-source-literal-review/1'&&
          wire.binding.input_sha256===attempt.review_input_sha256&&same(wire.receipt,attempt.new_review_receipt)&&
          record.receipt_links[0]?.call_id===wire.receipt.call_id&&
          (profile16?wire.review_input.proposals.length<=attempt.proposed.length:wire.review_input.proposals.length===attempt.proposed.length),
          'literal forms must own their exact new review bank/receipt');
        if(profile16&&Object.hasOwn(attempt,'grammar_passed'))need(attempt.grammar_passed<=wire.review_input.proposals.length,
          'an unreviewed local prefix tail cannot claim grammar completion');
        for(const [i,item]of wire.review_input.proposals.entries()){
          const original=attempt.proposed[i],proposal={...original.proposal,proposal_id:'p'+(i+1)},pending={...original,proposal};
          pending.new_candidate_id='live_source_'+(await hash([pending.reading_id,proposal,pending.literal_proof])).slice(0,32);
          pending.sha256=await hash(withoutSeal(pending));
          need(same(pending,item.source_local_derivation),'review may only reidentify ordered local forms, not rewrite them');
        }
      }else if(profile16){
        for(const row of branch.candidates.filter(c=>c.source_local_derivation))for(const value of attempt.proposed)
          need(await nominalSourceAccountKey(row.source_local_derivation)!==await nominalSourceAccountKey(value),
            'an unreviewed indexed attempt gained candidate credit');
      }else need(!branch.candidates.some(c=>c.source_local_derivation),'unreviewed pending forms gained candidate credit');
      localForms.push(record);continue;
    }
    need(integer(record.partition_index)&&integer(record.partition_count)&&record.partition_count>record.partition_index&&record.partition_count<=256&&
      ['PROCESSED','UNPROCESSED_CALL_BUDGET','FOCAL_APPRAISAL_HOLD','UNPROCESSED_PARTITION_HOLD'].includes(record.status)&&
      (record.status!=='UNPROCESSED_CALL_BUDGET'||record.receipt_links.length===0)&&
      (record.status!=='PROCESSED'||record.receipt_links.length>0),'bounded partition work/status');
    if(record.status==='UNPROCESSED_CALL_BUDGET')need(method.source_call_attempts>=method.processing_budget.maximum_model_stages-4,
      'a form cannot be labeled call-budget-unprocessed with an unused four-stage allowance');
    const key=record.reading_id+'\0'+record.partition_index;
    if(record.phase==='BREADTH'){
      need(record.partition_index===0,'breadth repeats only the first partition');breadth.push(record);
    }else{
      need(!partitions.has(key),'duplicate source partition work');partitions.set(key,record);
      (record.phase==='DECLARED_FORM_FIRST_PASS'?first:later).push(record);
    }
  }
  need(same(first.map(r=>r.reading_id),ids)&&first.every(r=>r.partition_index===0),'every allowed declared form gets first access');
  const expectedLater=[];
  for(let i=1;i<Math.max(0,...first.map(r=>r.partition_count));i++)for(const record of first)
    if(i<record.partition_count)expectedLater.push([record.reading_id,i]);
  need(same(later.map(r=>[r.reading_id,r.partition_index]),expectedLater),'source complements must remain partition/declared-form round robin');
  for(const [position,branch]of branches.entries()){
    if(position>=4){need(branch.status==='UNPROCESSED_READING_BUDGET'&&same(branch.candidates,[])&&
      same(branch.processed_partition_ids,[])&&same(branch.unprocessed_partition_ids,[])&&
      (!profile16||branch.source_local_form_attempts.length===0),'out-of-budget form gained work');continue;}
    const initial=first[position],all=[];
    const processed=[],unprocessed=[];
    for(let i=0;i<initial.partition_count;i++){
      const record=partitions.get(branch.reading.id+'\0'+i);
      need(record&&record.partition_count===initial.partition_count,'inconsistent source partition count');
      all.push(...record.pages.map(p=>p.page_id));
      (record.status==='UNPROCESSED_CALL_BUDGET'?unprocessed:processed).push(i);
    }
    need(same(all,[...pages.keys()])&&same(branch.processed_partition_ids,processed)&&same(branch.unprocessed_partition_ids,unprocessed)&&
      (initial.status==='UNPROCESSED_CALL_BUDGET'?branch.status==='UNPROCESSED_READING_BUDGET':
        unprocessed.length?branch.status==='PARTIAL_READING_SOURCE_COVERAGE':branch.status===undefined),
      'branch source coverage/status must derive from its actual partition work');
    const ownBreadth=breadth.filter(r=>r.reading_id===branch.reading.id);
    need(ownBreadth.length<=1,'at most one breadth pass per declared form');
    if(ownBreadth.length){
      const record=ownBreadth[0],reviewCall=record.receipt_links.find(l=>l.stage==='live_r_proposal_review_v1')?.call_id;
      const newWireIds=new Set([...wires.values()].filter(w=>w.wire.receipt.call_id===reviewCall).map(w=>w.wire.id));
      const before=branch.candidates.filter(c=>{
        if(!profile16)return !newWireIds.has(c.proposal_review_wire_id);
        const created=work.records.find(r=>r.receipt_links.some(l=>l.stage==='live_r_focal_review_v1'&&
          l.call_id===c.focal_review_receipt?.call_id));
        return created&&created.ordinal<record.ordinal;
      });
      need(!unprocessed.length&&before.length>0&&before.length<5&&same(record.pages,initial.pages)&&
        record.partition_count===initial.partition_count,'breadth cannot displace initial forms or fabricate an empty slate');
    }
    const audits=branch.account_reassessments??[],accountWork=accounts.filter(r=>r.reading_id===branch.reading.id);
    need(same(audits.map(a=>a.candidate_id),accountWork.map(r=>r.candidate_id)),'every account audit needs its own ordered work');
    const ownLocal=localForms.filter(r=>r.reading_id===branch.reading.id);
    if(profile16){
      const attempts=branch.source_local_form_attempts;
      need(same(ownLocal.map(r=>r.attempt_index),attempts.map((_,i)=>i))&&
        ownLocal.filter(r=>r.phase==='NEW_SOURCE_LITERAL_CONTEXT_FORMS').length<=1&&
        ownLocal.filter(r=>r.phase==='LATE_SOURCE_LITERAL_CONTEXT_FORMS').length<=1,
        'each indexed attempt owns exactly one ordered early/late work record');
      await verifyCombinedLocalAttemptIdentity(attempts,branch,method,ownLocal);
    }else need(ownLocal.length<2&&Boolean(branch.source_local_form_attempt)===(ownLocal.length===1),'each literal-form attempt has exactly one work record');
  }
  const ownedReviews=new Set();
  for(const value of wires.values()){
    const wire=value.wire,record=work.records.find(r=>r.receipt_links.some(l=>l.stage==='live_r_proposal_review_v1'&&l.call_id===wire.receipt.call_id));
    const local=profile14&&wire.review_input.version==='independent-source-literal-review/1';
    need(record&&record.reading_id===wire.binding.reading_id&&
      (local?['NEW_SOURCE_LITERAL_CONTEXT_FORMS',...(profile16?['LATE_SOURCE_LITERAL_CONTEXT_FORMS']:[])].includes(record.phase)&&wire.binding.partition_index===0&&wire.binding.partition_count===1:
        record.partition_index===wire.binding.partition_index&&record.partition_count===wire.binding.partition_count)&&
      same(record.pages,wire.review_input.sources.map(s=>({page_id:s.page_id,page_sha256:s.page_sha256}))),
      'proposal review wire belongs to its exact reading/partition/source work');ownedReviews.add(wire.id);
    if(local){
      if(!profile16)for(const item of wire.review_input.proposals){const d=item.source_local_derivation;
        if(d.source_context_proof.family!=='SOURCE_CONTEXT_NOMINAL/1')continue;
        const prior=[...wires.values()].filter(v=>v.wire.id!==wire.id&&v.wire.review_input.version!=='independent-source-literal-review/1'&&
          v.wire.binding.reading_id===wire.binding.reading_id&&[...v.proposals.values()].some(p=>
            same(p.proposal,d.origin.original_proposal)&&same(p.review,d.origin.original_review)));
        need(prior.length>0&&prior.every(v=>receipts.findIndex(r=>same(r,v.wire.receipt))<receipts.findIndex(r=>same(r,wire.receipt))),
          'nominal origin is a retained preceding source nomination/review, not caller provenance');
      }
    }else{
      const first=record.receipt_links.find(l=>l.stage==='live_r_proposal_v1'),receipt=receipts.find(r=>r.call_id===first?.call_id);
      need(receipt&&receipt.response_ref?.sha256===wire.review_input.source_response_sha256,
        'review proposals must retain the actual original provider response commitment');
    }
  }
  for(const branch of branches)for(const row of branch.candidates){
    need(ownedReviews.has(row.proposal_review_wire_id),'display candidate lacks receipt-linked proposal work');
    if(row.qualified_account_derivation)continue;
    const wire=wires.get(row.proposal_review_wire_id)?.wire,record=work.records.find(r=>r.receipt_links.some(l=>l.call_id===wire?.receipt.call_id));
    need(record&&record.receipt_links.some(l=>l.stage==='live_r_focal_assessment_v1'&&l.call_id===row.focal_assessment_receipt?.call_id)&&
      record.receipt_links.some(l=>l.stage==='live_r_focal_review_v1'&&l.call_id===row.focal_review_receipt?.call_id),
      'displayed focal judgment must use that partition\'s assessment and independent review');
  }
  const leftover=receipts.filter(r=>!used.has(r.call_id));
  if(method.digest?.available)need(leftover.length===1&&same(leftover[0],method.digest.receipt)&&same(leftover[0],receipts.at(-1)),
    'only the final bound digest receipt may be outside R work');
  else need(leftover.length===0||leftover.length===1&&same(leftover[0],receipts.at(-1))&&
    (method.provider_attempt_events??[]).some(event=>event.stage==='live_selected_source_digest_v1'&&
      event.receipt==='receipts/'+leftover[0].call_id+'.json'),
    'a post-provider held digest retains its exact final receipt/event without source credit');
  return true;
}

export async function verifyCoordinatedNominalGrammar(row,caseInfo,reading){
  const grammar=row.grammar;
  if(grammar.version==='reviewed-source-proposal-local-grammar/5')return verifyPPControlledNominalGrammar(row,caseInfo,reading);
  if(grammar.version==='reviewed-source-proposal-local-grammar/4')return verifyWholeSubjectNominalGrammar(row,caseInfo,reading);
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

export async function verifyPPControlledNominalGrammar(row,caseInfo,reading){
  const grammar=row.grammar,w=grammar?.coordinate_np_outer_head,text=row.completed_input;
  need(typeof caseInfo.query==='string'&&typeof caseInfo.focal_marker==='string'&&caseInfo.focal_marker&&
    caseInfo.query.split(caseInfo.focal_marker).length===2&&typeof row.fill==='string'&&row.fill&&
    !MASK.test(row.fill)&&text===caseInfo.query.replace(caseInfo.focal_marker,row.fill),'PP exact completed insertion');
  const chars=cp(text),left=cp(caseInfo.query.split(caseInfo.focal_marker)[0]).length,end=left+cp(row.fill).length;
  need(exact(w,['version','state','reason','authority','reading_sha256','completed_input_sha256','coordinate_system',
    'maximum_inserted_tokens','inserted_span','original_span_root','inserted_tokens','visible_np_tokens','pp_controller_tokens',
    'visible_governor','coordinator','nominal_head','exact_attachment_spans','exact_attachment_cues','original_operators',
    'original_operator_scope_unchanged','parser_dependencies_rewritten','pos_coercion','reading_modified',
    'candidate_admission_approved','source_or_actor_identity_certified','factual_support_certified','logical_operator_scope_certified',
    'full_english_grammar_certified','event_join_authority','separate_source_and_focal_reviews_still_required','sha256'])&&
    w.version==='source-pp-controlled-nominal-conjunction/1'&&w.state==='pass'&&
    w.reason==='DECLARED_PP_CONTROLLED_NOMINAL_CONJUNCT'&&w.authority==='SYNTACTIC_ATTACHMENT_ONLY'&&
    w.coordinate_system==='RAW_COMPLETED_INPUT_CODEPOINTS'&&w.maximum_inserted_tokens===128&&
    same(w.inserted_span,[left,end])&&w.reading_sha256===await hash(reading)&&w.completed_input_sha256===await hash(text)&&
    w.sha256===await hash(Object.fromEntries(Object.entries(w).filter(([k])=>k!=='sha256')))&&
    w.original_operator_scope_unchanged===true&&w.separate_source_and_focal_reviews_still_required===true&&
    ['parser_dependencies_rewritten','pos_coercion','reading_modified','candidate_admission_approved',
      'source_or_actor_identity_certified','factual_support_certified','logical_operator_scope_certified',
      'full_english_grammar_certified','event_join_authority'].every(k=>w[k]===false),
    'closed PP witness/self-seal, no semantic or POS authority');
  need(reading.outer_family==='nominal'&&reading.constructor_form==='nominal'&&reading.function==='argument'&&
    reading.role==='prepositional_argument'&&same(reading.operators,[{kind:'connective',realization:'hypothetical',scope:null,cue:null}])&&
    same(w.original_operators,reading.operators),'PP exact declared role and unchanged null operator');
  const token=t=>exact(t,['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'])&&
    typeof t.text==='string'&&Array.isArray(t.span)&&t.span.length===2&&t.span.every(integer)&&t.span[0]<t.span[1]&&
    t.span[1]<=chars.length&&chars.slice(...t.span).join('')===t.text&&['pos','tag','dep'].every(k=>typeof t[k]==='string')&&
    Array.isArray(t.head_span)&&t.head_span.length===2&&t.head_span.every(integer)&&t.head_span[0]<t.head_span[1]&&
    t.head_span[1]<=chars.length&&typeof t.is_punct==='boolean'&&typeof t.is_space==='boolean'&&
    Array.isArray(t.VerbForm)&&t.VerbForm.every(v=>typeof v==='string');
  const finite=t=>['VERB','AUX'].includes(t.pos)&&(['VBD','VBP','VBZ','MD'].includes(t.tag)||t.VerbForm.includes('Fin'));
  const ordered=(tokens,lo,hi)=>{
    need(Array.isArray(tokens)&&tokens.length>=1&&tokens.length<=128,'bounded PP token group');
    const map=new Map();let at=lo;
    for(const t of tokens){
      need(token(t)&&t.span[0]>=at&&t.span[0]>=lo&&t.span[1]<=hi&&
        /^\s*$/u.test(chars.slice(at,t.span[0]).join(''))&&!map.has(t.span.join(':')),
        'literal ordered complete PP token coverage');
      map.set(t.span.join(':'),t);at=t.span[1];
    }
    need(tokens[0].span[0]===lo&&at===hi,'PP token endpoints');return map;
  };
  const attachments=reading.attachment_spans;
  need(Array.isArray(attachments)&&attachments.length===2&&attachments.every(a=>exact(a,['start','end','text'])&&
    span(caseInfo.query,a)&&a.end<=left&&!MASK.test(a.text))&&
    (attachments[0].end<=attachments[1].start||attachments[1].end<=attachments[0].start)&&
    same(w.exact_attachment_spans,attachments),'two exact before-slot PP attachments');
  const cues=(reading.cues??[]).filter(c=>c.kind==='attachment');
  need(cues.length===2&&attachments.every(a=>cues.filter(c=>exact(c,['kind','span'])&&same(c.span,a)).length===1)&&
    same(w.exact_attachment_cues,attachments.map(a=>cues.find(c=>same(c.span,a)))),'exact own PP attachment cues');
  const inserted=w.inserted_tokens,insertedMap=ordered(inserted,left,end),governor=w.visible_governor;
  need(inserted.length>=2&&token(governor)&&['NOUN','PROPN'].includes(governor.pos)&&governor.span[1]<=left&&
    !MASK.test(governor.text),'PP governor is an unchanged outside nominal');
  const coordinator=inserted[0],head=w.nominal_head;
  need(same(w.coordinator,coordinator)&&coordinator.text.toLowerCase()==='and'&&coordinator.pos==='CCONJ'&&
    coordinator.dep==='cc'&&same(coordinator.head_span,governor.span)&&token(head)&&
    same(insertedMap.get(head.span.join(':')),head)&&head.dep==='conj'&&['NOUN','PROPN'].includes(head.pos)&&
    same(head.head_span,governor.span)&&inserted.filter(t=>t.dep==='conj'&&['NOUN','PROPN'].includes(t.pos)&&
      same(t.head_span,governor.span)).length===1&&inserted.slice(1).every(t=>t.pos!=='CCONJ')&&
    inserted.every(t=>!finite(t)&&t.dep!=='neg'&&t.tag!=='MD'), 'one literal AND and raw nominal conjunct, no finite/POS repair');
  const chain=(tokens,map,root,except=[])=>{
    for(const t of tokens){
      if(same(t,root)||t.is_punct||except.some(e=>same(e,t)))continue;
      let current=t;const seen=new Set();
      while(!same(current,root)){
        const key=current.span.join(':');need(!seen.has(key),'cyclic PP dependency');seen.add(key);
        current=map.get(current.head_span.join(':'));need(current,'detached PP dependency');
      }
    }
  };
  chain(inserted,insertedMap,head,[coordinator]);
  const np=w.visible_np_tokens,controller=w.pp_controller_tokens;
  need(Array.isArray(np)&&np.length&&Array.isArray(controller)&&controller.length===2,'PP NP/controller groups');
  const npAttachment=attachments.find(a=>a.start===np[0]?.span?.[0]&&a.end===np.at(-1)?.span?.[1]);
  need(npAttachment&&npAttachment.start<=governor.span[0]&&npAttachment.end>=governor.span[1],'entire declared visible NP');
  const npMap=ordered(np,npAttachment.start,npAttachment.end),cueAttachment=attachments.find(a=>a!==npAttachment);
  ordered(controller,cueAttachment.start,cueAttachment.end);
  need(same(npMap.get(governor.span.join(':')),governor)&&!npMap.has(governor.head_span.join(':'))&&
    np.every(t=>t.pos!=='CCONJ'&&!finite(t)&&t.dep!=='neg'&&t.tag!=='MD'), 'PP visible NP root and nonfinite descendants');
  chain(np,npMap,governor);
  const [verb,preposition]=controller;
  need(verb.pos==='VERB'&&['VBN','VBG'].includes(verb.tag)&&!finite(verb)&&preposition.pos==='ADP'&&
    ['agent','prep'].includes(preposition.dep)&&same(preposition.head_span,verb.span)&&
    governor.dep==='pobj'&&same(governor.head_span,preposition.span)&&
    controller.every(t=>t.dep!=='neg'&&t.tag!=='MD')&&!MASK.test(cueAttachment.text), 'raw nonfinite PP controller and exact object');
  const root=w.original_span_root;
  need(token(root)&&same(insertedMap.get(root.span.join(':')),root),'PP original insertion root retained');
  const checks=grammar.applicable_checks,final=checks?.find(c=>c.name==='applicable_existing_final_form_fit'),old=final?.details?.original_final_form_fit;
  const boundary=checks?.find(c=>c.name==='literal_completed_insertion_boundaries')?.details,
    review=checks?.find(c=>c.name==='separate_review_grammar_and_category')?.details,
    slot=checks?.find(c=>c.name==='applicable_existing_completed_slot_fit')?.details;
  need(grammar.version==='reviewed-source-proposal-local-grammar/5'&&grammar.eligible===true&&same(grammar.holds,[])&&
    grammar.local_grammatical_fit===1&&grammar.historical_parser_modified===false&&grammar.native_DTO_or_POS_license_created===false&&
    grammar.factual_support_certified===false&&grammar.completed_input_sha256===w.completed_input_sha256&&
    grammar.reading_sha256===w.reading_sha256&&Array.isArray(checks)&&checks.length===4&&checks.every(c=>c.state==='pass')&&
    same(checks.map(c=>c.name).sort(),['separate_review_grammar_and_category','literal_completed_insertion_boundaries',
      'applicable_existing_final_form_fit','applicable_existing_completed_slot_fit'].sort())&&
    same(final.details.coordinate_np_outer_head,w)&&old?.state==='missing'&&
    old.reason==='DECLARED_NOMINAL_HEAD_NOT_ESTABLISHED'&&old.version==='narrative-completed-outer-form/2'&&
    old.constructor_form==='nominal'&&old.outer_family==='nominal'&&old.pos_coercion===false&&old.reading_modified===false&&
    same(old.inserted_span,[left,end])&&old.completed_query_sha256===w.completed_input_sha256&&
    old.head&&same(old.head.span,root.span)&&old.head.text===root.text&&old.head.pos===root.pos&&old.head.tag===root.tag&&
    old.head.dependency===root.dep,'PP resolves only the original final-form hold; every other gate and raw root retained');
  need(exact(boundary,['inserted_span','completed_input_sha256','outside_slot_bytes_unchanged'])&&
    same(boundary.inserted_span,[left,end])&&boundary.completed_input_sha256===w.completed_input_sha256&&
    boundary.outside_slot_bytes_unchanged===true&&review?.grammar==='FITS'&&review.category==='FITS'&&
    (!row.contextual_proposal_review||same(review,row.contextual_proposal_review))&&slot?.state==='pass'&&
    slot.scope==='BOUNDED_DECLARED_ROLE_AND_LITERAL_COMPLETED_SLOT'&&slot.reading_modified===false&&
    slot.factual_support_certified===false&&slot.absence_is_counterevidence===false,
    'PP other original checks retain exact literal boundaries, own review and no factual authority');
  return true;
}

// Alternative syntactic attachment, never a rewrite of the original parse or
// an identity/event certificate. All local coordinates remain separately typed.
export async function verifyWholeSubjectNominalGrammar(row,caseInfo,reading){
  const grammar=row.grammar,license=grammar?.coordinate_np_outer_head,text=row.completed_input,chars=cp(text);
  need(typeof caseInfo.focal_marker==='string'&&caseInfo.query.split(caseInfo.focal_marker).length===2&&
    text===caseInfo.query.replace(caseInfo.focal_marker,row.fill),'whole-subject completed insertion');
  const left=cp(caseInfo.query.split(caseInfo.focal_marker)[0]).length,end=left+cp(row.fill).length;
  need(exact(license,['version','state','reason','authority','coordinate_system','reading_sha256','completed_input_sha256',
    'maximum_tokens','inserted_span','inserted_dependency_projection','original_coordinator_governor','declared_subject_span',
    'declared_predicate_span','original_operators','subject_np_projection','subject_np_coordinate_system','inserted_np_projection',
    'inserted_np_coordinate_system','visible_subject','inserted_nominal_head','plural_controller','subject_number','controller_finite_tag',
    'parser_dependencies_rewritten','original_operator_scope_unchanged','reading_modified','pos_coercion','full_english_grammar_certified',
    'logical_operator_scope_certified','factual_support_certified','source_or_actor_identity_certified','event_join_authority','sha256'])&&
    license.version==='source-coordinated-nominal-outer-head/4'&&license.state==='pass'&&
    license.reason==='DECLARED_WHOLE_SINGULAR_SUBJECT_COORDINATED_FOR_PLURAL_CONTROLLER'&&
    license.authority==='ALTERNATIVE_SYNTACTIC_ATTACHMENT_ONLY'&&license.coordinate_system==='RAW_COMPLETED_INPUT_CODEPOINTS'&&
    license.maximum_tokens===128&&same(license.inserted_span,[left,end])&&license.reading_sha256===await hash(reading)&&
    license.completed_input_sha256===await hash(text)&&license.sha256===await hash(Object.fromEntries(Object.entries(license).filter(([k])=>k!=='sha256')))&&
    license.original_operator_scope_unchanged===true&&['parser_dependencies_rewritten','reading_modified','pos_coercion',
      'full_english_grammar_certified','logical_operator_scope_certified','factual_support_certified','source_or_actor_identity_certified',
      'event_join_authority'].every(k=>license[k]===false)&&grammar.historical_parser_modified===false,
    'closed whole-subject syntax proof/authority');
  need(reading.outer_family==='nominal'&&reading.constructor_form==='nominal'&&reading.function==='argument'&&
    reading.role==='actor_argument'&&same(reading.operators,[{kind:'connective',realization:'hypothetical',scope:null,cue:null}])&&
    same(license.original_operators,reading.operators),'whole-subject original unscoped operator');
  const subject=license.declared_subject_span,predicate=license.declared_predicate_span,queryChars=cp(caseInfo.query);
  need(span(caseInfo.query,subject)&&span(caseInfo.query,predicate)&&!MASK.test(subject.text)&&!MASK.test(predicate.text)&&
    subject.end<=left&&predicate.start>=left+cp(caseInfo.focal_marker).length&&
    !queryChars.slice(subject.end,left).join('').trim()&&
    !queryChars.slice(left+cp(caseInfo.focal_marker).length,predicate.start).join('').trim()&&
    Array.isArray(reading.attachment_spans)&&reading.attachment_spans.length===2&&
    same([...reading.attachment_spans].sort((a,b)=>a.start-b.start),[subject,predicate])&&
    [subject,predicate].every(s=>(reading.cues??[]).filter(c=>c.kind==='attachment'&&same(c.span,s)).length===1),
    'whole unchanged subject and predicate attachments/cues');
  const token=(t,raw)=>exact(t,['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'])&&
    typeof t.text==='string'&&Array.isArray(t.span)&&t.span.length===2&&t.span.every(integer)&&t.span[1]>t.span[0]&&
    t.span[1]<=cp(raw).length&&cp(raw).slice(...t.span).join('')===t.text&&['pos','tag','dep'].every(k=>typeof t[k]==='string')&&
    Array.isArray(t.head_span)&&t.head_span.length===2&&t.head_span.every(integer)&&t.head_span[1]>t.head_span[0]&&
    t.head_span[1]<=cp(raw).length&&typeof t.is_punct==='boolean'&&t.is_space===false&&
    Array.isArray(t.VerbForm)&&t.VerbForm.every(v=>typeof v==='string');
  const ordered=(tokens,raw,lo,hi)=>{
    need(Array.isArray(tokens)&&tokens.length>=1&&tokens.length<=128,'bounded whole-NP tokens');
    let at=lo;const map=new Map();
    for(const t of tokens){
      need(token(t,raw)&&t.span[0]>=at&&t.span[0]>=lo&&t.span[1]<=hi&&
        /^\s*$/u.test(cp(raw).slice(at,t.span[0]).join(''))&&!map.has(t.span.join(':')),'literal ordered whole-NP token coverage');
      at=t.span[1];map.set(t.span.join(':'),t);
    }
    need(tokens[0].span[0]===lo&&at===hi,'whole-NP token endpoints');return map;
  };
  const full=license.inserted_dependency_projection,fullMap=ordered(full,text,left,end);
  const coordinator=full[0],governor=license.original_coordinator_governor;
  need(full.length>=2&&coordinator.text.toLowerCase()==='and'&&coordinator.pos==='CCONJ'&&coordinator.dep==='cc'&&
    full.slice(1).every(t=>!['CCONJ','VERB','AUX','PRON'].includes(t.pos))&&
    token(governor,text)&&same(coordinator.head_span,governor.span),
    'one original coordinator, no finite or pronominal inserted contribution');
  need(license.subject_np_coordinate_system==='LOCAL_DECLARED_SUBJECT'&&
    license.inserted_np_coordinate_system==='LOCAL_INSERTED_NP_AFTER_AND','separate local NP coordinate systems');
  const subjectTokens=license.subject_np_projection,subjectMap=ordered(subjectTokens,subject.text,0,cp(subject.text).length);
  const npStart=coordinator.span[1]+cp(chars.slice(coordinator.span[1],end).join('').match(/^\s*/u)[0]).length;
  const tail=chars.slice(npStart,end).join(''),inserted=license.inserted_np_projection;
  const insertedMap=ordered(inserted,tail,0,cp(tail).length);
  const root=(tokens,map)=>{
    const roots=tokens.filter(t=>t.dep==='ROOT');
    need(roots.length===1&&['NOUN','PROPN'].includes(roots[0].pos)&&same(roots[0].head_span,roots[0].span),
      'one literal nominal local root');
    for(const t of tokens){
      need(!['VERB','AUX','CCONJ','PRON'].includes(t.pos)&&!['neg','appos','conj','parataxis'].includes(t.dep),
        'nonfinite unnegated whole noun phrase');
      if(t===roots[0]||t.is_punct)continue;
      let cursor=t;const seen=new Set();
      while(cursor!==roots[0]){
        const key=cursor.span.join(':');need(!seen.has(key),'cyclic whole noun phrase');seen.add(key);
        cursor=map.get(cursor.head_span.join(':'));need(cursor,'detached whole noun phrase');
      }
    }return roots[0];
  };
  const sroot=root(subjectTokens,subjectMap),iroot=root(inserted,insertedMap),owner=license.visible_subject,head=license.inserted_nominal_head;
  need(token(owner,text)&&owner.dep==='nsubj'&&['NN','NNP'].includes(sroot.tag)&&license.subject_number==='Sing'&&
    same(owner.span,sroot.span.map(n=>n+subject.start))&&['text','pos','tag'].every(k=>owner[k]===sroot[k])&&
    token(head,text)&&same(head,fullMap.get(head.span.join(':')))&&head.dep==='conj'&&same(head.head_span,governor.span)&&
    same(head.span,iroot.span.map(n=>n+npStart))&&['text','pos','tag'].every(k=>head[k]===iroot[k]),
    'whole singular subject and exact inserted local root');
  const localGovernor=subjectMap.get(governor.span.map(n=>n-subject.start).join(':'));
  need(same(governor,owner)||localGovernor&&['text','pos','tag','dep'].every(k=>localGovernor[k]===governor[k])&&
    governor.dep==='pobj'&&same(governor.head_span,localGovernor.head_span.map(n=>n+subject.start))&&
    subjectMap.get(localGovernor.head_span.join(':'))?.pos==='ADP',
    'original coordinator governor is the visible subject or its own internal preposition object');
  for(const t of inserted){const actual=fullMap.get(t.span.map(n=>n+npStart).join(':'));
    need(actual&&['text','pos','tag','is_punct','is_space'].every(k=>same(actual[k],t[k]))&&same(actual.VerbForm,t.VerbForm),
      'inserted NP tokens cannot substitute a different full parse');}
  const shift=cp(row.fill).length-cp(caseInfo.focal_marker).length,controllers=license.plural_controller;
  const controllerMap=ordered(controllers,text,predicate.start+shift,predicate.end+shift);
  const controller=controllerMap.get(owner.head_span.join(':')),finite=controllers.filter(t=>t.VerbForm.includes('Fin'));
  need(controller?.dep==='ROOT'&&same(controller.head_span,controller.span)&&finite.length===1&&finite[0].tag==='VBP'&&
    ['VERB','AUX'].includes(finite[0].pos)&&license.controller_finite_tag==='VBP'&&
    controllers.every(t=>t.dep!=='neg'&&t.tag!=='MD'&&t.pos!=='CCONJ'&&
      (!['nsubj','nsubjpass','csubj'].includes(t.dep)||same(t,owner))),
    'one original present plural finite controller, no extra subject/modal/negation');
  const checks=grammar.applicable_checks,final=checks?.find(c=>c.name==='applicable_existing_final_form_fit'),old=final?.details?.original_final_form_fit;
  const oldHead=old?.head&&fullMap.get(old.head.span?.join(':'));
  need(Array.isArray(checks)&&checks.length===4&&checks.every(c=>c.state==='pass')&&
    same(checks.map(c=>c.name).sort(),['separate_review_grammar_and_category','literal_completed_insertion_boundaries',
      'applicable_existing_final_form_fit','applicable_existing_completed_slot_fit'].sort())&&
    same(final.details.coordinate_np_outer_head,license)&&grammar.local_grammatical_fit===1&&old?.state==='missing'&&
    old.reason==='DECLARED_NOMINAL_HEAD_NOT_ESTABLISHED'&&old.version==='narrative-completed-outer-form/2'&&
    old.constructor_form==='nominal'&&old.outer_family==='nominal'&&old.pos_coercion===false&&old.reading_modified===false&&
    same(old.inserted_span,[left,end])&&old.completed_query_sha256===license.completed_input_sha256&&oldHead&&
    old.head.text===oldHead.text&&old.head.pos===oldHead.pos&&old.head.tag===oldHead.tag&&old.head.dependency===oldHead.dep,
    'whole-subject alternative preserves the original nominal-head hold and raw parse');
  return true;
}

export async function verifyPropertyContextProjection(license,caseInfo,quote,phrase){
  const projection=license.literal_sentence_projection,chars=cp(quote.text);
  need(exact(projection,['coordinate_system','maximum_tokens','tokens','actor_head_span','property_head_span'])&&
    projection.coordinate_system==='LOCAL_RAW_SOURCE_QUOTE_CODEPOINTS'&&projection.maximum_tokens===128&&
    Array.isArray(projection.tokens)&&projection.tokens.length>0&&projection.tokens.length<=128,
    'bounded literal property-sentence projection');
  const map=new Map();let at=0;
  for(const t of projection.tokens){
    need(exact(t,['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'])&&
      typeof t.text==='string'&&Array.isArray(t.span)&&t.span.length===2&&t.span.every(integer)&&
      at<=t.span[0]&&t.span[0]<t.span[1]&&t.span[1]<=chars.length&&chars.slice(...t.span).join('')===t.text&&
      /^\s*$/u.test(chars.slice(at,t.span[0]).join(''))&&['pos','tag','dep'].every(k=>typeof t[k]==='string')&&
      Array.isArray(t.head_span)&&t.head_span.length===2&&t.head_span.every(integer)&&
      t.head_span[0]<t.head_span[1]&&t.head_span[1]<=chars.length&&typeof t.is_punct==='boolean'&&
      t.is_space===false&&Array.isArray(t.VerbForm)&&t.VerbForm.every(v=>typeof v==='string')&&
      !map.has(t.span.join(':')),'literal complete source tokens/heads');
    at=t.span[1];map.set(t.span.join(':'),t);
  }
  need(projection.tokens[0].span[0]===0&&at===chars.length&&projection.tokens.every(t=>map.has(t.head_span.join(':'))),
    'property source projection cannot drop a prefix, tail or head');
  const owner=map.get(projection.actor_head_span?.join(':')),property=map.get(projection.property_head_span?.join(':'));
  need(owner&&['NOUN','PROPN'].includes(owner.pos)&&property?.pos==='ADJ'&&property.dep==='amod'&&
    same(property.head_span,owner.span)&&same(owner.span.map(n=>n+quote.start),[license.actor_relation.actor_head.start,license.actor_relation.actor_head.end])&&
    owner.text===license.actor_relation.actor_head.text&&property.span[0]+quote.start>=phrase.start&&
    property.span[1]+quote.start<=phrase.end,'source adjective retains its own explicit nominal owner');
  await verifyPropertyOwnerKind(license,quote,owner);
  const phraseTokens=projection.tokens.filter(t=>t.span[0]+quote.start>=phrase.start&&t.span[1]+quote.start<=phrase.end);
  need(phraseTokens.length>0&&phraseTokens[0].span[0]+quote.start===phrase.start&&
    phraseTokens.at(-1).span[1]+quote.start===phrase.end&&phraseTokens.every(t=>!['VERB','AUX','PRON'].includes(t.pos)),
    'literal whole adjective span cannot hide a finite/pronominal contribution');
  const roots=projection.tokens.filter(t=>t.dep==='ROOT'&&['VERB','AUX'].includes(t.pos));
  need(roots.some(root=>projection.tokens.some(t=>['nsubj','nsubjpass','csubj'].includes(t.dep)&&t.pos!=='PRON'&&same(t.head_span,root.span))&&
      (['VBD','VBP','VBZ'].includes(root.tag)||projection.tokens.some(t=>['aux','auxpass'].includes(t.dep)&&
        ['VBD','VBP','VBZ'].includes(t.tag)&&same(t.head_span,root.span))))&&
    projection.tokens.every(t=>t.dep!=='neg'&&t.tag!=='MD'&&!(t.dep==='mark'&&
      ['if','unless','provided','assuming'].includes(t.text.toLowerCase()))),
    'explicit finite property account, not negated/modal/conditional');
  for(const token of projection.tokens){
    const seen=new Set();let cursor=token;
    while(cursor.dep!=='ROOT'){
      const key=cursor.span.join(':');need(!seen.has(key),'cyclic property source projection');seen.add(key);
      cursor=map.get(cursor.head_span.join(':'));need(cursor,'detached property source projection');
    }
  }
  const anchors=license.query_visible_entity_anchors;
  need(Array.isArray(anchors)&&anchors.length>0&&anchors.length<=128,'visible literal query/source anchors required');
  const used=new Set(),word=c=>c!==undefined&&/[\p{L}\p{N}_]/u.test(c);
  for(const anchor of anchors){
    need(exact(anchor,['query_span','source_spans','operation'])&&anchor.operation==='CASEFOLD_LITERAL_CONTEXT_NOT_IDENTITY'&&
      span(caseInfo.query,anchor.query_span)&&!MASK.test(anchor.query_span.text)&&
      !used.has(encoded(anchor.query_span))&&Array.isArray(anchor.source_spans)&&anchor.source_spans.length>0,
      'property context uses an exact original public span, not identity inference');
    used.add(encoded(anchor.query_span));const positions=new Set();
    for(const source of anchor.source_spans){
      const start=source.start-quote.start,end=source.end-quote.start;
      need(exact(source,['start','end','text'])&&integer(start)&&integer(end)&&start<end&&end<=chars.length&&
        chars.slice(start,end).join('')===source.text&&source.text.toLowerCase()===anchor.query_span.text.toLowerCase()&&
        !word(chars[start-1])&&!word(chars[end])&&!positions.has(start),
        'exact source context spans cannot borrow substring owners');positions.add(start);
    }
  }
  return true;
}

export async function verifyPropertyOwnerKind(license,quote,owner){
  const proof=license.owner_kind,head=proof?.actor_head,projection=license.literal_sentence_projection;
  need(exact(proof,['version','kind','page_id','page_sha256','source_sentence','source_sentence_sha256','actor_head',
    'literal_sentence_projection_sha256','kinds','entity','lemma','lookup','lookup_canonicalization','resource_binding','supporting_senses',
    'identity_authority','factual_support_certified','sha256'])&&proof.version==='source-owned-person-organization-kind/1'&&
    proof.page_id===license.page_id&&proof.page_sha256===license.page_sha256&&same(proof.source_sentence,quote)&&
    proof.source_sentence_sha256===await hash(quote.text)&&proof.literal_sentence_projection_sha256===await hash(projection)&&
    proof.identity_authority===false&&proof.factual_support_certified===false&&
    proof.sha256===await hash(Object.fromEntries(Object.entries(proof).filter(([k])=>k!=='sha256')))&&
    exact(head,['text','start','end','lemma','pos','tag','source_ner'])&&same(
      Object.fromEntries(['text','start','end','lemma'].map(k=>[k,head[k]])),license.actor_relation.actor_head)&&
    head.pos===owner.pos&&head.tag===owner.tag&&typeof head.source_ner==='string',
    'closed source-owned owner-kind witness with exact sentence/head/resource commitments');
  if(proof.kind==='SOURCE_NER'){
    const entity=proof.entity,raw=cp(quote.text),lo=entity?.start-quote.start,hi=entity?.end-quote.start;
    need(exact(entity,['text','start','end','label'])&&integer(lo)&&integer(hi)&&lo<hi&&hi<=raw.length&&
      raw.slice(lo,hi).join('')===entity.text&&entity.start<=head.start&&entity.end>=head.end&&
      ['PERSON','ORG'].includes(entity.label)&&head.source_ner===entity.label&&
      same(proof.kinds,[entity.label==='PERSON'?'person':'organization'])&&proof.lemma===null&&proof.lookup===null&&
      proof.resource_binding===null&&proof.lookup_canonicalization===null&&same(proof.supporting_senses,[]),
      'only exact PERSON/ORG source entities can type an owner; GPE/LOC is not organizational identity');
    return true;
  }
  // The resource is a frozen lexical dependency, not a table of corpus names.
  const resource={resource:'WordNet',availability:'AVAILABLE',proper_name_lookups_permitted:false,
    ancestry:'ALL_HYPERNYM_PATHS',version:'3.0',nltk_version:'3.10.4',
    sha256:'cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59'};
  const lookup=proof.lookup,senses=lookup?.senses,compatible=[];
  need(proof.kind==='COMMON_NOUN_WORDNET'&&head.pos==='NOUN'&&head.source_ner===''&&
    typeof head.lemma==='string'&&head.lemma===head.lemma.toLowerCase()&&/[\p{Ll}]/u.test(head.lemma)&&
    proof.lemma===head.lemma&&proof.entity===null&&same(proof.resource_binding,resource)&&
    proof.lookup_canonicalization==='LEXICOGRAPHIC_SYNSETS_LEMMAS_AND_PATHS_1'&&
    exact(lookup,['lemma','status','senses'])&&lookup.lemma===proof.lemma&&lookup.status==='SENSES_AVAILABLE'&&
    Array.isArray(senses)&&senses.length>0&&senses.length<=128&&new Set(senses.map(s=>s.synset)).size===senses.length,
    'a proper name/location cannot borrow a common-noun lexical kind');
  const synset=value=>typeof value==='string'&&/^[a-z0-9_'.-]+\.n\.\d{2}$/.test(value);
  const compare=(a,b)=>Array.isArray(a)&&Array.isArray(b)?(()=>{for(let i=0;i<Math.min(a.length,b.length);i++){const c=compare(a[i],b[i]);if(c)return c;}return a.length-b.length;})():a<b?-1:a>b?1:0;
  const sorted=values=>same(values,[...values].sort(compare));
  const path=(value,last)=>Array.isArray(value)&&value.length>0&&value.length<=64&&value.every(synset)&&
    value[0]==='entity.n.01'&&value.at(-1)===last&&new Set(value).size===value.length;
  for(const sense of senses){
    need(exact(sense,['synset','ordinary_lemmas','person_possible','person_paths','possible_kinds'])&&synset(sense.synset)&&
      Array.isArray(sense.ordinary_lemmas)&&sense.ordinary_lemmas.length>0&&sorted(sense.ordinary_lemmas)&&sense.ordinary_lemmas.every(value=>
        typeof value==='string'&&value===value.toLowerCase()&&value.replaceAll('_',' ')===proof.lemma)&&
      exact(sense.possible_kinds,['person','organization','place'])&&
      Object.values(sense.possible_kinds).every(value=>typeof value==='boolean')&&
      typeof sense.person_possible==='boolean'&&sense.person_possible===sense.possible_kinds.person&&
      Array.isArray(sense.person_paths)&&sorted(sense.person_paths)&&sense.person_paths.every(p=>path(p,sense.synset)&&p.includes('person.n.01'))&&
      sense.person_possible===(sense.person_paths.length>0),'ordinary noun sense/path/kind values required, not key presence');
    const kinds=['organization','person'].filter(k=>sense.possible_kinds[k]===true);
    if(kinds.length)compatible.push({sense,kinds});
  }
  need(sorted(senses.map(s=>s.synset)),'ordinary noun senses retain canonical lexical order');
  const supports=proof.supporting_senses;
  need(compatible.length>0&&Array.isArray(supports)&&supports.length===compatible.length,'every compatible ordinary sense must retain its own paths');
  for(const [i,support]of supports.entries()){
    const {sense,kinds}=compatible[i];
    need(exact(support,['synset','kinds','hypernym_paths'])&&support.synset===sense.synset&&same(support.kinds,kinds)&&
      Array.isArray(support.hypernym_paths)&&support.hypernym_paths.length>0&&sorted(support.hypernym_paths)&&support.hypernym_paths.every(p=>
        path(p,sense.synset)&&kinds.some(k=>p.includes(k+'.n.01')))&&
      kinds.every(k=>support.hypernym_paths.some(p=>p.includes(k+'.n.01')))&&
      same(support.hypernym_paths.filter(p=>p.includes('person.n.01')),sense.person_paths),
      'true person/organization kind requires its full resource path to the same sense');
  }
  need(same(proof.kinds,[...new Set(supports.flatMap(s=>s.kinds))].sort()),'owner kind union differs from its supported senses');
  return true;
}

const LOCAL_FORM='source-literal-qualified-context/1';
const LOCAL_FAMILIES=['SOURCE_CONTEXT_NOMINAL/1','SOURCE_CONTEXT_QUALIFIED_PROPERTY/1'];
const LOCAL_RESOURCE={resource:'WordNet',availability:'AVAILABLE',proper_name_lookups_permitted:false,
  ancestry:'ALL_HYPERNYM_PATHS',version:'3.0',nltk_version:'3.10.4',
  sha256:'cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59'};
const localOpaque=text=>/\[\[(?:REDACTION|MASK)|\[(?:REDACT(?:ED|ION)?|MASKED)[^\]]*\]/iu.test(text)||MASK.test(text);
const localNoAuthority=['source_ascription_authorized','identity_authority','inner_execution','event_join_authority','world_truth'];
const withoutSeal=value=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=='sha256'));
const compareLex=(a,b)=>Array.isArray(a)&&Array.isArray(b)?(()=>{for(let i=0;i<Math.min(a.length,b.length);i++){const n=compareLex(a[i],b[i]);if(n)return n;}return a.length-b.length;})():a<b?-1:a>b?1:0;
const lexicalOrder=values=>same(values,[...values].sort(compareLex));
const localTokenKeys=['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'];
const localWord=c=>c!==undefined&&/[\p{L}\p{N}_]/u.test(c);

function rawLocalToken(token,text){
  const chars=cp(text);
  need(exact(token,localTokenKeys)&&Array.isArray(token.span)&&token.span.length===2&&token.span.every(integer)&&
    token.span[0]<token.span[1]&&token.span[1]<=chars.length&&typeof token.text==='string'&&
    chars.slice(...token.span).join('')===token.text&&['pos','tag','dep'].every(k=>typeof token[k]==='string'&&token[k])&&
    Array.isArray(token.head_span)&&token.head_span.length===2&&token.head_span.every(integer)&&
    token.head_span[0]<token.head_span[1]&&token.head_span[1]<=chars.length&&
    typeof token.is_punct==='boolean'&&typeof token.is_space==='boolean'&&token.is_space===/^\s+$/u.test(token.text)&&
    Array.isArray(token.VerbForm)&&token.VerbForm.every(v=>typeof v==='string'),
    'genitive witness must retain exact original token/head codepoints and types');
  return token;
}

async function localGenitiveAnchor(anchor,caseInfo,page,quote,tokens){
  const e=anchor.source_entity,w=anchor.possessor_witness,query=cp(caseInfo.query),chars=cp(page.text);
  need(exact(w,['version','query_entity','query_name_span','query_genitive_span','source_name_span','source_genitive_span',
    'query_name_tokens','source_name_tokens','query_head','source_head','query_possessed_head','source_possessed_head',
    'query_genitive_token','source_genitive_token',
    'query_proper_dependents','source_proper_dependents','source_entity_sha256','query_sha256','source_quote_sha256',
    'maximum_evidence_class','identity_authority','factual_support_certified','event_join_authority','sha256'])&&
    w.version==='literal-genitive-context-witness/1'&&w.maximum_evidence_class===1&&
    ['identity_authority','factual_support_certified','event_join_authority'].every(k=>w[k]===false)&&
    w.source_entity_sha256===await hash(e)&&w.query_sha256===await hash(caseInfo.query)&&
    w.source_quote_sha256===await hash(quote.text)&&w.sha256===await hash(withoutSeal(w)),
    'closed selfsealed genitive context witness, never source identity or execution');
  const qe=w.query_entity,qn=w.query_name_span,sn=w.source_name_span,qg=w.query_genitive_span,sg=w.source_genitive_span;
  need(exact(qe,['start','end','text','label'])&&qe.label==='PERSON'&&span(caseInfo.query,qe)&&!localOpaque(qe.text)&&
    [qn,qg].every(s=>exact(s,['start','end','text'])&&span(caseInfo.query,s))&&
    [sn,sg].every(s=>exact(s,['start','end','text'])&&span(page.text,s))&&
    qe.start===qn.start&&qn.end<=qe.end&&qe.end<=qg.end&&
    qn.text.toLowerCase()===sn.text.toLowerCase()&&!localOpaque(qn.text)&&
    !localWord(query[qn.start-1])&&!localWord(query[qn.end])&&!localWord(chars[sn.start-1])&&!localWord(chars[sn.end])&&
    qg.start===qn.end&&sg.start===sn.end&&[qg.text,sg.text].every(s=>["'s",'\u2019s'].includes(s))&&
    e.start<=sn.start&&sg.end<e.end&&same(anchor.input_spans,[qn])&&
    !tokens.some(t=>t.tag==='MD'||t.dep==='neg'),
    'whole-token query PERSON possessive and inherited enclosing source PERSON/ORG required');
  const sourceMap=new Map(tokens.map(t=>[t.span.join(':'),t]));
  const names=(values,text,s,offset)=>{
    need(Array.isArray(values)&&values.length>0&&values.length<=128,'bounded complete proper-name token inventory required');
    let at=s.start-offset;
    for(const t of values){rawLocalToken(t,text);need(t.pos==='PROPN'&&t.dep!=='case'&&t.span[0]>=at&&
      /^\s*$/u.test(cp(text).slice(at,t.span[0]).join(''))&&t.span[1]<=s.end-offset,
      'genitive name cannot crop, normalize or retype a token');at=t.span[1];}
    need(values[0].span[0]===s.start-offset&&at===s.end-offset,'genitive name is the complete exact token span');
  };
  names(w.query_name_tokens,caseInfo.query,qn,0);names(w.source_name_tokens,quote.text,sn,quote.start);
  for(const t of w.source_name_tokens)need(same(t,sourceMap.get(t.span.join(':'))),'source name token differs from original full quote');
  const qh=rawLocalToken(w.query_head,caseInfo.query),sh=rawLocalToken(w.source_head,quote.text),
    qp=rawLocalToken(w.query_possessed_head,caseInfo.query),sp=rawLocalToken(w.source_possessed_head,quote.text);
  need(same(qh,w.query_name_tokens.at(-1))&&same(sh,w.source_name_tokens.at(-1))&&
    [qh,sh].every(t=>t.pos==='PROPN'&&t.dep==='poss')&&same(qh.head_span,qp.span)&&same(sh.head_span,sp.span)&&
    !same(qh.span,qp.span)&&!same(sh.span,sp.span)&&same(sh,sourceMap.get(sh.span.join(':')))&&
    same(sp,sourceMap.get(sp.span.join(':'))),'original name-level possessive head relation required on both sides');
  const sourceCase=sourceMap.get([sg.start-quote.start,sg.end-quote.start].join(':'));
  const queryCase=rawLocalToken(w.query_genitive_token,caseInfo.query);
  need(sourceCase?.dep==='case'&&same(sourceCase.head_span,sh.span)&&sourceCase.text===sg.text&&
    same(sourceCase,w.source_genitive_token)&&same(queryCase.span,[qg.start,qg.end])&&
    queryCase.text===qg.text&&queryCase.dep==='case'&&same(queryCase.head_span,qh.span),
    'both genitives must retain their original case tokens, not nearby apostrophes');
  const queryNames=new Map(w.query_name_tokens.map(t=>[t.span.join(':'),t]));
  for(const t of w.query_name_tokens){let current=t;const seen=new Set();
    while(!same(current.span,qh.span)){const k=current.span.join(':');need(!seen.has(k),'cyclic query name');seen.add(k);
      current=queryNames.get(current.head_span.join(':'));need(current,'query PERSON name is detached from its own possessor');}}
  const descendants=t=>{let current=t;const seen=new Set();while(!same(current.span,sh.span)&&current.dep!=='ROOT'){
    const k=current.span.join(':');need(!seen.has(k),'cyclic source possessor subtree');seen.add(k);current=sourceMap.get(current.head_span.join(':'));
    need(current,'detached source possessor subtree');}return same(current.span,sh.span);};
  const own=new Set(w.source_name_tokens.map(t=>t.span.join(':'))),proper=t=>t.pos==='PROPN';
  need(Array.isArray(w.source_proper_dependents)&&same(w.source_proper_dependents,
    tokens.filter(t=>proper(t)&&!own.has(t.span.join(':'))&&descendants(t))),
    'all unmatched source proper-name dependents must remain visible');
  need(Array.isArray(w.query_proper_dependents)&&w.query_proper_dependents.length<=128,
    'original unmatched query proper-name dependents required');
  const qdeps=new Map(queryNames),keys=new Set();
  for(const t of w.query_proper_dependents){rawLocalToken(t,caseInfo.query);const k=t.span.join(':');
    need(proper(t)&&!queryNames.has(k)&&!keys.has(k),'query proper-name dependents cannot be hidden or duplicated');keys.add(k);qdeps.set(k,t);}
  for(const t of w.query_proper_dependents){let current=t;const seen=new Set();while(!same(current.span,qh.span)){
    const k=current.span.join(':');need(!seen.has(k),'cyclic unmatched query name');seen.add(k);current=qdeps.get(current.head_span.join(':'));
    need(current,'unmatched query name is not the recorded possessor dependent');}}
}

async function localActorAnchors(anchors,caseInfo,page,quote,tokens){
  need(Array.isArray(anchors)&&anchors.length>0&&anchors.length<=128,'literal public/source actor anchors required');
  const entityKeys=new Set(),chars=cp(page.text),query=cp(caseInfo.query);
  for(const anchor of anchors){const e=anchor.source_entity,genitive=anchor.operation==='CASEFOLD_POSSESSOR_SUBSPAN_CONTEXT_NOT_IDENTITY/1';
    need(exact(anchor,['source_entity','input_spans','operation',...(genitive?['possessor_witness']:[])])&&
      (genitive||anchor.operation==='CASEFOLD_LITERAL_CONTEXT_NOT_IDENTITY')&&
      exact(e,['start','end','text','label'])&&span(page.text,e)&&['PERSON','ORG'].includes(e.label)&&
      e.start>=quote.start&&e.end<=quote.end&&!entityKeys.has(encoded(e))&&
      !localWord(chars[e.start-1])&&!localWord(chars[e.end])&&Array.isArray(anchor.input_spans)&&anchor.input_spans.length>0,
      'source entity may not be a GPE, hidden owner or substring match');entityKeys.add(encoded(e));
    if(genitive){await localGenitiveAnchor(anchor,caseInfo,page,quote,tokens);continue;}
    const spans=new Set();
    for(const s of anchor.input_spans){need(exact(s,['start','end','text'])&&span(caseInfo.query,s)&&!localOpaque(s.text)&&
      s.text.toLowerCase()===e.text.toLowerCase()&&!localWord(query[s.start-1])&&!localWord(query[s.end])&&!spans.has(encoded(s)),
      'literal actor anchor must retain the original public span, not canonical identity');spans.add(encoded(s));}
  }
  need(anchors.every(a=>a.operation===anchors[0].operation),'genitive fallback cannot mix with the old literal-anchor branch');
}

async function localNominalAlternative(value,quote,sourceNP,tokens,map){
  need(exact(value,['version','operation','source_np','original_projection','standalone_projection','token_alignment',
    'nominal_head','old_governor','coordinator','external_pp','explained_edits','original_ner','source_quote_sha256',
    'maximum_evidence_class','original_parse_rewritten','factual_support_certified','identity_authority','event_join_authority','sha256'])&&
    value.version==='source-exact-coordinate-NP-alternative/1'&&value.operation==='EXTERNAL_COORDINATE_OF_PP_LOCAL_NP'&&
    same(value.source_np,sourceNP)&&same(value.original_projection,tokens)&&value.source_quote_sha256===await hash(quote.text)&&
    value.maximum_evidence_class===1&&['original_parse_rewritten','factual_support_certified','identity_authority','event_join_authority']
      .every(k=>value[k]===false)&&value.sha256===await hash(withoutSeal(value)),
    'closed selfsealed NP alternative retaining the entire original account, not rewritten source syntax');
  const lo=sourceNP.start-quote.start,hi=sourceNP.end-quote.start,part=tokens.filter(t=>lo<=t.span[0]&&t.span[1]<=hi),
    own=new Map(part.map(t=>[t.span.join(':'),t]));
  need(part.length>0&&part.length<=128&&part[0].span[0]===lo&&part.at(-1).span[1]===hi&&
    part.every(t=>!['VERB','AUX','PRON','CCONJ'].includes(t.pos)),
    'alternative must retain the whole bounded ordinary nominal substring');
  const head=value.nominal_head,governor=value.old_governor,coordinator=value.coordinator,pp=value.external_pp;
  for(const t of [head,governor,coordinator,pp])need(same(t,map.get(t?.span?.join(':'))),
    'alternative boundary/edge witnesses must be exact original quote tokens');
  need(own.has(head.span.join(':'))&&head.pos==='NOUN'&&head.dep==='conj'&&same(head.head_span,governor.span)&&
    !own.has(governor.span.join(':'))&&['NOUN','PROPN'].includes(governor.pos)&&
    coordinator.text.toLowerCase()==='and'&&coordinator.pos==='CCONJ'&&coordinator.dep==='cc'&&
    same(coordinator.head_span,governor.span)&&governor.span[1]<=coordinator.span[0]&&coordinator.span[0]<head.span[0]&&
    same(tokens.filter(t=>t.text.toLowerCase()==='and'&&t.pos==='CCONJ'&&t.dep==='cc'&&same(t.head_span,governor.span)&&
      governor.span[1]<=t.span[0]&&t.span[0]<head.span[0]),[coordinator]),
    'alternative needs one visible nominal AND boundary, not arbitrary standalone NP success');
  const external=part.filter(t=>!same(t.span,head.span)&&!own.has(t.head_span.join(':')));
  need(same(external,[pp])&&pp.text.toLowerCase()==='of'&&pp.pos==='ADP'&&pp.dep==='prep'&&
    same(pp.head_span,governor.span)&&tokens.findIndex(t=>same(t.span,pp.span))===tokens.findIndex(t=>same(t.span,head.span))+1,
    'only the adjacent external of-PP edge crossing the nominal coordination may be explained');
  for(const token of tokens){let cursor=token;const seen=new Set();
    while(!same(cursor.span,head.span)&&!same(cursor.span,pp.span)&&cursor.dep!=='ROOT'){
      const k=cursor.span.join(':');need(!seen.has(k),'cyclic original alternative subtree');seen.add(k);cursor=map.get(cursor.head_span.join(':'));}
    if(same(cursor.span,head.span)||same(cursor.span,pp.span))need(own.has(token.span.join(':')),
      'alternative source NP dropped an original dependent or qualifier');}
  const ner=value.original_ner;
  need(Array.isArray(ner)&&ner.length<=128,'original NER inventory required beside the alternative');
  let entityEnd=0;
  for(const e of ner){need(exact(e,['start','end','text','label'])&&span(quote.text,e)&&e.start>=entityEnd&&
    typeof e.label==='string'&&/^[A-Z_]{1,32}$/.test(e.label)&&
    tokens.some(t=>t.span[0]===e.start)&&tokens.some(t=>t.span[1]===e.end),
    'original NER spans cannot be normalized, overlapped or cropped');entityEnd=e.end;}
  need(!ner.some(e=>e.start<head.span[1]&&head.span[0]<e.end),'alternative nominal head cannot be a retyped named entity');
  const standalone=value.standalone_projection,alignment=value.token_alignment;
  need(Array.isArray(standalone)&&standalone.length===part.length&&Array.isArray(alignment)&&alignment.length===part.length,
    'standalone/source token bijection required');
  let at=0;
  for(const [i,t]of standalone.entries()){
    rawLocalToken(t,sourceNP.text);const old=part[i],e=ner.find(e=>e.start<=old.span[0]&&old.span[1]<=e.end),row=alignment[i];
    need(t.span[0]>=at&&/^\s*$/u.test(cp(sourceNP.text).slice(at,t.span[0]).join(''))&&
      same(t.span,[old.span[0]-lo,old.span[1]-lo])&&['text','pos','tag','is_punct','is_space','VerbForm'].every(k=>same(t[k],old[k]))&&
      exact(row,['source_span','standalone_span','text','pos','tag','ner'])&&same(row,{source_span:old.span,standalone_span:t.span,
        text:old.text,pos:old.pos,tag:old.tag,ner:e?.label??''}),
      'standalone token surface/POS/NER/alignment cannot differ from original raw evidence');at=t.span[1];
  }
  need(standalone[0].span[0]===0&&at===cp(sourceNP.text).length,'standalone parse cannot discard boundary modifiers');
  const altMap=new Map(standalone.map(t=>[t.span.join(':'),t])),roots=standalone.filter(t=>t.dep==='ROOT');
  need(roots.length===1&&roots[0].pos==='NOUN'&&same(roots[0].span,roots[0].head_span)&&
    standalone.every(t=>altMap.has(t.head_span.join(':'))),'one complete standalone nominal graph required');
  const alt=roots[0],altPP=standalone[part.findIndex(t=>same(t.span,pp.span))];
  for(const [i,old]of part.entries()){
    const t=standalone[i];
    if(same(old.span,head.span))need(same(t,alt),'only the old nominal head may receive ROOT boundary packaging');
    else if(same(old.span,pp.span))need(t.dep===old.dep&&same(t.head_span,alt.span),'only the witnessed of-PP may take the alternative head');
    else need(own.has(old.head_span.join(':'))&&t.dep===old.dep&&
      same(t.head_span,[old.head_span[0]-lo,old.head_span[1]-lo]),'unexplained internal dependency change in alternative NP');
    let cursor=t;const seen=new Set();while(!same(cursor.span,alt.span)){
      const k=cursor.span.join(':');need(!seen.has(k),'cyclic standalone nominal graph');seen.add(k);cursor=altMap.get(cursor.head_span.join(':'));}
  }
  need(same(value.explained_edits,[{kind:'ROOT_BOUNDARY_PACKAGING',original:head,alternative:alt},
    {kind:'ONE_CROSSED_OF_PP_HEAD',original:pp,alternative:altPP}]),
    'exact two explained syntax edits required, not an intended-tree or factual claim');
}

export async function nominalSourceAccountKey(value){
  const account=Object.fromEntries(Object.entries(value.source_context_proof).filter(([k])=>k!=='nominal_selection'));
  return hash({case_sha256:value.case_sha256,reading_sha256:value.reading_sha256,
    completed_input_sha256:value.literal_proof.completed_input_sha256,source_context_proof:account});
}

async function verifyLocalAttemptSeeds(attempt,record,branch,method,wires,late){
  const ordinary=[...wires.values()].filter(v=>v.wire.binding.reading_id===branch.reading.id&&
    v.wire.review_input.version!=='independent-source-literal-review/1');
  need(Array.isArray(attempt.seed_refs)&&attempt.seed_refs.length<=ordinary.reduce((n,v)=>n+v.proposals.size,0)&&
    (!late||attempt.seed_refs.length>0),'bounded late forms require their own new ordinary breadth seeds');
  const seen=new Set(),seeds=[];
  for(const ref of attempt.seed_refs){
    need(exact(ref,['proposal_review_wire_id','proposal_sha256','review_sha256'])&&
      typeof ref.proposal_review_wire_id==='string'&&/^[a-f0-9]{64}$/.test(ref.proposal_sha256)&&
      /^[a-f0-9]{64}$/.test(ref.review_sha256)&&!seen.has(encoded(ref)),
      'closed unique proposal/review seed commitments');seen.add(encoded(ref));
    const value=ordinary.find(v=>v.wire.id===ref.proposal_review_wire_id);
    need(value,'local seed cannot borrow another reading or local attempt');
    const origin=method.reading_work.records.find(r=>r.receipt_links.some(l=>
      l.stage==='live_r_proposal_review_v1'&&l.call_id===value.wire.receipt.call_id));
    need(origin&&origin.ordinal<record.ordinal&&origin.reading_id===branch.reading.id&&
      (late?origin.phase==='BREADTH':['DECLARED_FORM_FIRST_PASS','SOURCE_COMPLEMENT'].includes(origin.phase)),
      'local seed phase must precede its exact early/late attempt');
    const matches=[];
    for(const item of value.proposals.values())if(await hash(item.proposal)===ref.proposal_sha256&&
      await hash(item.review)===ref.review_sha256)matches.push(item);
    need(matches.length===1,'seed hashes must replay one exact original proposal and review');seeds.push(matches[0]);
  }
  for(const d of attempt.proposed){
    if(d.source_context_proof?.family!=='SOURCE_CONTEXT_NOMINAL/1'){
      need(!late,'property enumeration is early-only');continue;
    }
    need(seeds.some(s=>same(s.proposal,d.origin?.original_proposal)&&same(s.review,d.origin?.original_review)),
      'every nominal derivation owns its exact retained source nomination/review seed');
  }
}

async function verifyCombinedLocalAttemptIdentity(attempts,branch,method,records){
  need(attempts.reduce((n,a)=>n+a.proposed.length,0)<=8,'early and late attempts share one eight-form budget');
  const keys=new Set(),surface=s=>{need(typeof s==='string','literal display surface required');return s.toLowerCase().trim().replace(/\s+/gu,' ');};
  for(const [index,attempt]of attempts.entries()){
    const record=records[index];
    for(const d of attempt.proposed){
      const key=await nominalSourceAccountKey(d);
      need(!keys.has(key),'a late attempt cannot retry an earlier structural/source account or HOLD');keys.add(key);
      for(const row of branch.candidates){
        const created=method.reading_work.records.find(r=>r.receipt_links.some(l=>
          l.stage==='live_r_focal_review_v1'&&l.call_id===row.focal_review_receipt?.call_id));
        if(created&&created.ordinal<record.ordinal)need(surface(row.fill)!==surface(d.proposal.fill),
          'an already displayed source surface cannot gain another local account');
      }
    }
  }
  const fills=branch.candidates.map(c=>surface(c.fill));
  need(new Set(fills).size===fills.length,'indexed local attempts cannot create duplicate displayed votes');
}

export async function verifyNominalAttemptIdentity(attempt,branch){
  if(!attempt.proposed.some(d=>Object.hasOwn(d.source_context_proof,'nominal_selection')))return;
  const keys=new Set(),oldKeys=new Set(),surface=s=>{need(typeof s==='string','literal display surface required');return s.toLowerCase().trim().replace(/\s+/gu,' ');},
    prior=branch.candidates.filter(c=>c.proposal_review_wire_id!==attempt.proposal_review_wire_id);
  for(const held of branch.held??[]){const row=held.candidate;
    if(row?.source_local_derivation&&row.proposal_review_wire_id!==attempt.proposal_review_wire_id)
      oldKeys.add(await nominalSourceAccountKey(row.source_local_derivation));}
  need(attempt.proposed.length+prior.length<=8,'new accounts cannot expand the existing reading candidate budget');
  for(const d of attempt.proposed){const key=await nominalSourceAccountKey(d);
    need(!keys.has(key)&&!oldKeys.has(key),'description, proposal ID or review prose cannot resample an identical or previously held structural/source account');keys.add(key);
    need(!prior.some(c=>surface(c.fill)===surface(d.proposal.fill)),
      'an already displayed equivalent surface cannot gain another local account vote');
  }
  const fills=branch.candidates.map(c=>surface(c.fill));
  need(new Set(fills).size===fills.length,'nominal account selection cannot create duplicate displayed fill/rank votes');
}

async function localNominalSelection(value,selection,page,quote,tokens,map){
  const a=value.source_context_proof,o=value.origin.original_proposal,p=value.proposal,
    parent=selection?.parent_phrase_span,selected=selection?.selected_phrase_span;
  need(exact(selection,['version','operation','parent_proposal_sha256','parent_phrase_span','selected_phrase_span',
    'coordination_boundaries','sibling_spans','source_projection_sha256','sha256'])&&
    selection.version==='source-nominal-selection/1'&&
    ['COMPLETE_COORDINATE_BRANCH','SAME_TEXT_NEW_ACCOUNT'].includes(selection.operation)&&
    selection.parent_proposal_sha256===await hash(o)&&selection.source_projection_sha256===await hash(a.sentence_projection)&&
    selection.sha256===await hash(withoutSeal(selection))&&
    [parent,selected].every(s=>exact(s,['start','end','text'])&&span(page.text,s))&&
    parent.text===o.source_phrase&&quote.start<=parent.start&&parent.end<=quote.end&&
    parent.start<=selected.start&&selected.end<=parent.end&&same(selected,a.source_np)&&same(selected,value.literal_proof.phrase_span),
    'closed selfsealed exact nominal selection, not an arbitrary source subphrase');
  const at=quote.text.indexOf(o.source_phrase);
  need(at>=0&&quote.text.indexOf(o.source_phrase,at+1)<0&&parent.start===quote.start+cp(quote.text.slice(0,at)).length,
    'selection parent is the original uniquely nominated phrase in the unchanged quote');
  if(selection.operation==='SAME_TEXT_NEW_ACCOUNT'){
    need(same(selected,parent)&&same(selection.coordination_boundaries,[])&&same(selection.sibling_spans,[])&&p.fill===o.fill,
      'same-text account needs its whole exact parent and new structural account, not a changed surface or nonce');
    return;
  }
  const lo=parent.start-quote.start,hi=parent.end-quote.start,part=tokens.filter(t=>lo<=t.span[0]&&t.span[1]<=hi),
    own=new Map(part.map(t=>[t.span.join(':'),t]));
  need(part.length>0&&part[0].span[0]===lo&&part.at(-1).span[1]===hi&&
    !part.some(t=>t.pos==='AUX'||t.pos==='VERB'&&(t.VerbForm.includes('Fin')||['VBD','VBP','VBZ','MD'].includes(t.tag)))&&
    !part.some(t=>['relcl','ccomp','csubj','advcl'].includes(t.dep)),
    'selection may not split a finite, relative or governing clause');
  const boundaries=part.filter(t=>t.pos==='CCONJ');
  need(boundaries.length>0&&boundaries.length<=7&&same(selection.coordination_boundaries,boundaries)&&
    boundaries.every(t=>t.text.toLowerCase()==='and'&&t.dep==='cc'&&['NOUN','PROPN'].includes(map.get(t.head_span.join(':'))?.pos)&&
      own.has(t.head_span.join(':')))&&!part.some(t=>['both','either','neither','between','respectively'].includes(t.text.toLowerCase()))&&
    !part.some(t=>!own.has(t.head_span.join(':'))&&map.get(t.head_span.join(':'))?.text.toLowerCase()==='between'),
    'all original nominal AND boundaries and correlated/collective scope must remain, not OR/BUT or a cropped branch');
  const chars=cp(quote.text),cuts=[lo,...boundaries.flatMap(t=>t.span),hi],segments=[];
  for(let i=0;i<cuts.length;i+=2){let start=cuts[i],end=cuts[i+1];
    while(start<end&&/\s/u.test(chars[start]))start++;
    while(end>start&&/\s/u.test(chars[end-1]))end--;
    const members=part.filter(t=>start<=t.span[0]&&t.span[1]<=end);
    need(start<end&&members.length&&members[0].span[0]===start&&members.at(-1).span[1]===end,
      'complete token-aligned branches plus exact conjunctions/whitespace must partition the parent');
    segments.push({span:{start:quote.start+start,end:quote.start+end,text:chars.slice(start,end).join('')},members});
  }
  for(const [i,cc]of boundaries.entries()){
    const left=segments[i].members,right=segments[i+1].members,
      leftSet=new Set(left.map(t=>t.span.join(':'))),rightSet=new Set(right.map(t=>t.span.join(':'))),governor=map.get(cc.head_span.join(':')),
      heads=right.filter(t=>t.pos==='NOUN'&&t.dep==='conj'&&same(t.head_span,governor.span));
    need(leftSet.has(governor.span.join(':'))&&heads.length===1,
      'branch needs the exact original adjacent nominal cc/conj/head links');
    const leftRoots=left.filter(t=>!leftSet.has(t.head_span.join(':'))||same(t.span,t.head_span));
    const scopeHeads=leftRoots.filter(t=>['NOUN','PROPN'].includes(t.pos));
    need(scopeHeads.length===1,'outer nominal coordination scope must remain unambiguous');
    for(const head of scopeHeads)need(!tokens.some(t=>same(t.head_span,head.span)&&t.span[0]<head.span[0]&&
      (['amod','poss','nummod','neg','advmod','predet'].includes(t.dep)||t.dep==='det'&&t.tag!=='DT')),
      'shared outer pre-coordinate modifier/possessor/quantity scope cannot be discarded even with an inner conjunction governor');
    // A crossed of-PP remains governed by the separate, unchanged V7 proof.
    need(rightSet.has(heads[0].span.join(':')),'selected right head must remain inside its full branch');
  }
  const index=segments.findIndex(s=>same(s.span,selected));
  need(index>=0&&same(selection.sibling_spans,segments.filter((_,i)=>i!==index).map(s=>s.span)),
    'selected branch and every sibling must be exact, complete and in original source order');
}

function localProjection(proof,quote){
  const p=proof.sentence_projection,chars=cp(quote.text),map=new Map();let at=0;
  need(exact(p,['coordinate_system','maximum_tokens','tokens'])&&p.coordinate_system==='LOCAL_RAW_QUOTE_CODEPOINTS'&&
    p.maximum_tokens===128&&Array.isArray(p.tokens)&&p.tokens.length>0&&p.tokens.length<=128,'bounded original source dependency projection');
  for(const t of p.tokens){
    need(exact(t,['text','span','pos','tag','dep','head_span','is_punct','is_space','VerbForm'])&&
      Array.isArray(t.span)&&t.span.length===2&&t.span.every(integer)&&at<=t.span[0]&&t.span[0]<t.span[1]&&
      t.span[1]<=chars.length&&typeof t.text==='string'&&chars.slice(...t.span).join('')===t.text&&
      /^\s*$/u.test(chars.slice(at,t.span[0]).join(''))&&!map.has(t.span.join(':'))&&
      ['pos','tag','dep'].every(k=>typeof t[k]==='string'&&t[k])&&Array.isArray(t.head_span)&&t.head_span.length===2&&
      t.head_span.every(integer)&&t.head_span[0]<t.head_span[1]&&t.head_span[1]<=chars.length&&
      typeof t.is_punct==='boolean'&&typeof t.is_space==='boolean'&&t.is_space===/^\s+$/u.test(t.text)&&
      Array.isArray(t.VerbForm)&&t.VerbForm.every(v=>typeof v==='string'),'complete raw source token/head coverage');
    at=t.span[1];map.set(t.span.join(':'),t);
  }
  need(p.tokens[0].span[0]===0&&at===chars.length&&p.tokens.every(t=>map.has(t.head_span.join(':'))),
    'source condition cannot lose a prefix, suffix or dependency head');
  const roots=p.tokens.filter(t=>t.dep==='ROOT');
  need(roots.length===1&&['VERB','AUX'].includes(roots[0].pos)&&same(roots[0].span,roots[0].head_span)&&
    p.tokens.some(t=>['nsubj','nsubjpass','csubj','csubjpass'].includes(t.dep)&&t.pos!=='PRON'&&same(t.head_span,roots[0].span))&&
    (['VBD','VBP','VBZ','MD'].includes(roots[0].tag)||p.tokens.some(t=>['aux','auxpass'].includes(t.dep)&&
      (['VBD','VBP','VBZ','MD'].includes(t.tag)||t.VerbForm.includes('Fin'))&&same(t.head_span,roots[0].span)))&&
    p.tokens.every(t=>t.dep!=='neg'&&!['no','neither','without'].includes(t.text.toLowerCase())),
    'finite explicit account required; negation is not positive contextual authority');
  for(const token of p.tokens){const seen=new Set();let t=token;
    while(t.dep!=='ROOT'){const key=t.span.join(':');need(!seen.has(key),'cyclic source account');seen.add(key);t=map.get(t.head_span.join(':'));need(t,'detached source account');}}
  const operators=p.tokens.filter(t=>t.tag==='MD'||['mark','neg'].includes(t.dep)).map(t=>({start:quote.start+t.span[0],
    end:quote.start+t.span[1],text:t.text,dep:t.dep,tag:t.tag}));
  need(same(proof.source_operator_spans,operators),'source modality and conditional operators must survive completely');
  return {tokens:p.tokens,map};
}

export async function verifySourceLocalDerivation(value,caseInfo,reading,page){
  need(exact(value,['version','state','case_sha256','reading_sha256','reading_id','proposal','literal_proof','source_context_proof',
    'origin','maximum_evidence_class','new_candidate_id','new_independent_proposal_review_required','new_focal_assessment_and_review_required',
    'candidate_admission_approved','factual_support_validated','source_score_assigned','input_is_independent_corpus_evidence',
    'world_truth','identity_authority','event_join_authority','sha256'])&&value.version===LOCAL_FORM&&
    value.state==='PENDING_NEW_INDEPENDENT_REVIEW_AND_FOCAL_ACCOUNT'&&value.case_sha256===await hash(caseInfo)&&
    value.reading_sha256===await hash(reading)&&value.reading_id===reading.id&&value.maximum_evidence_class===1&&
    value.new_independent_proposal_review_required===true&&value.new_focal_assessment_and_review_required===true&&
    ['candidate_admission_approved','factual_support_validated','source_score_assigned','input_is_independent_corpus_evidence',
      'world_truth','identity_authority','event_join_authority'].every(k=>value[k]===false)&&
    value.sha256===await hash(withoutSeal(value)),'closed pending local derivation, not a factual/admission flag');
  const p=value.proposal,l=value.literal_proof,a=value.source_context_proof,chars=cp(page.text);
  need(exact(p,['proposal_id','fill','page_id','quote','source_phrase','transformation'])&&/^p[1-8]$/.test(p.proposal_id)&&
    p.page_id===page.id&&page.source_sha256===await hash(page.text)&&
    [p.fill,p.quote,p.source_phrase].every(s=>typeof s==='string'&&s.trim()&&!localOpaque(s))&&
    exact(p.transformation,['kind','description'])&&typeof p.transformation.description==='string'&&p.transformation.description&&
    cp(p.transformation.description).length<=512,'local proposal own raw page and visible form required');
  need(exact(l,['quote_span','phrase_span','qualification_paragraph','source_context_incomplete','completed_input','completed_input_sha256',
    'raw_source_binding_validated','transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'])&&
    [l.quote_span,l.phrase_span,l.qualification_paragraph].every(s=>exact(s,['start','end','text'])&&span(page.text,s))&&
    l.quote_span.text===p.quote&&l.phrase_span.text===p.source_phrase&&l.quote_span.start<=l.phrase_span.start&&
    l.phrase_span.end<=l.quote_span.end&&l.qualification_paragraph.start<=l.quote_span.start&&
    l.quote_span.end<=l.qualification_paragraph.end&&typeof caseInfo.focal_marker==='string'&&caseInfo.focal_marker&&
    caseInfo.query.split(caseInfo.focal_marker).length===2&&l.completed_input===caseInfo.query.replace(caseInfo.focal_marker,p.fill)&&
    l.completed_input_sha256===await hash(l.completed_input)&&l.raw_source_binding_validated===true&&
    ['transformation_semantics_validated','grammar_validated','factual_support_validated','candidate_admission_approved'].every(k=>l[k]===false)&&
    value.new_candidate_id==='live_source_'+(await hash([reading.id,p,l])).slice(0,32),'new form literal proof and own candidate ID');
  const first=page.text.indexOf(p.quote),part=p.quote.indexOf(p.source_phrase);
  need(first>=0&&page.text.indexOf(p.quote,first+1)<0&&part>=0&&p.quote.indexOf(p.source_phrase,part+1)<0,
    'local source quote/phrase must be unique, including overlapping occurrences');
  const before=chars.slice(0,l.quote_span.start).join(''),after=chars.slice(l.quote_span.end).join('');
  const last=before.lastIndexOf('\n\n'),next=after.indexOf('\n\n');
  const start=last<0?0:cp(before.slice(0,last)).length+2,end=next<0?chars.length:l.quote_span.end+cp(after.slice(0,next)).length;
  need(same(l.qualification_paragraph,{start,end,text:chars.slice(start,end).join('')})&&
    l.source_context_incomplete===localOpaque(l.qualification_paragraph.text),'entire raw qualification and actual mask presence required');
  const nominal=a?.family===LOCAL_FAMILIES[0];
  need(LOCAL_FAMILIES.includes(a?.family)&&exact(a,['page_id','page_sha256','source_quote','qualification','source_context_incomplete',
    'source_actor_anchors','raw_qualification_watch','sentence_projection','source_operator_spans','maximum_evidence_class',
    ...localNoAuthority,'family',...(nominal?['source_np','condition_kind','syntactic_witness',
      ...(Object.hasOwn(a,'nominal_selection')?['nominal_selection']:[]),
      ...(Object.hasOwn(a,'source_np_alternative_syntax')?['source_np_alternative_syntax']:[])]:
      ['public_carrier','source_carrier','property_span','carrier_bridge','purpose','input_premises','same_owner_issue_REVIEW_REQUIRED',
        'source_conditions_not_established_as_fulfilled'])])&&a.page_id===page.id&&a.page_sha256===page.source_sha256&&
    same(a.source_quote,l.quote_span)&&same(a.qualification,l.qualification_paragraph)&&
    a.source_context_incomplete===l.source_context_incomplete&&a.maximum_evidence_class===1&&localNoAuthority.every(k=>a[k]===false),
    'closed source context family and nonexecution scope');
  const {tokens,map}=localProjection(a,l.quote_span);
  await localActorAnchors(a.source_actor_anchors,caseInfo,page,l.quote_span,tokens);
  const watch=a.raw_qualification_watch;
  const qend=l.quote_span.end,firstEnd=page.text.indexOf('\n\n',cp(page.text).slice(0,qend).join('').length);
  const secondEnd=page.text.indexOf('\n\n',(firstEnd<0?page.text.length:firstEnd)+2);
  const watchEnd=secondEnd<0?chars.length:cp(page.text.slice(0,secondEnd)).length;
  need(exact(watch,['start','end','text_sha256','inspected_report_mentions','scope','signed_opposition_inferred'])&&
    watch.start===start&&watch.end===watchEnd&&watch.end-watch.start<=8192&&
    watch.text_sha256===await hash(chars.slice(watch.start,watch.end).join(''))&&
    watch.scope==='CURRENT_AND_IMMEDIATELY_FOLLOWING_PARAGRAPH'&&watch.signed_opposition_inferred===false&&
    Array.isArray(watch.inspected_report_mentions),'full current/following raw qualification watch binding required');
  const localToken=s=>map.get([s.start-l.quote_span.start,s.end-l.quote_span.start].join(':'));
  if(nominal){
    need(reading.outer_family==='nominal'&&reading.constructor_form==='nominal'&&reading.role==='actor_argument'&&
      same(a.source_np,l.phrase_span),'nominal route must keep the complete source NP');
    const partTokens=tokens.filter(t=>t.span[0]>=l.phrase_span.start-l.quote_span.start&&t.span[1]<=l.phrase_span.end-l.quote_span.start);
    const own=new Map(partTokens.map(t=>[t.span.join(':'),t])),roots=partTokens.filter(t=>!own.has(t.head_span.join(':'))||same(t.span,t.head_span));
    need(partTokens.length>0&&partTokens[0].span[0]+l.quote_span.start===l.phrase_span.start&&
      partTokens.at(-1).span[1]+l.quote_span.start===l.phrase_span.end&&
      partTokens.every(t=>!['VERB','AUX','PRON','CCONJ'].includes(t.pos)),'closed common-noun source NP');
    if(Object.hasOwn(a,'source_np_alternative_syntax')){
      await localNominalAlternative(a.source_np_alternative_syntax,l.quote_span,a.source_np,tokens,map);
      for(const anchor of a.source_actor_anchors)if(anchor.possessor_witness)need(
        a.source_np_alternative_syntax.original_ner.some(e=>same(anchor.source_entity,
          {...e,start:e.start+l.quote_span.start,end:e.end+l.quote_span.start})),
        'genitive enclosing entity must match the retained original source NER inventory');
    }
    else{
      need(roots.length===1&&roots[0].pos==='NOUN','closed common-noun source NP');
      for(const t of tokens){let cursor=t;const seen=new Set();while(!same(cursor,roots[0])&&cursor.dep!=='ROOT'){
        const key=cursor.span.join(':');need(!seen.has(key),'cyclic source NP');seen.add(key);cursor=map.get(cursor.head_span.join(':'));}
        if(same(cursor,roots[0]))need(own.has(t.span.join(':')),'source NP dropped a dependent or qualifier');}
    }
    const k=a.condition_kind;
    need(exact(k,['lemma','resource','senses'])&&typeof k.lemma==='string'&&k.lemma&&k.lemma===k.lemma.toLowerCase()&&
      same(k.resource,LOCAL_RESOURCE)&&Array.isArray(k.senses)&&k.senses.length>0&&k.senses.length<=128&&
      lexicalOrder(k.senses.map(s=>s.synset))&&new Set(k.senses.map(s=>s.synset)).size===k.senses.length,
      'pinned ordinary nominal state/process resource required');
    for(const sense of k.senses)need(exact(sense,['synset','paths'])&&/^[a-z0-9_'.-]+\.n\.\d{2}$/.test(sense.synset)&&
      Array.isArray(sense.paths)&&sense.paths.length>0&&lexicalOrder(sense.paths)&&sense.paths.every(p=>Array.isArray(p)&&p.length>0&&
        p.length<=64&&p[0]==='entity.n.01'&&p.at(-1)===sense.synset&&new Set(p).size===p.length&&
        p.every(n=>/^[a-z0-9_'.-]+\.n\.\d{2}$/.test(n))&&p.some(n=>['state.n.02','process.n.06'].includes(n))),
      'nominal context requires its own state/process ancestry, not person/name equivalence');
    const origin=value.origin,o=origin?.original_proposal,r=origin?.original_review,prefix=o?.fill?.match(/^(and[ \t]+)/i)?.[0];
    need(exact(origin,['original_proposal','original_review','original_proposal_sha256','old_judgment_unchanged'])&&
      origin.old_judgment_unchanged===true&&origin.original_proposal_sha256===await hash(o)&&prefix&&
      exact(o,['proposal_id','fill','page_id','quote','source_phrase','transformation'])&&
      o.quote===p.quote&&o.page_id===p.page_id&&p.fill===prefix+p.source_phrase&&
      (Object.hasOwn(a,'nominal_selection')||o.source_phrase===p.source_phrase&&p.fill!==o.fill)&&
      p.transformation.kind==='PARAPHRASE'&&r.proposal_id===o.proposal_id&&r.decision==='ACCEPT_CONTEXTUAL'&&
      r.source_fidelity==='FAITHFUL'&&r.grammar==='FITS'&&r.category==='FITS'&&r.context==='RELEVANT'&&
      r.unknown_mask_inferred===false&&r.qualifications_preserved===true&&
      a.syntactic_witness?.version==='source-coordinated-nominal-outer-head/4'&&
      a.syntactic_witness.sha256===await hash(withoutSeal(a.syntactic_witness))&&
      a.syntactic_witness.reading_sha256===value.reading_sha256&&a.syntactic_witness.completed_input_sha256===l.completed_input_sha256,
      'only the recorded AND plus its own exact source NP may be newly reviewed');
    if(Object.hasOwn(a,'nominal_selection'))await localNominalSelection(value,a.nominal_selection,page,l.quote_span,tokens,map);
  }else{
    const property=localToken(a.property_span),carrier=localToken(a.source_carrier),bridge=a.carrier_bridge;
    need(reading.outer_family==='adjectival'&&same(value.origin,{method:'EXACT_SOURCE_AMOD_WITH_LITERAL_ACTOR_AND_CARRIER_LINK'})&&
      same(a.property_span,l.phrase_span)&&span(page.text,a.source_carrier)&&property?.pos==='ADJ'&&property.dep==='amod'&&
      carrier?.pos==='NOUN'&&same(property.head_span,carrier.span)&&p.fill===p.source_phrase&&p.transformation.kind==='UNCHANGED'&&
      exact(a.public_carrier,['start','end','text'])&&span(caseInfo.query,a.public_carrier)&&!localOpaque(a.public_carrier.text)&&
      reading.attachment_spans.length===1&&same(reading.attachment_spans[0],a.public_carrier)&&
      exact(bridge,['resource','links'])&&same(bridge.resource,LOCAL_RESOURCE)&&Array.isArray(bridge.links)&&bridge.links.length>0&&
      bridge.links.length<=128&&lexicalOrder(bridge.links.map(l=>[l.query_synset,l.source_synset])),
      'qualified property retains a literal common-noun carrier and pinned lexical bridge');
    for(const link of bridge.links)need(exact(link,['query_synset','source_synset','relation'])&&
      ['query_synset','source_synset'].every(k=>/^[a-z0-9_'.-]+\.n\.\d{2}$/.test(link[k]))&&
      (link.relation==='SAME_COMMON_SENSE'?link.query_synset===link.source_synset:
        link.relation==='QUERY_CHILD_SOURCE_PARENT_1'&&link.query_synset!==link.source_synset),
      'only declared common-sense or one-parent lexical context links are allowed');
    need(a.purpose==='GIVEN_VISIBLE_INPUT_PLUS_ELIGIBLE_CORPUS_CONSTRAINT'&&a.same_owner_issue_REVIEW_REQUIRED===true&&
      a.source_conditions_not_established_as_fulfilled===true&&Array.isArray(a.input_premises)&&a.input_premises.length>0&&
      a.input_premises.length<=2&&a.input_premises.every(p=>exact(p,['span','authority'])&&span(caseInfo.query,p.span)&&
        !localOpaque(p.span.text)&&p.authority==='QUERY_ASSUMPTION_NOT_CORPUS_EVIDENCE'),
      'input premises are not independent corpus facts or fulfilled source conditions');
  }
  return true;
}

export async function verifyLocalSourceContext(row,caseInfo,page,parent,incomplete,sentences){
  const e=row.source_context_evidence,d=row.source_local_derivation,l=row.context_only_source_license;
  need(exact(e,['proposal','proof','review','derivation'])&&same(e.derivation,d),'local context retains its exact pending derivation');
  await verifySourceLocalDerivation(d,caseInfo,row.reading,page);
  const a=d.source_context_proof,nominal=a.family===LOCAL_FAMILIES[0];
  need(exact(l,['version','case_sha256','reading_sha256','proposal_sha256','proof_sha256','separate_review_sha256','derivation_sha256',
    'page_id','document_id','page_sha256','quote_span','phrase_span','qualification_paragraph','source_context_incomplete',
    'source_context_proof','maximum_evidence_class','authority','source_supported_fill_approved','source_ascription_authorized',
    'native_certificate','world_truth','inner_execution','event_join_authority','identity_authority','input_is_independent_corpus_evidence','sha256'])&&
    l.version===(nominal?'source-visible-nominal-condition/1':'source-visible-qualified-property/1')&&
    l.page_id===page.id&&l.document_id===page.document_id&&l.page_sha256===page.source_sha256&&same(l.source_context_proof,a)&&
    same(l.quote_span,row.source.quote)&&same(l.phrase_span,row.source.phrase)&&same(l.qualification_paragraph,parent)&&
    l.source_context_incomplete===incomplete&&row.source_context_incomplete===incomplete&&l.maximum_evidence_class===1&&
    l.authority==='CONDITIONAL_CONTEXT_OPTION_ONLY'&&[...localNoAuthority,'source_supported_fill_approved','native_certificate',
      'input_is_independent_corpus_evidence'].every(k=>l[k]===false)&&l.derivation_sha256===d.sha256&&
    l.sha256===await hash(withoutSeal(l)),'closed local context license, never world/native/identity support');
  need(same(e.proposal,d.proposal)&&same(e.proof,d.literal_proof)&&same(e.review,row.contextual_proposal_review)&&
    e.proposal.fill===row.fill&&same(e.proposal.transformation,row.transformation)&&e.proof.completed_input===row.completed_input&&
    d.new_candidate_id===row.id,'local license/proposal/review/candidate binding differs');
  for(const [key,value]of [['case_sha256',caseInfo],['reading_sha256',row.reading],['proposal_sha256',e.proposal],
    ['proof_sha256',e.proof],['separate_review_sha256',e.review]])need(l[key]===await hash(value),'local license dependency commitment changed');
  need(exact(e.review,['proposal_id',...REVIEW])&&e.review.proposal_id===e.proposal.proposal_id&&e.review.decision==='ACCEPT_CONTEXTUAL'&&
    e.review.source_fidelity==='FAITHFUL'&&e.review.category==='FITS'&&e.review.grammar==='FITS'&&e.review.context==='RELEVANT'&&
    e.review.unknown_mask_inferred===false&&e.review.qualifications_preserved===true,'fresh independent local proposal review required');
  const units=sentences(page.text).filter(u=>l.quote_span.start<=u.start&&u.start<l.quote_span.end);
  need(units.length===1&&same(units[0],l.quote_span),'one complete finite source sentence, not concatenated or cropped clauses');
  if(nominal){
    need(same(row.grammar?.coordinate_np_outer_head,a.syntactic_witness),'nominal context cannot borrow different insertion syntax');
    await verifyCoordinatedNominalGrammar(row,caseInfo,row.reading);
  }else{
    const marker=cp(caseInfo.query.slice(0,caseInfo.query.indexOf(caseInfo.focal_marker))).length;
    const sentence=sentences(caseInfo.query).find(s=>s.start<=marker&&marker<s.end);
    need(sentence,'focal input sentence required');
    const query=cp(caseInfo.query),expected=[[sentence.start,marker],[marker+cp(caseInfo.focal_marker).length,sentence.end]]
      .map(([start,end])=>({start,end,text:query.slice(start,end).join('')})).filter(s=>s.text.trim())
      .map(span=>({span,authority:'QUERY_ASSUMPTION_NOT_CORPUS_EVIDENCE'}));
    need(same(a.input_premises,expected),'conditional context cannot omit, expand or silently assert input premises');
  }
  const review=row.focal_semantic_review;
  need(row.evidence_class===1&&row.source_focal_class==='INFERENTIAL_CONTEXT'&&row.source_supported_fill_approved===false&&
    row.open_context_approved===false&&row.raw_focal_assessment?.assessment?.decision==='INFERENTIAL_CONTEXT'&&
    row.raw_focal_assessment.assessment.material_fill_constraints_complete===false&&review?.decision==='ACCEPT_CONTEXTUAL'&&
    review.same_owner_issue_bound===true&&review.correct_focal_scope===true&&review.complete_inserted_contribution===false,
    'new literal family requires separately reviewed C1 only, never old HOLD/C0/C2 relabelling');
  return l;
}

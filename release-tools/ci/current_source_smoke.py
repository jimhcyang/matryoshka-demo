"""Verify the current source-method DOM without weakening native replay checks."""
import re


LEGACY_VERIFY=r"""async ({row,config})=>{
 const check=(v,t)=>{if(!v)throw Error(t);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const m=await import('./local-decisions-v65.js'),ui=await import('./workbench-reviewed-source.js?v=20261201-closure1');
 const params={case_id:row.case.case_id,config,...Object.fromEntries(['resource_id','registry_sha256','index_sha256'].map(k=>[k,row.resource_binding[k]]))};
 const url='/api/current/condition-v6?'+new URLSearchParams(params);
 const raw=await PublicReplay.verified(url),condition=m.verifyCurrentResourceResponse(url,JSON.parse(new TextDecoder().decode(raw.decoded)));
 const record=condition.configurations[config];
 const handle=await ui.loadReviewedSourceMethod({row,record,config,resourceBinding:row.resource_binding,
   base:location.href,verified:url=>PublicReplay.verified(url)});
 check(handle,'Verified current source-method handle is required');
 const view=handle.view,summary=ui.reviewedSourceSummary(handle);
 let citations;
 if(view.method_id==='source_realized_redaction_v1'){
   const {citation}=await import('./r-contract.js');citations=[];
   for(const b of view.readings)for(const c of b.candidates)for(const v of c.variants){
     const s=v.source_reader,p=view.source_pages.find(p=>p.page_id===s.canonical_page_id);
     citations.push(citation(p,s.quote_span),citation(p,s.phrase_span),citation(p,s.qualification_span));
     for(const context of s.focal_source_contexts||[])citations.push(citation(p,{...context.anchor,text:context.anchor.quote}),citation(p,context.qualification_span));
   }
 }else citations=view.atoms.flatMap(a=>a.evidence.flatMap(e=>[e.citation,e.qualification_citation].filter(Boolean)));
 check(document.querySelector('[data-testid=compact-verdict]')?.dataset.methodId===view.method_id,'Wrong displayed method');
 check(document.querySelector('[data-testid=local-verdict-title]')?.textContent===summary.title,'Wrong source-method verdict');
 const quotes=[...document.querySelectorAll('[data-testid=reviewed-source-quote]')];
 let chosen,control,facts,usedQuotes;
 if(view.method_id==='source_realized_redaction_v1'){
   const selected=document.querySelector('[data-testid=r-reading-select]');
   const branch=view.readings.find(b=>b.reading.id===selected?.value);check(branch,'Displayed reading is not recorded');
   const cards=[...document.querySelectorAll('#stage-05 [data-testid=r-candidate]')].filter(c=>!c.closest('[data-testid=r-reserves]'));
   const expected=branch.candidates.slice(0,5);check(cards.length===expected.length,'Wrong source-realized candidate count');
   cards.forEach((card,i)=>{const c=expected[i];check(card.dataset.candidateId===c.id&&Number(card.dataset.rank)===c.rank,'Wrong candidate or order');
     check(card.querySelector('[data-testid=r-priority-index]')?.textContent===c.priority.value.toFixed(4),'Wrong candidate score');});
   const expectedQuotes=new Map(),key=p=>JSON.stringify([p.canonical_page_id,p.page_sha256,p.start,p.end,p.text]);
   const {citation}=await import('./r-contract.js');
   for(const c of branch.candidates)for(const v of c.variants){
     const s=v.source_reader,p=view.source_pages.find(p=>p.page_id===s.canonical_page_id);
     const proofs=[citation(p,s.quote_span),...(s.focal_source_contexts||[]).map(context=>citation(p,{...context.anchor,text:context.anchor.quote}))];
     proofs.forEach(p=>expectedQuotes.set(key(p),p));
   }
   const shown=[...document.querySelectorAll('[data-testid=r-source-quote]')];
   usedQuotes=shown.length;
   check(same(shown.map(q=>q.dataset.sourceKey),[...expectedQuotes.keys()]),'Wrong full R quotation inventory');
   shown.forEach(q=>check(q.querySelector('blockquote')?.textContent===expectedQuotes.get(q.dataset.sourceKey)?.text&&q.querySelector('blockquote')?.dataset.originalText===expectedQuotes.get(q.dataset.sourceKey)?.text,'Unbound R quotation'));
   chosen=expectedQuotes.get(shown[0]?.dataset.sourceKey);control='[data-testid=r-source-quote] button';
   const factCards=[...document.querySelectorAll('[data-testid=r-public-fact]')];facts=factCards.length;
   check(facts===record.plan.atoms.length,'Changed native fact inventory');
   factCards.forEach((f,i)=>check(f.dataset.factId===record.plan.atoms[i].id&&f.querySelector('p')?.dataset.originalText===record.plan.atoms[i].text,'Changed native fact identity/text'));
 }else{
   usedQuotes=quotes.length;
   const cards=[...document.querySelectorAll('[data-testid=reviewed-source-atom]')];
   check(cards.length===view.atoms.length,'Wrong source-model fact count');
   cards.forEach((card,i)=>check(card.dataset.atomId===view.atoms[i].id&&card.dataset.sourceStatus===view.atoms[i].status,'Wrong fact verdict'));
   const entries=view.atoms.flatMap(a=>a.evidence);check(quotes.length===entries.length,'Wrong quotation count');
   quotes.forEach(q=>{const e=entries.find(e=>(e.appraisal_id??e.judgment_id)===q.dataset.judgmentId);
     check(e&&e.direction===q.dataset.direction&&q.querySelector('blockquote')?.textContent===e.citation.text,'Changed source quotation/direction');
     check(q.querySelector('[data-testid=reviewed-source-index]')?.textContent===e.context_priority_index.toFixed(4),'Wrong source score');});
   chosen=entries.find(e=>(e.appraisal_id??e.judgment_id)===quotes[0]?.dataset.judgmentId)?.citation;control='[data-testid=reviewed-source-inspect]';facts=cards.length;
 }
 check(chosen,'No independently bound source quotation available');
 return {method_id:view.method_id,proof:chosen,control,facts,used_quotes:usedQuotes,source_count:citations.length};
}"""


PRESENTATION_FORMATTER=r"""async ({caseInfo,formatFacts,formatSourceTexts=[],formatTracePaths=[]})=>{
 const {presentationText,presentationNames}=await import('./workbench-text.js');
 const {readerText}=await import('./reader-casing.js');
 if(!Array.isArray(formatSourceTexts)||formatSourceTexts.some(text=>typeof text!=='string')||!Array.isArray(formatTracePaths))
   throw Error('Current standard DOM: invalid bound formatter context');
 const sourceTexts=formatSourceTexts.map(text=>readerText(text,caseInfo.corpus));
 const quotes=formatTracePaths.flatMap(path=>path.decision_source_refs?.length?path.decision_source_refs:path.source_refs||[])
   .filter(ref=>ref&&typeof ref==='object').map(ref=>readerText(ref.text,caseInfo.corpus));
 const options={corpus:caseInfo.corpus,focalMarker:caseInfo.focal_marker||'',
   names:presentationNames([caseInfo.query,...formatFacts.map(f=>f.text),...sourceTexts,...quotes])};
 return text=>presentationText(text,options);
}"""


STANDARD_VERIFY=r"""async ({data,branch,sourcePages,formatFacts=data.facts,originalCandidates=null,allowEmpty=false,formatSourceTexts=[],formatTracePaths=[]})=>{
 const check=(v,t)=>{if(!v)throw Error('Current standard DOM: '+t);};
 const {exactExcerpt,renderExactQuotation}=await import('./workbench-evidence-details.js?v=20261201-closure1');
 const {compactSourceGroups}=await import('./workbench-evidence-layout.js');
 const {hash,ascii}=await import('./r-contract.js');
 const key=p=>JSON.stringify([p.corpus,p.canonical_page_id,p.document_id,p.date,p.page_sha256,p.start,p.end,p.text]);
 const cp=text=>Array.from(text),cut=(text,a,b)=>cp(text).slice(a,b).join('');
 const format=await (__PRESENTATION_FORMATTER__)({caseInfo:data.caseInfo,formatFacts,formatSourceTexts,formatTracePaths});
 const facts=[...document.querySelectorAll('#stage-02 [data-testid=plan-atom]')];
 check(facts.length===data.facts.length,'fact inventory');
 facts.forEach((node,i)=>check(node.dataset.atomId===data.facts[i].id&&
   node.querySelector('p')?.textContent===format(data.facts[i].text),'fact identity/formatted text'));
 if(originalCandidates!==null){
   const cards=[...document.querySelectorAll('#stage-05 [data-testid=standard-candidate]')].filter(c=>!c.closest('.sw-reserves'));
   const expected=branch.candidates.slice(0,5);check(cards.length===expected.length,'candidate count');
   cards.forEach((card,i)=>{const c=expected[i],raw=originalCandidates[i];
     check(raw&&c.id===raw.id&&c.rank===raw.rank&&c.fill===raw.fill&&c.priority===raw.priority.value,'original candidate binding');
     check(card.dataset.candidateId===c.id&&card.querySelector('h3')?.textContent===format(raw.fill),'candidate identity/formatted fill');
     check(card.querySelector('header .sw-fact-label')?.textContent==='#'+raw.rank,'candidate rank');
     check(card.querySelector('.sw-score-value')?.textContent===raw.priority.value.toFixed(4),'candidate score');
     check(card.querySelector('.sw-result-label')?.textContent===c.label,'candidate evidence label');});
 }
 const pages=new Map();
 for(const page of sourcePages){
   const id=page.page_id??page.canonical_page_id;
   const raw=typeof page.raw_text==='string'?page.raw_text:page.windows?.[0]?.text;
   check(typeof id==='string'&&typeof raw==='string'&&/^[a-f0-9]{64}$/.test(page.page_sha256||''),'bound raw page required');
   check(await hash(ascii(raw))===page.page_sha256,'raw page hash');
   if(pages.has(id)){const old=pages.get(id);check(old.raw===raw&&old.page.document_id===page.document_id&&
     old.page.date===page.date&&old.page.page_sha256===page.page_sha256,'conflicting source page identity');}
   pages.set(id,{page,raw});
 }
 const expected=new Map();
 for(const p of branch.proofs){
   const owned=pages.get(p.canonical_page_id);
   check(owned&&p.corpus===data.caseInfo.corpus&&p.document_id===owned.page.document_id&&p.date===owned.page.date&&
     p.page_sha256===owned.page.page_sha256&&Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.end)&&
     p.start>=0&&p.end>p.start&&p.end<=cp(owned.raw).length&&cut(owned.raw,p.start,p.end)===p.text,'exact own source identity/span');
   expected.set(key(p),p);
 }
 const groups=compactSourceGroups([...expected.values()].map(proof=>({proof})));
 const cards=[...document.querySelectorAll('#stage-04 [data-testid=standard-source-card]')].filter(n=>!n.closest('.sw-related-context'));
 const shown=[...document.querySelectorAll('#stage-04 [data-testid=used-source-quote]')].filter(n=>!n.closest('.sw-related-context'));
 check(cards.length===groups.length,'compacted primary-card inventory');
 check(shown.length===expected.size,'complete raw quotation inventory');
 const matched=new Set(),displayedProofs=[];let chosen;
 const verifyQuote=(node,p)=>{
   const exact=node.querySelector('.exact-quotation'),preview=node.querySelector('[data-testid=quotation-preview]');
   const bounded=exactExcerpt(p.text),rendered=renderExactQuotation(p.text,{formatText:format});
   check(node.querySelectorAll('.exact-quotation').length===1&&node.querySelectorAll('[data-testid=quotation-preview]').length===1&&
     node.querySelectorAll('blockquote').length===(bounded.truncated?2:1),'quotation structure');
   check(node.dataset.sourceId===p.canonical_page_id&&node.dataset.documentId===p.document_id&&
     exact?.dataset.originalText===p.text,'raw source quotation identity');
   check(preview?.getAttribute('role')==='button'&&preview.tabIndex===0,'source quotation click/keyboard control missing');
   check(preview?.dataset.originalText===bounded.text&&cp(bounded.text).length<=400&&
     (bounded.text.match(/\S+/gu)||[]).length<=60&&preview.textContent===rendered.querySelector('[data-testid=quotation-preview]').textContent,
     'exact formatted bounded quotation');
   const full=node.querySelector('.full-quotation blockquote');
   check(bounded.truncated?full?.dataset.originalText===p.text&&full.textContent===rendered.querySelector('.full-quotation blockquote').textContent:
     full===null,'full raw quotation/formatter');
   const identity=key(p);check(expected.has(identity)&&!matched.has(identity),'duplicate or foreign raw proof');
   matched.add(identity);displayedProofs.push(p);chosen??=p;
 };
 cards.forEach((card,i)=>{
   const group=groups[i],quotes=[...card.querySelectorAll('[data-testid=used-source-quote]')];
   const primary=quotes.filter(n=>!n.closest('.sw-contained-spans'));
   const contained=quotes.filter(n=>n.closest('.sw-contained-spans'));
   check(primary.length===1&&contained.length===group.contained.length,'primary/contained quote inventory');
   verifyQuote(primary[0],group.proof);
   if(group.contained.length)check(card.querySelector('.sw-contained-spans')?.tagName==='DETAILS','contained selected spans must remain inspectable');
   for(const [at,p]of group.contained.entries()){
     const outer=group.proof;
     check(p.corpus===outer.corpus&&p.document_id===outer.document_id&&p.canonical_page_id===outer.canonical_page_id&&
       p.date===outer.date&&p.page_sha256===outer.page_sha256&&outer.start<=p.start&&p.end<=outer.end&&
       cut(outer.text,p.start-outer.start,p.end-outer.start)===p.text,'contained proof is not exact same-source containment');
     verifyQuote(contained[at],p);
   }
 });
 check(matched.size===expected.size&&(chosen||allowEmpty&&expected.size===0),'missing original selected quotation');
 return {proof:chosen??null,proofs:[...expected.values()],displayed_proofs:displayedProofs,used_quotes:shown.length,primary_source_cards:cards.length,
   contained_source_quotes:shown.length-cards.length,source_count:expected.size};
}"""
STANDARD_VERIFY=STANDARD_VERIFY.replace('__PRESENTATION_FORMATTER__',PRESENTATION_FORMATTER)


VERIFY=r"""async ({row,config})=>{
 const check=(v,t)=>{if(!v)throw Error(t);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const m=await import('./local-decisions-v65.js'),ui=await import('./workbench-reviewed-source.js?v=20261201-closure1');
 const {normalizeSourcePresentation,sourceProofKey}=await import('./workbench-source-presentation.js?v=20261201-closure1');
 const params={case_id:row.case.case_id,config,...Object.fromEntries(['resource_id','registry_sha256','index_sha256'].map(k=>[k,row.resource_binding[k]]))};
 const url='/api/current/condition-v6?'+new URLSearchParams(params);
 const raw=await PublicReplay.verified(url),condition=m.verifyCurrentResourceResponse(url,JSON.parse(new TextDecoder().decode(raw.decoded)));
 const record=condition.configurations[config];
 const handle=await ui.loadReviewedSourceMethod({row,record,config,resourceBinding:row.resource_binding,
   base:location.href,verified:url=>PublicReplay.verified(url)});
 check(handle,'Verified current source-method handle is required');
 const view=handle.view,summary=ui.reviewedSourceSummary(handle),data=normalizeSourcePresentation(view,record,summary);
 check(document.querySelector('[data-testid=standard-summary]'),'Common saved-case presentation missing');
 const complete=data.units.filter(u=>u.complete===true).length;
 const selectedId=document.querySelector('[data-testid=plan-reading-select]')?.value;
 const selectedCandidates=data.readings.find(b=>b.id===selectedId)?.candidates??data.candidates;
 const top=selectedCandidates[0],sourceBacked=top?.evidenceState==='DIRECT_TARGET_SOURCE'&&top.label==='Evidence-backed source suggestion'||
   top?.evidenceState==='DIRECT_SOURCE_APPROVED'&&top.label==='Evidence-backed suggestion';
 const contextual=['INFERENTIAL_CONTEXT','CONTEXT_ONLY'].includes(top?.evidenceState)||/context/i.test(top?.label||'');
 const conclusion=summary.analysis_incomplete===true?'Analysis incomplete':data.task==='redaction'?summary.recommendation?.text?'Recommend: '+summary.recommendation.text:
   top?(sourceBacked?'Evidence-backed leading suggestion':contextual?'Contextual lead; no evidence-backed answer':'Leading suggestion'):'Abstain':
   data.task==='hypothesis'?({mixed:'Mixed evidence',supported:'Supported',opposed:'Opposed'})[summary.tone]||'Insufficient evidence':
   data.units.length&&complete===data.units.length&&summary.tone==='supported'?'Reconstructible':complete>0?'Partially reconstructible':'Insufficient evidence';
 check(document.querySelector('[data-testid=local-verdict-title]')?.textContent===conclusion,'Wrong source-method verdict');
 const verdict=document.querySelector('.sw-local-verdict');
 check(verdict?.previousElementSibling?.id==='stage-05'&&verdict?.nextElementSibling?.id==='stage-06','Wrong local verdict placement');
 const facts=[...document.querySelectorAll('#stage-02 [data-testid=plan-atom]')];
 check(facts.length===data.facts.length,'Changed fact inventory');
 facts.forEach((f,i)=>check(f.dataset.atomId===data.facts[i].id,'Changed fact identity'));
 let branch=data,expected;
 if(view.method_id==='source_realized_redaction_v1'){
   const selected=document.querySelector('[data-testid=plan-reading-select]');
   branch=data.readings.find(b=>b.id===selected?.value);check(branch,'Displayed reading is not recorded');
   const cards=[...document.querySelectorAll('#stage-05 [data-testid=standard-candidate]')].filter(c=>!c.closest('.sw-reserves'));
   expected=branch.candidates.slice(0,5);check(cards.length===expected.length,'Wrong candidate count');
   cards.forEach((card,i)=>{const c=expected[i],original=view.readings.find(b=>b.reading.id===branch.id).candidates[i];
     check(c.id===original.id&&c.rank===original.rank&&c.fill===original.fill&&c.priority===original.priority.value,'Normalizer changed original candidate');
     check(card.dataset.candidateId===c.id,'Wrong candidate order');
     check(card.querySelector('.sw-score-value')?.textContent===original.priority.value.toFixed(4),'Wrong candidate score');
     check(card.querySelector('.sw-result-label')?.textContent===c.label,'Wrong evidence label');});
 }else{
   const cards=[...document.querySelectorAll('#stage-05 [data-testid=result-atom]')];
   check(cards.length===view.atoms.length,'Wrong fact verdict count');
   cards.forEach((card,i)=>{const atom=view.atoms[i],unit=data.units[i];
     check(card.dataset.atomId===atom.id&&unit.status===atom.status,'Changed source verdict');
     check(card.querySelector('.sw-result-label')?.textContent===unit.label,'Wrong fact label');
     if(view.case.task==='hypothesis')for(const direction of ['SUPPORT','OPPOSE']){
       const docs=new Map();for(const e of unit.evidence.filter(e=>e.direction===direction))docs.set(e.proof.document_id,Math.max(docs.get(e.proof.document_id)||0,e.score));
       const total=[...docs.values()].reduce((a,b)=>a+b,0),bar=card.querySelector('[data-direction='+direction+']');
       check(bar?.querySelector('.sw-score-value')?.textContent===total.toFixed(4),'Wrong independently recomputed directional total');
     }
   });
 }
 const sourcePages=view.method_id==='source_realized_redaction_v1'?view.source_pages:
   view.trace.nodes.filter(n=>n.kind==='SOURCE_PAGE');
 const rawCandidates=view.method_id==='source_realized_redaction_v1'?view.readings.find(b=>b.reading.id===branch.id).candidates:null;
 const checkedDOM=await (__STANDARD_VERIFY__)({data,branch,sourcePages,formatFacts:record.plan.atoms,originalCandidates:rawCandidates});
 check(document.querySelector('#stage-03 svg'),'Facts-to-evidence map missing');
 return {method_id:view.method_id,...checkedDOM,control:'#stage-04 [data-testid=used-source-quote] [data-testid=quotation-preview]',facts:facts.length};
}"""
VERIFY=VERIFY.replace('__STANDARD_VERIFY__',STANDARD_VERIFY)


def check(page,row,saved,display,params,packet,assert_source,digest,checksums):
    page.locator('[data-testid=standard-summary]').wait_for(state='visible',timeout=90000)
    assert not page.locator('#page-error').inner_text().strip()
    page.wait_for_function("()=>document.querySelector('#case-view')?.getAttribute('aria-busy')==='false'",timeout=90000)
    assert re.match(r'01\s+Input\s+02\s+Facts',page.locator('.workflow-nav').inner_text())
    result=page.evaluate(VERIFY,dict(row=saved,config=params['config']))
    proof=result['proof']
    pages={}
    for own in result['proofs']:
        page_id=own['canonical_page_id']
        if page_id not in pages:
            source=packet('/api/current/source-v6',dict(params,source_id=page_id))
            own_page=source.get('page',source)
            assert_source(saved,params['config'],own_page,full_page=True,execution=display,envelope=source)
            pages[page_id]=own_page
        own_page=pages[page_id]
        assert own_page['document_id']==own['document_id'] and own_page['date']==own['date']
        assert digest(own_page['text'])==own['page_sha256']
        assert own_page['text'][own['start']:own['end']]==own['text']
    source_page=pages[proof['canonical_page_id']]
    control=page.locator(result['control']).first
    # Context accounts may be folded; open their actual ancestor before clicking.
    control.evaluate("n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;}")
    control.click()
    page.locator('#detail-drawer[open] [data-testid=source-document]').wait_for(state='visible',timeout=60000)
    for button in page.get_by_role('button',name='Show full highlight',exact=True).all():
        button.click()
    assert page.get_by_test_id('source-document').get_attribute('data-original-text')==source_page['text']
    marks=page.locator('#detail-drawer .source-document mark')
    assert proof['text'] in ''.join(marks.get_attribute('data-original-text') or marks.text_content() for marks in marks.all())
    pdf_canvases=0
    if saved['case']['corpus']=='cib':
        canvases=page.locator('#detail-drawer canvas[data-render-state=verified]')
        canvases.nth(1).wait_for(state='visible',timeout=60000)
        assert canvases.count()==2, 'Both original release PDFs must render'
        for canvas in canvases.all():
            assert canvas.evaluate('''node=>{
              if(node.width<10||node.height<10)return false;
              const rgba=node.getContext('2d').getImageData(0,0,node.width,node.height).data;
              for(let i=0;i<rgba.length;i+=64)if(rgba[i+3]&&Math.min(rgba[i],rgba[i+1],rgba[i+2])<230)return true;
              return false;
            }'''), 'Original PDF canvas is blank'
        pdf_canvases=2
    page.locator('#detail-close').click()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    row.update(case_id=saved['case']['case_id'],native_checksums=checksums,facts=result['facts'],
        used_quotes=result['used_quotes'],source_binding_proofs=result['source_count'],exact_source_inspected=True,
        primary_source_cards=result['primary_source_cards'],contained_source_quotes=result['contained_source_quotes'],
        original_pdf_canvases=pdf_canvases,method_id=result['method_id'],no_result_gates=True)

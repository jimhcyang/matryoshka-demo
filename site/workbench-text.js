// Display only. All coordinates refer to the untouched raw Unicode code points.
import {readerText} from './reader-casing.js?v=20261201-closure1';

export const PRESENTATION_TEXT_VERSION = 'raw-span-presentation/3';
const MASK = /\[\[REDACTION_SLOT:[^\]]+\]\]|\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]/gi;
// Corpus-independent, conventional abbreviations, never reference answers.
const ACRONYMS = new Set(('US USA USSR UK UN NATO SEATO PRC GVN NVA ARVN CIA CIB ICJ UPI AP AFP VOA ' +
  'USAF USN USMC DOD MOD MFA FRG GDR ROK DPRK UAR MR DMZ POW PAVN VC SVN DRV RVN U.S U.N ' +
  'ROC RVNAF VNAF JGS PACM NIOC OSCO LMI GOI POL').split(' '));
const ABBREVIATIONS = new Set(['mr','mrs','ms','dr','gen','brig','col','lt','capt','sen','rep','st','no','vs']);
const cp = value => Array.from(value);
const words = value => String(value).match(/[\p{L}][\p{L}\p{M}\p{N}'’.-]*/gu) || [];
const FUNCTION_WORDS = new Set('a an the this that these those some any each every all both other another his her its their our my your whose which who what when where how why and or but of in on at to for from by with without under over after before'.split(' '));
const COUNTRY_HEADERS = new Set(['Burma','Soviet Union','United Arab Republic','North Vietnam','South Vietnam','East Germany','West Germany']);
if (typeof Intl.DisplayNames === 'function') {
  const regions = new Intl.DisplayNames(['en'], {type:'region'});
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const code=a+b,name=regions.of(code);if(name&&name!==code)COUNTRY_HEADERS.add(name);
  }
}

export function inputPresentationRange(value, {focalMarker = ''} = {}) {
  const raw=String(value??'');let start=0,end=raw.length;
  for(let n=0;n<6;n++){
    const rest=raw.slice(start,end);
    let prefix=rest.match(/^\s*(?:Comment\s*:\s*|LATE ITEM\s*\r?\n\s*)/i)?.[0];
    if(!prefix){
      const label=rest.match(/^\s*\*?([\p{L}][\p{L} .'-]{0,55})\s*:\s*/u);
      if(label&&[...COUNTRY_HEADERS].some(name=>name.toLowerCase()===label[1].trim().toLowerCase()))prefix=label[0];
    }
    if(!prefix){
      const title=rest.match(/^\s*(?:\d{1,3}[.)]\s+)?([^\r\n.!?:]{3,90})\r?\n[\t \r]*\n/u);
      if(title&&!title[1].match(MASK)&&(!focalMarker||!title[0].includes(focalMarker))){
        const terms=title[1].trim().split(/\s+/),letters=title[1].replace(/[^A-Za-z]/g,'');
        const heading=letters&&terms.length<=10&&(letters===letters.toUpperCase()||terms.every(word=>/^[A-Z]|^(?:of|the|and|in|to)$/.test(word)));
        const finite=/\b(?:is|are|was|were|has|have|had|will|would|could|should|must|may|might|did|does)\b/i.test(title[1]);
        if(heading&&!finite)prefix=title[0];
      }
    }
    if(!prefix||focalMarker&&prefix.includes(focalMarker))break;
    start+=prefix.length;
  }
  const tail=raw.slice(start,end).match(/(?:\s*(?:\[\[REDACTION_SLOT:[^\]]+\]\]|\[(?:REDACTION(?:[ _]\d+)?|REDACTED|STILL REDACTED|MASKED|MASK)\]))+\s*$/i);
  if(tail&&(!focalMarker||!tail[0].includes(focalMarker))){
    const before=raw.slice(start,end-tail[0].length);
    if(/[.!?]\s*$/.test(before))end-=tail[0].length;
  }
  return {start:cp(raw.slice(0,start)).length,end:cp(raw.slice(0,end)).length,rawUnchanged:true};
}

export function referencePresentationText(value, {query='', focalMarker='', ...options} = {}) {
  const raw=String(value??''),at=focalMarker?query.indexOf(focalMarker):-1;
  const range=inputPresentationRange(query,{focalMarker});
  const prefix=at<0?'':cp(query).slice(range.start,cp(query.slice(0,at)).length).join('');
  const previous=prefix.trimEnd(),lastWord=previous.match(/([\p{L}.]+)["'”’)]*$/u)?.[1]||'';
  const sentenceStart=!previous||/\n[\t \r]*\n\s*$/.test(prefix)||
    /[.!?]["'”’)]*$/.test(previous)&&!ABBREVIATIONS.has(lastWord.replace(/\.$/,'').toLowerCase())&&!/^(?:[A-Za-z]\.)+$/.test(lastWord);
  let text=presentationText(raw,{...options,initialSentence:sentenceStart});
  if(!sentenceStart){
    const first=text.match(/\p{L}[\p{L}\p{M}\p{N}'’.-]*/u);
    if(first){
      const hints=options.names instanceof Map?options.names:presentationNames(options.names||[]);
      const key=first[0].replace(/\.$/,'').toLowerCase();
      const acronym=ACRONYMS.has(first[0])||ACRONYMS.has(first[0].replace(/\.$/,''))||/^(?:[A-Z]\.)+$/.test(first[0]);
      if(!acronym&&(FUNCTION_WORDS.has(key)||!hints.has(key)))
        text=text.slice(0,first.index)+first[0].replace(/^\p{L}/u,c=>c.toLocaleLowerCase('en'))+text.slice(first.index+first[0].length);
    }
  }
  return text;
}

export function presentationNames(values = []) {
  const names = new Map();
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const letters=value.replace(/[^A-Za-z]/g,''),normalCase=letters.length>0&&letters.replace(/[^a-z]/g,'').length/letters.length>.28;
    for (const word of words(value)) {
      if (/[a-z]/.test(word) && /[A-Z]/.test(word) || /^[A-Z]\.$/.test(word) || normalCase&&/^[A-Z]{2,}\d{0,4}(?:\.)?$/.test(word))
        names.set(word.replace(/\.$/,'').toLocaleLowerCase('en'), word.replace(/\.$/,''));
    }
  }
  return names;
}

export function presentationTokens(value, {corpus, names = [], focalMarker = '', paragraphs = true, boundaries = [], input = false, initialSentence = true} = {}) {
  const raw = String(value ?? ''), chars = cp(raw), cased = readerText(raw, corpus);
  const hints = names instanceof Map ? new Map(names) : presentationNames(names);
  // The installed source-letter-case registry is source-hash checked, not QA.
  if (cased !== raw) for (const [key, word] of presentationNames([cased])) hints.set(key, word);
  const letters = raw.replace(/[^A-Za-z]/g, ''), allCaps = letters.length > 3 &&
    letters.replace(/[^A-Z]/g, '').length / letters.length > .72;
  const exactFocal = focalMarker && raw.indexOf(focalMarker) >= 0 && raw.indexOf(focalMarker) === raw.lastIndexOf(focalMarker);
  const masks = [...raw.matchAll(MASK)].map(match => ({start:cp(raw.slice(0, match.index)).length,
    end:cp(raw.slice(0, match.index + match[0].length)).length, raw:match[0],
    kind:exactFocal && match[0] === focalMarker ? 'focal' : 'masked'}));
  const visible=input?inputPresentationRange(raw,{focalMarker}):{start:0,end:chars.length};
  const cuts = new Set([0, chars.length, visible.start, visible.end, ...boundaries.filter(n=>!masks.some(mask=>mask.start<n&&n<mask.end))]);
  for (const mask of masks) { cuts.add(mask.start); cuts.add(mask.end); }
  const pieces = [], sorted = [...cuts].filter(n => Number.isSafeInteger(n) && n >= 0 && n <= chars.length).sort((a,b)=>a-b);
  for (let i=0;i<sorted.length-1;i++) {
    const start=sorted[i],end=sorted[i+1],mask=masks.find(m=>m.start===start&&m.end===end);
    if (mask) { pieces.push({...mask}); continue; }
    const slice=chars.slice(start,end).join('');
    let at=start;
    for (const match of slice.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’.-]*|\s+|[^\p{L}\p{N}\s]/gu)) {
      const end=at+cp(match[0]).length;
      pieces.push({start:at,end,raw:match[0],kind:'text'});at=end;
    }
  }
  let sentenceStart=initialSentence, previous='';
  return pieces.map((token,index) => {
    let display=token.raw;
    if(token.end<=visible.start||token.start>=visible.end)return {...token,display:'',inputOmitted:true};
    if (token.kind !== 'text') {
      display=token.kind==='focal'?'[REDACTION]':'[MASKED]';
      sentenceStart=false;
      previous=token.raw;
    }
    else if (/^\s+$/u.test(display)) {
      if (paragraphs && /\n|\r/.test(display)) {
        const next=pieces[index+1]?.raw || '';
        display=/\n[\t \r]*\n/.test(display)?'\n\n':/^\d+[.)]$/.test(next)?'\n':' ';
      }
    } else if (/\p{L}/u.test(display)) {
      const lookup=display.replace(/\.$/,'').toLowerCase(), suffix=display.endsWith('.')?'.':'';
      const fixed=hints.get(lookup);
      if (allCaps && display === display.toUpperCase()) {
        const stem=display.slice(0,suffix?-1:undefined);
        display=fixed?fixed+suffix:ACRONYMS.has(stem)||/^[A-Z]\.$/.test(display)?display:display.toLowerCase();
      }
      if (display==='i') display='I';
      if (sentenceStart && /\p{L}/u.test(display)) display=display.replace(/\p{L}/u,c=>c.toLocaleUpperCase('en'));
      sentenceStart=false;
      if (display.endsWith('.') && !ABBREVIATIONS.has(lookup) && !/^(?:[A-Za-z]\.)+$/.test(token.raw) && !/^\p{Lu}\.$/u.test(token.raw)) sentenceStart=true;
      previous=token.raw;
    } else if (/[!?]/.test(display) || display==='.' && !ABBREVIATIONS.has(previous.toLowerCase())) sentenceStart=true;
    return {...token,display};
  });
}

export function presentationText(raw, options = {}) {
  return presentationTokens(raw, options).map(token=>token.display).join('');
}

export function renderPresentationText(value, {anchors = [], renderFocal, ...options} = {}) {
  const raw=String(value ?? ''), chars=cp(raw), host=document.createElement('span');
  host.className='presentation-text';host.dataset.originalText=raw;
  const sorted=[...anchors].sort((a,b)=>a.start-b.start||a.end-b.end);
  let end=0;
  for(const span of sorted){
    if(!Number.isSafeInteger(span.start)||!Number.isSafeInteger(span.end)||span.start<end||span.end<=span.start||
      span.end>chars.length||chars.slice(span.start,span.end).join('')!==span.text)throw Error('Presentation source span does not replay.');
    end=span.end;
  }
  const tokens=presentationTokens(raw,{...options,boundaries:sorted.flatMap(span=>[span.start,span.end])});
  let active=null,target=host;
  for(const token of tokens){
    if(token.inputOmitted)continue;
    const span=sorted.find(span=>span.start<=token.start&&span.end>=token.end);
    if(span!==active){
      active=span;target=host;
      if(span){target=document.createElement('mark');target.dataset.originalText=span.text;
        target.dataset.rawStart=String(span.start);target.dataset.rawEnd=String(span.end);host.append(target);}
    }
    if(token.kind==='text') target.append(document.createTextNode(token.display));
    else {
      const mask=token.kind==='focal'&&renderFocal?renderFocal(token):document.createElement('span');
      if(!mask.textContent)mask.textContent=token.display;
      mask.dataset.nativeMarker=token.raw;mask.dataset.nativeStart=String(token.start);mask.dataset.nativeEnd=String(token.end);
      mask.dataset.markerView=token.kind;target.append(mask);
    }
  }
  return host;
}

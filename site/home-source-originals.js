// Episode navigation metadata only; the canonical loader owns result authority.
import {freshPublicationOriginals} from './workbench-fresh-saved.js?v=20261201-final1';
import {SOURCE_CURATED_HOME_METADATA} from './home-source-curated-metadata.js?v=20261201-final1';

export const SOURCE_CURATED_HOME_KIND='SOURCE_CURATED_ORIGINALS';
const SHA=/^[a-f0-9]{64}$/;
const FIELDS=['kind','case_id','corpus','task','document_id','date','title','same_episode_group',
  'public_case_sha256','query_sha256','source_catalog_sha256','origin_sha256'];
const CASE_FIELDS=['case_id','corpus','task','query','date','document_id','focal_marker'];
const check=(ok,message)=>{if(!ok)throw Error('Home source originals: '+message);};
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const sameCase=(a,b)=>a&&b&&CASE_FIELDS.every(k=>a[k]===b[k]);

// Pure join for metadata tests. It neither verifies raw results nor admits a case.
export function bindSourceCuratedHomeMetadata(originals,entries,metadata){
  check(Array.isArray(originals)&&Array.isArray(entries)&&Array.isArray(metadata),'explicit metadata arrays required');
  const presentations=new Map();
  for(const row of metadata){
    check(row&&Object.keys(row).length===FIELDS.length&&FIELDS.every(k=>Object.hasOwn(row,k))&&
      row.kind===SOURCE_CURATED_HOME_KIND&&row.corpus==='cib'&&row.task==='redaction'&&
      typeof row.case_id==='string'&&/^[A-Za-z0-9_-]+$/.test(row.case_id)&&
      typeof row.document_id==='string'&&row.document_id&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&
      ['public_case_sha256','query_sha256','source_catalog_sha256','origin_sha256'].every(k=>SHA.test(row[k])),
      'closed source-bound presentation row required');
    check(typeof row.title==='string'&&row.title===row.title.trim()&&row.title.length>=5&&row.title.length<=100&&
      !/[<>\x00-\x1f]/.test(row.title)&&!row.title.includes(row.case_id),'plain episode title required');
    check(typeof row.same_episode_group==='string'&&row.same_episode_group.startsWith('cib:'+row.document_id+':')&&
      row.same_episode_group.length<=200,'source-bound episode key required');
    check(!presentations.has(row.case_id),'duplicate presentation case');presentations.set(row.case_id,row);
  }
  const known=new Map();
  for(const original of originals){
    check(original?.case?.case_id&&!known.has(original.case.case_id),'distinct qualified originals required');
    known.set(original.case.case_id,original);
  }
  const used=new Set(),result=[];
  for(const entry of entries){
    if(entry.original_catalog_kind!==SOURCE_CURATED_HOME_KIND)continue;
    const original=known.get(entry.original_case_id),row=presentations.get(entry.original_case_id);
    check(original?.kind===SOURCE_CURATED_HOME_KIND&&row,'published original needs explicit episode metadata');
    check(entry.replacement===false&&entry.case?.case_id===entry.original_case_id&&sameCase(entry.case,original.case)&&
      row.case_id===original.case.case_id&&['corpus','task','date','document_id'].every(k=>row[k]===original.case[k]),
      'exact unchanged source-original identity required');
    check(entry.case_sha256===row.public_case_sha256&&entry.query_sha256===row.query_sha256&&
      original.source_catalog_sha256===row.source_catalog_sha256&&original.origin_ref?.sha256===row.origin_sha256&&
      entry.origin_ref?.sha256===row.origin_sha256&&entry.original_origin_ref?.sha256===row.origin_sha256,
      'case/query/catalog/Origin binding differs');
    check(!used.has(row.case_id),'duplicate published source original');used.add(row.case_id);
    result.push({...row,case:{...original.case}});
  }
  return freeze(result);
}

export function sourceCuratedHomeMetadata(publication,{presentationMetadata=SOURCE_CURATED_HOME_METADATA}={}){
  const originals=freshPublicationOriginals(publication);
  return bindSourceCuratedHomeMetadata(originals,publication.entries,presentationMetadata);
}

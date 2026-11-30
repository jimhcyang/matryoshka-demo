// Quotation layout only. Never merge citations, factual decisions or source text.
const identity=p=>JSON.stringify([p.corpus??'',p.document_id??p.docid??'',p.canonical_page_id??p.page_id,p.page_sha256,p.date??'']);
const contains=(outer,inner)=>/^[a-f0-9]{64}$/.test(outer.page_sha256??'')&&
  identity(outer)===identity(inner)&&Number.isSafeInteger(outer.start)&&Number.isSafeInteger(outer.end)&&
  Number.isSafeInteger(inner.start)&&Number.isSafeInteger(inner.end)&&outer.start<=inner.start&&inner.end<=outer.end&&
  outer.end>outer.start&&inner.end>inner.start&&Array.from(outer.text).length===outer.end-outer.start&&Array.from(inner.text).length===inner.end-inner.start&&
  Array.from(outer.text).slice(inner.start-outer.start,inner.end-outer.start).join('')===inner.text;
export function compactSourceGroups(values){
  const result=[];
  const copy=g=>({...g,contained:[...(g.contained??[])],
    ...Object.fromEntries(['atomIds','names','directions','qualifications'].filter(k=>g[k]instanceof Set).map(k=>[k,new Set(g[k])])),
    ...(g.roles instanceof Map?{roles:new Map([...g.roles].map(([k,v])=>[k,new Set(v)]))}:{})});
  const merge=(target,group)=>{
    target.contained.push(group.proof,...group.contained);
    for(const key of ['atomIds','names','directions','qualifications'])if(group[key]instanceof Set){
      target[key]??=new Set();for(const value of group[key])target[key].add(value);
    }
    if(group.roles instanceof Map){target.roles??=new Map();for(const [owner,roles]of group.roles){
      if(!target.roles.has(owner))target.roles.set(owner,new Set());for(const role of roles)target.roles.get(owner).add(role);
    }}
  };
  for(const value of values){
    const group=copy(value),parent=result.find(prior=>contains(prior.proof,group.proof));
    if(parent){merge(parent,group);continue;}
    const children=result.filter(prior=>contains(group.proof,prior.proof));
    if(!children.length){result.push(group);continue;}
    const at=result.indexOf(children[0]);children.forEach(child=>merge(group,child));
    for(const child of children)result.splice(result.indexOf(child),1);
    result.splice(at,0,group);
  }
  return result;
}

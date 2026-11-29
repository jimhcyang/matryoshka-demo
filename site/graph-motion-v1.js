/* Display-only motion. Recorded coordinates, graph weights and sources stay unchanged. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.GraphMotion=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const SETTINGS=Object.freeze({returnFactor:5,orbitFactor:2,flowX:2.2,flowY:1.4,
    flowXPeriodMs:50000,flowYPeriodMs:70000,pulsePeriodMs:18000,pulseDepth:.025});
  const finite=value=>Number.isFinite(value)?value:0;
  const elapsed=(interval,stallMs=250)=>Number.isFinite(interval)&&interval>0&&interval<=stallMs?interval:0;
  const ease=value=>{const t=Math.max(0,Math.min(1,finite(value)));return t*t*(3-2*t);};
  function returnDuration(distance,baseline,pathLength=distance,dragReturn=true){
    const px=Math.max(0,finite(distance)),factor=dragReturn?SETTINGS.returnFactor:1;
    const legacy=Math.min(baseline.maxReturnMs,Math.max(baseline.returnMs,px*2.5));
    // Smoothstep's peak derivative is 1.5. Preserve the 5x time scale and bound
    // even very long off-canvas drags by one fifth of baseline's nominal cap.
    const velocity=baseline.maxStepPx*(1000/baseline.frameMs)/factor;
    return Math.max(legacy*factor,Math.max(px,finite(pathLength))*1.5/velocity*1000);
  }
  function returnPathLength(from,to,polar=false){
    if(!polar)return Math.hypot(to.x-from.x,to.y-from.y);
    const a=Math.atan2(from.y,from.x),b=Math.atan2(to.y,to.x),r0=Math.hypot(from.x,from.y),r1=Math.hypot(to.x,to.y);
    return Math.abs(r1-r0)+Math.max(r0,r1)*Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
  }
  function flow(timeMs){
    const t=Math.max(0,finite(timeMs));
    return {x:SETTINGS.flowX*Math.sin(t*Math.PI*2/SETTINGS.flowXPeriodMs),
      y:SETTINGS.flowY*Math.sin(t*Math.PI*2/SETTINGS.flowYPeriodMs)};
  }
  function phase(id){
    let hash=2166136261;
    for(const char of String(id)){hash^=char.codePointAt(0);hash=Math.imul(hash,16777619);}
    return (hash>>>0)/4294967296*Math.PI*2;
  }
  function opacity(timeMs,id){
    return 1-SETTINGS.pulseDepth*(.5+.5*Math.sin(Math.max(0,finite(timeMs))*Math.PI*2/SETTINGS.pulsePeriodMs+phase(id)));
  }
  function orbitDelta(interval,band,baseline){
    return elapsed(interval,baseline.stallMs)/1000*baseline.orbitRate*SETTINGS.orbitFactor/(1+Math.max(0,finite(band))*.12);
  }
  function labelIds(automatic,selectedId,walkIds,overrides){
    const ids=new Set([...automatic,...walkIds]);
    if(selectedId)ids.add(selectedId);
    for(const [id,shown]of overrides)shown?ids.add(id):ids.delete(id);
    return ids;
  }
  const EQUILIBRIUM=Object.freeze({stepSeconds:1/60,maxSteps:4,speedPx:24,
    accelerationPx:180,damping:5,cellSamples:32});
  function createEquilibrium(nodes,edges=[]){
    const byId=new Map(nodes.map(node=>[node.id,node])),indices=new Map(nodes.map((node,i)=>[node.id,i])),degrees=new Map(nodes.map(node=>[node.id,0]));
    const links=edges.filter(edge=>edge.source!==edge.target&&byId.has(edge.source)&&byId.has(edge.target));
    for(const edge of links)for(const id of [edge.source,edge.target])degrees.set(id,degrees.get(id)+1);
    const springs=links.map(edge=>({a:byId.get(edge.source),b:byId.get(edge.target),ai:indices.get(edge.source),bi:indices.get(edge.target),
      strength:.9/Math.sqrt(Math.max(1,degrees.get(edge.source)*degrees.get(edge.target)))}));
    let accumulator=0;
    const stats={steps:0,pairChecks:0,maxStepPx:0,maxSpeedPx:0};
    for(const node of nodes){node.vx=finite(node.vx);node.vy=finite(node.vy);}
    function step(interval,{scale=1,anchor=null,centerId=null,angularRate=0,spatialFlowPx=0}={}){
      scale=Math.max(.000001,finite(scale));
      // No wall-clock catch-up after a hidden tab or a stalled renderer.
      const ms=elapsed(interval);if(!ms){accumulator=0;return {...stats,substeps:0};}
      accumulator=Math.min(accumulator+ms/1000,EQUILIBRIUM.stepSeconds*EQUILIBRIUM.maxSteps);
      let substeps=0,pairChecks=0,maxStepPx=0;
      const pinned=node=>node.id===anchor||node.id===centerId;
      const radius=node=>Math.max(0,finite(node.motionRadius??node.r));
      while(accumulator+1e-10>=EQUILIBRIUM.stepSeconds){
        accumulator=Math.max(0,accumulator-EQUILIBRIUM.stepSeconds);substeps++;
        const dt=EQUILIBRIUM.stepSeconds,padding=5/scale,gap=.6/scale;
        const size=Math.max(1/scale,...nodes.map(node=>2*radius(node)+padding+gap));
        const cells=new Map(),forces=nodes.map(node=>({x:-node.x*.012,y:-node.y*.012}));
        for(let i=0;i<nodes.length;i++){
          const node=nodes[i],key=Math.floor(node.x/size)+':'+Math.floor(node.y/size);
          if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i);
        }
        for(let i=0;i<nodes.length;i++){
          const a=nodes[i],cx=Math.floor(a.x/size),cy=Math.floor(a.y/size);
          for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){
            const bucket=cells.get(x+':'+y)||[];
            // Bound pathological coincident clusters as well as ordinary grids.
            const stride=Math.max(1,Math.ceil(bucket.length/EQUILIBRIUM.cellSamples));
            for(let k=i%stride;k<bucket.length;k+=stride){
              const j=bucket[k];if(j<=i)continue;pairChecks++;
              const b=nodes[j];let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
              const minimum=radius(a)+radius(b)+gap,range=minimum+padding;
              if(d>=range)continue;
              if(d<1e-8){const angle=phase(a.id+'|'+b.id);dx=Math.cos(angle);dy=Math.sin(angle);d=1;}
              const penetration=Math.max(0,minimum-d),force=(range-d)*4+penetration*65;
              const af=pinned(a),bf=pinned(b),share=af?0:bf?1:.5;
              if(af&&bf)continue;
              forces[i].x+=dx/d*force*share;forces[i].y+=dy/d*force*share;
              forces[j].x-=dx/d*force*(1-share);forces[j].y-=dy/d*force*(1-share);
            }
          }
        }
        const density=Math.max(1,Math.sqrt(nodes.length/64));
        for(const {a,b,ai,bi,strength} of springs){
          const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.000001,Math.hypot(dx,dy));
          const rest=radius(a)+radius(b)+28/scale,force=(d-rest)*strength/density;
          forces[ai].x+=dx/d*force;forces[ai].y+=dy/d*force;
          forces[bi].x-=dx/d*force;forces[bi].y-=dy/d*force;
        }
        for(let i=0;i<nodes.length;i++){
          const node=nodes[i];if(pinned(node)){node.vx=0;node.vy=0;continue;}
          const band=node.motionBand,r=radius(node),distance=Math.hypot(node.x,node.y);
          let low=0,high=Infinity;
          if(band){low=band.inner+r;high=band.outer-r;if(low>high)low=high=(band.inner+band.outer)/2;
            const target=Math.max(low,Math.min(high,distance));
            if(distance>1e-8){const radial=(target-distance)*45;
              forces[i].x+=node.x/distance*radial;forces[i].y+=node.y/distance*radial;}}
          // Drive a velocity field, never a remembered angle or layout target.
          const omega=Math.max(0,finite(angularRate))/(1+Math.max(0,finite(band?.index))*.12);
          const flow=Math.max(0,Math.min(.3,finite(spatialFlowPx)))/scale;
          const drive=(Math.exp(EQUILIBRIUM.damping*dt)-1)/dt;
          const fieldX=-node.y*omega+flow*Math.sin(node.y*scale/160);
          const fieldY=node.x*omega-flow*Math.sin(node.x*scale/160);
          let ax=forces[i].x+drive*fieldX,ay=forces[i].y+drive*fieldY;
          const acceleration=Math.hypot(ax,ay),cap=EQUILIBRIUM.accelerationPx/scale;
          if(acceleration>cap){ax*=cap/acceleration;ay*=cap/acceleration;}
          const damping=Math.exp(-EQUILIBRIUM.damping*dt);
          node.vx=(finite(node.vx)+ax*dt)*damping;node.vy=(finite(node.vy)+ay*dt)*damping;
          const speed=Math.hypot(node.vx,node.vy),limit=EQUILIBRIUM.speedPx/scale;
          if(speed>limit){node.vx*=limit/speed;node.vy*=limit/speed;}
          const oldX=node.x,oldY=node.y;node.x+=node.vx*dt;node.y+=node.vy*dt;
          if(band&&distance>=low&&distance<=high){
            const next=Math.hypot(node.x,node.y),target=Math.max(low,Math.min(high,next));
            if(next&&target!==next){node.x*=target/next;node.y*=target/next;
              const radial=(node.vx*node.x+node.vy*node.y)/(target*target||1);
              node.vx-=radial*node.x;node.vy-=radial*node.y;}}
          maxStepPx=Math.max(maxStepPx,Math.hypot(node.x-oldX,node.y-oldY)*scale);
          stats.maxSpeedPx=Math.max(stats.maxSpeedPx,Math.hypot(node.vx,node.vy)*scale);
        }
      }
      stats.steps+=substeps;stats.pairChecks=pairChecks;stats.maxStepPx=Math.max(stats.maxStepPx,maxStepPx);
      return {...stats,substeps};
    }
    return {step,stats,resetClock:()=>{accumulator=0;}};
  }
  return {SETTINGS,elapsed,ease,returnDuration,returnPathLength,flow,opacity,orbitDelta,labelIds,EQUILIBRIUM,createEquilibrium};
});

// Musical form and candidate selection. All times are quarter-note beats.
// Timings are rewritten on a take's copy. The input phrase stays immutable.
const LoopArranger = (() => {
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const mod=(n,m)=>((n%m)+m)%m;
 const distance=(a,b)=>Math.min(mod(a-b,12),mod(b-a,12));
 const scenes={
  village:{name:'悠閒村莊',velocity:.68,rest:.06,register:0,feel:'arpeggio',drums:'soft',bass:[0,2],palette:['flute','guitar-acoustic','cello-pizz','drums'],route:[0,5,3,4,0,2,3,4]},
  chapel:{name:'神聖教堂',velocity:.57,rest:.14,register:0,feel:'pad',drums:'sparse',bass:[0],palette:['oboe','vowel','cello-section','drums'],route:[0,3,0,4,5,3,4,0]},
  standoff:{name:'緊張對峙',velocity:.71,rest:.09,register:0,feel:'pulse',drums:'cinematic',bass:[0,1.5,2],palette:['violin-solo','viola-section','cello-section','drums'],route:[0,5,1,4,5,3,1,4]},
  battle:{name:'激烈戰鬥',velocity:.86,rest:-.07,register:0,feel:'pulse',drums:'charge',bass:[0,.75,1.5,2,3],palette:['violin-solo','violin-section','cello-section','drums'],route:[0,3,5,4,0,5,1,4]},
  farewell:{name:'傷感離別',velocity:.56,rest:.12,register:0,feel:'arpeggio',drums:'sparse',bass:[0,2.5],palette:['violin-solo','harp','cello-section','drums'],route:[5,2,3,0,1,5,3,4]}
 };
 function style(base,mood){
  const s=scenes[mood];
  if(!s)return base;
  // Keep the selected scale and idiom for the tune, score the backing for the scene.
  return {...base,chords:base.chords==='pentatonic'?base.chords:s.feel,drums:s.drums,bass:s.bass,palette:s.palette};
 }
 function form(input,bar,variant){
  const end=bar===input.bars-1;
  const cadence=end||bar%4===3;
  const peak=input.bars===8?bar>=4&&!end:bar===input.bars-2;
  const intensity=(input.bars===8?[.79,.86,.94,.83,.97,1,1.07,.84]:input.bars===4?[.84,.94,1.04,.86]:[.94,.86])[bar];
  const energy=clamp(.22+(input.density??65)/100-(input.rests??20)*.008+
   ({battle:.2,tense:.12,bright:.09,chapel:-.17,melancholy:-.08,standoff:-.07,farewell:-.12}[input.mood]||0)+
   (intensity-.9)*.8+[0,-.08,.05][variant%3],.08,1);
  return {bar,end,cadence,peak,energy,intensity,variant,breath:cadence?end?.38:.24:0};
 }
 function targetDegree(input,cfg,part){
  const paths=[scenes[input.mood]?.route||[...cfg.progression,0,2,3,4],
   [0,3,1,4,5,2,3,4],[0,2,5,4,3,5,1,4]];
  if(part.end&&!input.loop)return 0;
  if(part.cadence&&input.loop)return 4;
  return paths[part.variant%3][part.bar];
 }

 // Positions are in eighths. Choose a coherent figure, then bring it back
 // on the repeated phrase. Give the answer and turnaround their own rhythms.
 const figures={
  1:[[0],[0],[1],[2],[0],[3],[4]],
  2:[[0,4],[0,3],[0,5],[1,4],[0,2],[0,6],[2,5],[1,6]],
  3:[[0,2,5],[0,3,4],[0,1,4],[0,3,6],[1,2,4],[0,4,5],[0,2,6],[1,4,6],[0,1,5],[0,4,6]],
  4:[[0,1,3,4],[0,2,4,6],[0,3,4,6],[1,2,4,5],[0,2,3,6],[0,1,4,5],[0,3,5,6],[0,2,5,7]]
 };
 function rhythmFigure(count,part,cfg,rng,downbeat){
  const swing=cfg.drums==='swing';
  const pick=a=>a[Math.floor(rng()*a.length)];
  let ticks;
  if(figures[count]){
   const choices=figures[count].filter(a=>(!downbeat||a[0]===0)&&(!part.cadence||a.at(-1)<=6));
   ticks=pick(choices).slice();
   // Anticipate one beat without crowding a neighbour.
   if(!swing&&count>1&&rng()<part.energy*.45){
    const i=1+Math.floor(rng()*(count-1));
    if(ticks[i]-ticks[i-1]>=2)ticks[i]-=.5;
   }
  }else{
   // Dense performances can contain more notes than a sixteenth-note grid.
   // Rank grid positions without replacement, favouring accents over offbeats.
   let slots=8;
   while(slots<=count)slots*=2;
   const ranked=Array.from({length:slots},(_,i)=>{
    const tick=i*8/slots;
    const weight=tick%4===0?2.5:tick%2===0?1.6:tick%1===0?1:.55;
    return {tick,score:tick===0?Infinity:rng()*weight};
   });
   ticks=ranked.sort((a,b)=>b.score-a.score).slice(0,count).map(s=>s.tick).sort((a,b)=>a-b);
  }
  return ticks.map(t=>{
   const beat=t/2;
   if(!swing)return beat;
   const whole=Math.floor(beat),f=beat-whole;
   return whole+(f<=.5?f*4/3:2/3+(f-.5)*2/3);
  });
 }

 function rephrase(input,notes,cfg,variant,rng,first=0){
  // Work on a take's private copy only. Chord notes share one attack and
  // empty measures stay empty. Leave any protected introduction untouched.
  const bars=new Map(),patterns=new Map();
  for(const n of notes.slice(first)){
   const bar=Math.floor(n.start/4);
   if(!bars.has(bar))bars.set(bar,new Map());
   const attacks=bars.get(bar);
   if(!attacks.has(n.start))attacks.set(n.start,[]);
   attacks.get(n.start).push(n);
  }
  const gate=clamp(cfg.gate+.12-rng()*.3-(input.rests??20)*.003,.38,.98);
  for(const [bar,attacks] of bars){
   const part=form(input,bar,variant);
   const groups=[...attacks.entries()].sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
   const count=groups.length;
   const section=part.end?'end':part.cadence?'turn':bar%2?'answer':'theme';
   const key=section+'-'+count;
   if(!patterns.has(key)){
    const anchor=first>0&&bar===Math.floor(notes[first].start/4);
    patterns.set(key,rhythmFigure(count,part,cfg,rng,anchor));
   }
   const onset=patterns.get(key);
   for(const [i,group] of groups.entries()){
    const at=onset[i],gap=(onset[i+1]??4)-at;
    const tail=i===count-1;
    const space=tail?Math.min(gap*.35,part.breath):0;
    const sustain=tail&&part.cadence?.94:clamp(gate+(rng()-.5)*.22,.34,.98);
    const len=Math.min(gap-space,(count===1?Math.min(gap,[1,1.5,2,3,4][Math.floor(rng()*5)]):gap)*sustain);
    const accent=(at%2===0?1.09:at%1===0?.99:.87)*part.intensity;
    for(const n of group){
     n.start=+(bar*4+at).toFixed(6);
     n.duration=+len.toFixed(6);
     n.velocity=+Math.min(1,n.velocity*accent).toFixed(4);
    }
   }
  }
 }

 // Follow the top voice of polyphonic sources for the response, without
 // quantizing or dropping notes from the original performance.
 function motifProfile(source,span){
  const attacks=[];
  for(const n of [...source].sort((a,b)=>a.start-b.start||b.pitch-a.pitch)){
   if(n.start<0||n.start>=span)continue;
   const last=attacks.at(-1);
   if(last&&n.start-last.start<.085){
    if(n.pitch>last.pitch)attacks[attacks.length-1]={...n,start:last.start};
   }else attacks.push({...n});
  }
  const first=attacks[0],last=attacks.at(-1);
  const direction=Math.sign(last.pitch-first.pitch)||Math.sign((attacks[1]?.pitch??first.pitch)-first.pitch)||1;
  const average=attacks.reduce((n,a)=>n+a.pitch,0)/attacks.length;
  return {attacks,direction,average,first};
 }
 function develop(input,source,span,pool,cfg,mood,variant,rng) {
  const length=input.bars*4,notes=structuredClone(source);
  if(!notes.length||span<4||span>=length)return notes;
  const {attacks,direction,average,first}=motifProfile(source,span);
  const scale=Array.from({length:85},(_,i)=>24+i).filter(p=>pool.includes(p%12));
  const nearest=(pitch)=>scale.reduce((j,p,k)=>Math.abs(p-pitch)<Math.abs(scale[j]-pitch)?k:j,0);
  const degree=nearest(first.pitch);
  const steps=attacks.map(a=>nearest(a.pitch)-degree);
  const wind=/^(flute|oboe|horn|trumpet|dizi)/.test(input.tracks[0].instrument);
  let prior=attacks.at(-1).pitch;
  for(let start=span;start<length;start+=span){
   const copy=start/span;
   const remaining=length-start;
   const echo=copy%2===1;
   const reprise=start===16;
   const shape=variant%3;
   const answerShift=[0,-1,1][shape]*direction;
   const tail=steps.at(-1);
   const maxStride=Math.max(2,Math.round(scale.length/15));
   const stepToward=(from,to)=>from+Math.sign(to-from);
   const previousDegree=nearest(prior)-degree;
   for(let j=0;j<attacks.length;j++){
    const a=attacks[j], t=start+a.start;
    if(t>=length-.04)break;
    const part=form(input,Math.floor(t/4),variant);
    const final=remaining<=span&&(j===attacks.length-1||start+attacks[j+1].start>=length);
    const next=Math.min(length,start+(attacks[j+1]?.start??span));
    const gap=next-t;
    const strong=j===0||Math.abs(t%4)<.04||Math.abs(t%4-2)<.04;
    const closing=part.cadence&&next%4===0;
    if(!strong&&!final&&j>0&&attacks.length>3&&rng()<(1-part.energy)*.3)continue;

    // Questions retain the player's intervals. Answers reverse their direction.
    // Return to the original register at the end of a phrase, with a pickup
    // into the first note rather than a second duplicate of that note.
    let delta=steps[j];
    if(attacks.length===1){
     delta=direction*[0,1,2,1,0,2,3,1][copy];
    }else if(reprise){
     if(j===attacks.length-1)delta+=direction;
    }else if(part.cadence){
     delta=steps[attacks.length-1-j];
     if(j===0)delta=stepToward(previousDegree, Math.round(tail/2));
     if(j===attacks.length-2)delta=shape===0?0:direction;
     if(j===attacks.length-1)delta=shape===0?direction:0;
    }else if(echo){
     delta=steps[attacks.length-1-j]+answerShift;
     if(j===attacks.length-1)delta=direction*[2,0,1][shape];
     else if(j>0&&shape===0)delta+=direction;
     if(part.peak&&j===0)delta+=direction;
    }else{
     const shift=direction*(shape===1?1:2);
     delta=steps[j]+shift;
     if(j===0)delta=stepToward(previousDegree,shift+direction);
     if(j===attacks.length-1)delta=tail+(part.peak?-direction:0);
    }
    const prev=nearest(prior)-degree;
    if(final)delta=input.loop?(prev*direction>1?1:-1)*direction:0;
    if(!final&&Math.abs(delta-prev)>maxStride)delta=prev+Math.sign(delta-prev)*maxStride;
    const ix=clamp(degree+delta,0,scale.length-1);
    let pitch=scale[ix];
    // Prefer singable steps. A repeated target and a tritone can both be
    // softened by the neighbouring scale tone, even for a sparse custom key.
    if(!(j===0&&(reprise||echo&&shape===0))&&(pitch===prior||Math.abs(pitch-prior)===6||Math.abs(pitch-prior)>7)&&!final){
     const neighbors=scale.filter(p=>p!==prior&&Math.abs(p-prior)<=5&&Math.abs(p-average)<=12);
     if(neighbors.length){
      const cost=p=>Math.abs(p-pitch)+Math.abs(p-prior)*.21+(j===0&&Math.sign(p-prior)===direction?.3:0);
      pitch=neighbors.reduce((best,p)=>cost(p)<cost(best)?p:best);
     }
    }
    const rest=final?.32:closing?.2:wind?.12:.04;
    const room=Math.max(.03,gap-Math.min(gap*.35,rest));
    const vel=clamp((a.velocity*.6+mood.velocity*.4)*part.intensity*(strong?1.08:.94),.14,.97);
    const push=(p,on,d,v)=>{
     const duration=+Math.min(d,length-on).toFixed(6);
     if(duration<=0)return;
     notes.push({pitch:p,start:+on.toFixed(6),duration,velocity:+v.toFixed(4)});
     prior=p;
    };
    // Add a passing tone to a long note, or let the last note breathe.
    const turn=!final&&!part.cadence&&gap>=.92&&a.duration>=.65&&part.energy>.48&&
     (part.peak&&j===1||echo&&j===0&&variant%2===0||attacks.length===1);
    if(turn){
     const split=Math.min(1,gap/2);
     push(pitch,t,split*.89,vel);
     const motion=echo&&part.peak?-direction:direction;
     const neighbor=scale[clamp(nearest(pitch)+motion,0,scale.length-1)];
     push(neighbor,t+split,Math.min(room-split,.82),vel*.8);
    }else{
     const hold=final||closing||j===attacks.length-1&&echo;
     const gate=wind?.84:cfg.gate;
     push(pitch,t,Math.min(room,hold?Math.max(a.duration,Math.min(1.5,gap*.78)):a.duration*gate),vel);
    }
   }
  }
  // A partial final repetition can end in a rest if the theme has a long pickup.
  return notes;
 }

 // Score complete takes, including the wrap back to the opening. Pitch-class
 // coverage is weighted by actual duration, downbeats and dynamics.
 function quality(input,tracks,chart) {
  let score=0,fit=0,weight=0;
  const tune=tracks[0].notes.slice().sort((a,b)=>a.start-b.start);
  const roots=chart.map(b=>b[0].root);
  for(const [i,bar] of chart.entries()){
   for(const s of bar){
    const from=i*4+s.from,to=i*4+s.to;
    const tense=['standoff','battle','tense'].includes(input.mood);
    if(s.chord.includes((s.root+6)%12)&&!tense)score-=1.3;
    if(bar.length>1&&i%4!==3&&!tense)score-=.075;
    for(const n of tune){
     const overlap=Math.min(to,n.start+n.duration)-Math.max(from,n.start);
     if(overlap<=0)continue;
     const w=overlap*(Math.abs(n.start-from)<.07?1.65:1)*(.65+n.velocity);
     const rub=s.chord.some(p=>distance(p,n.pitch)===1);
     weight+=w;
     fit+=w*(s.chord.includes(n.pitch%12)?1:rub?-.53:.14);
    }
   }
   if(i>=3&&roots[i]===roots[i-2]&&roots[i-1]===roots[i-3])score-=.72;
  }
  score+=fit/Math.max(.01,weight)*10+Math.min(4,new Set(roots).size)*.42;
  for(let i=1;i<tune.length;i++){
   const leap=Math.abs(tune[i].pitch-tune[i-1].pitch);
   score-=Math.max(0,leap-5)*.12+(leap===6?.19:0);
   if(leap===0&&i>=2&&tune[i].pitch===tune[i-2].pitch)score-=.3;
  }
  const bass=tracks[2].notes.slice().sort((a,b)=>a.start-b.start);
  for(let i=1;i<bass.length;i++)score-=Math.max(0,Math.abs(bass[i].pitch-bass[i-1].pitch)-7)*.045;
  for(const t of [tune,bass]){
   if(input.loop&&t.length>1)score-=Math.max(0,Math.abs(t.at(-1).pitch-t[0].pitch)-3)*.085;
  }
  const last=chart.at(-1).at(-1), first=chart[0][0];
  if(input.loop&&mod(last.root-first.root,12)===7)score+=.55;
  if(!input.loop&&last.root===input.key)score+=.5;
  const rhythm=new Set();
  for(let bar=0;bar<input.bars;bar++){
   const hits=tracks[3].notes.filter(n=>n.start>=bar*4&&n.start<bar*4+4);
   rhythm.add(hits.map(n=>n.pitch+'@'+(n.start%4).toFixed(2)).join());
  }
  score+=Math.min(4,rhythm.size)*.13;
  return score;
 }
 // Suggest a key only if the phrase challenges the user's current scale.
 // The UI lets the musician accept it without transposing their recording.
 function suggestedKey(notes,key,scale){
  if(scale==='custom'||new Set(notes.map(n=>n.pitch%12)).size<3)return null;
  const ordered=[...notes].sort((a,b)=>a.start-b.start);
  const results=[];
  const modes={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10]};
  for(const [mode,degrees] of Object.entries(modes))for(let root=0;root<12;root++){
   let outside=0,score=0;
   for(const [i,n] of ordered.entries()){
    const step=degrees.indexOf(mod(n.pitch-root,12));
    const weight=Math.min(2,n.duration)*(.55+n.velocity)*(n.start%4===0?1.45:1);
    if(step<0)outside+=weight;
    score+=weight*([-1,0,2,4].includes(step)?step<0?-2:step===0?1.6:1.25:1);
    if(step===0&&(i===0||i===ordered.length-1))score+=.49;
   }
   results.push({key:root,scale:mode,score,outside});
  }
  const current=results.find(r=>r.key===key&&r.scale===scale);
  const best=results.sort((a,b)=>b.score-a.score)[0];
  return current&&current.outside>best.outside+.25&&best.score>current.score?best:null;
 }
 return {scenes,style,form,targetDegree,develop,rephrase,quality,suggestedKey};
})();
if(typeof module!=='undefined')module.exports=LoopArranger;

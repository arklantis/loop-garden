// Rule-based sketches of musical directions, not trained style imitation.
const arranger=typeof module!=='undefined'?require('./arrangement.js'):LoopArranger;
const genreDefinitions={
 ambient:{name:'環境／冥想',durations:[2,2,4],gate:.96,rest:.15,chords:'pad',bass:[0],drums:'sparse',progression:[0,3,5,4],palette:['flute','violin-section','cello-section','drums']},
 ballad:{name:'抒情／鋼琴',durations:[.5,1,1,2],gate:.9,rest:.05,chords:'arpeggio',bass:[0,2],drums:'soft',progression:[0,5,3,4],palette:['piano','piano','bass-electric','drums']},
 pop:{name:'流行',durations:[.5,.5,1,1],gate:.84,rest:0,chords:'pulse',bass:[0,1.5,2,3],drums:'backbeat',progression:[0,4,5,3],palette:['piano','guitar-acoustic','bass-electric','drums']},
 electronic:{name:'電子／舞曲',durations:[.25,.5,.5,1],gate:.66,rest:-.08,chords:'offbeat',bass:[0,.75,1.5,2,2.75,3.5],drums:'four',progression:[0,5,3,4],palette:['synth-sawtooth','synth-triangle','synth-sine','drums']},
 jazz:{name:'爵士感',durations:[2/3,1/3,1,1],gate:.74,rest:.05,chords:'jazz',bass:[0,1,2,3],drums:'swing',progression:[1,4,0,5],palette:['trumpet','piano','bass-electric','drums']},
 orchestral:{name:'管弦／電影感',durations:[.5,1,2,2],gate:.96,rest:.08,chords:'swell',bass:[0,2],drums:'cinematic',progression:[0,3,5,4],palette:['violin-solo','violin-section','cello-section','drums']},
 pentatonic:{name:'中式五聲方向',durations:[.5,1,1,2],gate:.85,rest:.1,chords:'pentatonic',bass:[0,2.5],drums:'sparse',progression:[0,3,1,4],palette:['erhu','pipa','guzheng','drums']}
};
const moodDefinitions={calm:{name:'平靜',velocity:.6,rest:.1,register:0},bright:{name:'明亮',velocity:.8,rest:0,register:12},melancholy:{name:'憂鬱',velocity:.55,rest:.13,register:0},tense:{name:'緊張',velocity:.88,rest:-.08,register:0}};
Object.assign(moodDefinitions,arranger.scenes);
function canGenerateTrack(input, index) {
 return !input.tracks[index].locked && (index !== 0 || input.mode === 'auto');
}

function composeMelody(add, input, cfg, mood, pool, rng) {
 const pitches = [...new Set(pool)].map(p => 60+input.key+((p-input.key+12)%12)+mood.register).sort((a,b) => a-b);
 const pick = values => values[Math.floor(rng()*values.length)];
 const direction = rng()<.5 ? -1 : 1;
 const anchor = Math.min(pitches.length-1, direction<0 ? 2 : (pitches.length>4?1:0));
 const degree = n => Math.max(0,Math.min(pitches.length-1,n));
 const motif = pick([
  [0,1,2,-1],[0,2,1,2],[0,1,0,2],[0,0,2,1],[0,2,3,1],[0,1,3,2]
 ]).map(step=>degree(anchor+step*direction));
 const lengthPattern = Array.from({length:4},() => Math.min(2,pick(cfg.durations)));
 const density = Math.max(.25,Math.min(1,input.density/100+.25));
 const rest = Math.max(0,Math.min(.66,input.rests/100+cfg.rest+mood.rest));
 // Compose one motif. The same phrase engine develops it as for a keyboard take.
 for(let t=0,i=0;t<4;i++){
  const index=i%4,duration=Math.min(4-t,lengthPattern[index]);
  if(i===0||rng()>=rest&&rng()<density){
   add(0,pitches[motif[index]],t,duration*cfg.gate,i===0?1.02:.82+rng()*.16);
  }
  t+=duration;
 }
}

function scoreHarmonies(notes, from, to, candidates) {
 return candidates.map(candidate => {
  let fit = 0;
  for (const note of notes) {
   const overlap = Math.min(to, note.start + note.duration) - Math.max(from, note.start);
   if (overlap <= 0) continue;
   const pitch = note.pitch % 12;
   const strongBeat = note.start >= from && Math.abs(note.start - Math.round(note.start)) < .06;
   const downbeat=Math.abs(note.start-from)<.04;
   const weight = Math.min(2.5, overlap) * (downbeat ? 1.70 : strongBeat ? 1.23 : 1) * (.68+.4*note.velocity);
   if (candidate.chord.includes(pitch)) {
    fit += weight * (pitch === candidate.root ? 1.09 : 1);
   } else {
    const rub = candidate.chord.some(tone => [1,11].includes((pitch - tone + 12) % 12));
    // A ninth over a major seventh is a stable colour, especially
    // when the melody alone supplies it. Don't double it in the chord.
    const ninth=(pitch-candidate.root+12)%12===2 && candidate.chord.length>=4;
    fit += weight * (rub ? -.8 : ninth ? .74 : -.24);
   }
  }
  return {...candidate, fit, score:fit+candidate.preference};
 });
}

function barHarmony(notes, start, tonal, pent, cfg, degree, rng, alteredNotes, functional, part) {
 const makeSlot = (from,to,candidates) => {
  const choices=scoreHarmonies(notes,start+from,start+to,candidates);
  for(const c of choices){
   if(c.degree===degree && (!part.cadence||from===2))c.score+=part.cadence?1.36:1.07;
   if(part.cadence&&from===0&&to===2&&c.degree===0)c.score+=.64;
   if(!start&&functional&&c.degree===0)c.score+=.65;
  }
  // Bound the path search even with accidentals and jazz extensions.
  choices.sort((a,b)=>b.score-a.score);
  return {from,to,choices:choices.slice(0,9)};
 };
 const best = ({choices}) => choices.reduce((a,b) => a.score >= b.score ? a : b);
 const candidates = tonal.map((root, d) => {
  let chord = [root, tonal[(d+2) % tonal.length], tonal[(d+4) % tonal.length]];
  if (cfg.chords === 'jazz') chord.push(tonal[(d+6) % tonal.length]);
  if (cfg.chords === 'pentatonic') chord = [root, ...pent.filter(p => p !== root && tonal.includes(p)).slice(0,2)];
  return {root, degree:d, chord:[...new Set(chord)], preference:rng()*.32-(functional&&chord.includes((root+6)%12)?.9:0)};
 });
 // A sustained accidental in an authored melody can imply a borrowed chord.
 // Keep its root and fifth and change the third, rather than changing the key.
 for (const candidate of candidates.slice()) {
  if (candidate.chord.length < 3) continue;
  const [root,third,fifth,...extensions] = candidate.chord;
  const size = (third-root+12)%12;
  if ((size !== 3 && size !== 4) || (fifth-root+12)%12 !== 7) continue;
  const altThird = (root+(size === 3 ? 4 : 3))%12;
  if (alteredNotes.has(altThird)) {
   candidates.push({...candidate,chord:[root,altThird,fifth,...extensions],preference:-.16});
  }
 }
 // A repeated motif can sit over several harmonies. Permit diatonic
 // sevenths and suspended chords only where a melody note actually
 // supplies the colour. This keeps the opening clear and allows a
 // different bass movement on the answer without reharmonizing at random.
 if(functional && notes.length && cfg.chords!=='jazz'){
  const heard=new Set(notes.map(n=>n.pitch%12));
  for(let d=0;d<tonal.length;d++){
   const base=candidates[d];
   const seventh=tonal[(d+6)%7], fourth=tonal[(d+3)%7];
   if(heard.has(seventh)&&d!==6)candidates.push({
    ...base,chord:[...base.chord,seventh],preference:base.preference-(start===0?.67:.24)
   });
   if(heard.has(fourth)&&(fourth-base.root+12)%12===5&&d!==6){
    candidates.push({...base,chord:[base.root,fourth,base.chord[2]],preference:base.preference-.25});
   }
  }
 }
 if(functional && alteredNotes.size) {
  for(const root of alteredNotes) {
   if(!notes.some(n=>n.pitch%12===root))continue;
   for(const third of [3,4]){
    candidates.push({root,degree:-1,chord:[root,(root+third)%12,(root+7)%12],preference:-.24});
   }
  }
 }
 const whole = makeSlot(0,4,candidates);
 if (notes.length > 1) {
  const left = makeSlot(0,2,candidates);
  const right = makeSlot(2,4,candidates);
  // The theme can resolve on beat three even when a single chord fits
  // the entire measure. Require the incoming harmony to support the tune.
  if (functional && part.cadence && best(left).root!==best(right).root &&
      best(right).degree===degree && best(right).fit>=0 && best(left).fit>0 &&
      best(left).fit+best(right).fit>=best(whole).fit-.65) return [left,right];
  if (best(left).root !== best(right).root && best(left).fit > .75 && best(right).fit > .75 &&
      best(left).fit+best(right).fit-best(whole).fit > .75) {
   return [left,right];
  }
 }
 return [whole];
}

function harmonicTransition(previous, next, functional, phraseEnd) {
 if (previous.root === next.root) return phraseEnd ? -.75 : -.98;
 const shared = previous.chord.filter(p => next.chord.includes(p)).length;
 let score = shared*.045;
 if (!functional) return score;
 const dominant = previous.degree === 4 || previous.degree === 6;
 if (dominant && next.degree === 0) score += phraseEnd ? .39 : .19;
 if ([1,3].includes(previous.degree) && next.degree === 4) score += .18;
 if (previous.degree === 4 && next.degree === 5) score += .10;
 return score;
}

function voiceChord(chord, previous, topLimit) {
 const tones = chord.slice().sort((a,b) => a-b);
 let best, lowest = Infinity;
 for (let inversion=0;inversion<tones.length;inversion++) {
  for (const octave of [36,48,60]) {
   const notes = tones.slice(inversion).map(p => octave+p)
    .concat(tones.slice(0,inversion).map(p => octave+12+p));
   const top = notes.at(-1);
   const movement = notes.reduce((sum,p,i) => sum+Math.abs(p-(previous?.[i] ?? 53+i*4)),0);
   const score = movement+Math.max(0,top-topLimit)*4+Math.max(0,45-notes[0])*.8;
   if (score < lowest) { lowest=score; best=notes; }
  }
 }
 return best;
}

function phraseHarmony(barPlans, functional, loop) {
 const hasMelody = barPlans.some(plan => plan.melody.length);
 const slots = barPlans.flatMap((plan,i) => plan.sections.map(slot => ({...slot,bar:i,empty:!plan.melody.length})));
 let bestPath;
 for (const opening of slots[0].choices) {
  let paths = [{choice:opening, score:opening.score, previous:null}];
  for (let i=1;i<slots.length;i++) {
   const slot = slots[i];
   const newPhrase = slot.from === 0 && slot.bar % 4 === 0;
   paths = slot.choices.map(choice => {
    let best;
    for (const previous of paths) {
     const carry = hasMelody && slot.empty && previous.choice.root === choice.root ? -.34 : 0;
     const repeatedPair=previous.previous?.previous && previous.previous.choice.root===choice.root &&
      previous.previous.previous.choice.root===previous.choice.root;
     const score = previous.score+choice.score+carry-(repeatedPair ? 1.18 : 0)
      +harmonicTransition(previous.choice,choice,functional,newPhrase);
     if (!best || score > best.score) best = {choice,score,previous};
    }
    return best;
   });
  }
  for (const path of paths) {
   const score = path.score+(loop ? harmonicTransition(path.choice,opening,functional,true) : 0);
   if (!bestPath || score > bestPath.score) bestPath = {path,score};
  }
 }
 const ordered = [];
 for (let p=bestPath.path;p;p=p.previous) ordered.unshift(p.choice);
 let voiced;
 for (const [i,slot] of slots.entries()) {
  const plan = barPlans[slot.bar];
  const lowMelody = Math.min(77,...plan.melody.map(n => n.pitch));
  voiced = voiceChord(ordered[i].chord,voiced,Math.max(49,lowMelody-3));
  const index = plan.sections.findIndex(section => section.from === slot.from);
  plan.sections[index] = {...ordered[i],from:slot.from,to:slot.to,pitches:voiced};
 }
}

function melodyRest(notes, from, to) {
 let position = from;
 let sounded = notes.some(note => note.start < from && note.start + note.duration <= from);
 for (const note of notes) {
  if (note.start+note.duration <= from) continue;
  if (note.start >= to) break;
  if (sounded && note.start-position >= .9) return {from:position,to:note.start};
  sounded = true;
  position=Math.max(position,note.start+note.duration);
 }
 if (sounded && to-position >= .9) return {from:position,to};
 return null;
}

function addChords(add,cfg,sections,melody,attacks,start,part,rng) {
 const {energy,variant,breath,bar,peak,groove=0}=part;
 const arpeggio=['arpeggio','pentatonic'].includes(cfg.chords);
 const pad=['pad','swell'].includes(cfg.chords);
 const melodicRest=melodyRest(melody,start,start+4);
 for(const {pitches,from,to} of sections){
  const end=to-(to===4?breath:0);
  const answerStart=melodicRest?Math.max(from,melodicRest.from-start+.16):end;
  const answerEnd=melodicRest?Math.min(end,melodicRest.to-start-.1):0;
  const answer=answerEnd-answerStart>=.56 && energy>.33;
  function play(p,t,d,v,spread=false){
   const order=t%1?pitches.length-1-pitches.indexOf(p):pitches.indexOf(p);
   const at=t+(spread&&add.strum?Math.max(0,order)*.032:0);
   if(at>=end)return;
   const active=melody.filter(n=>n.start<=start+at+.05 && n.start+n.duration>start+at);
   const clash=active.some(n=>Math.abs(n.pitch-p)<=2);
   const duck=clash?.53:active.length?.87:1;
   add(1,p,start+at,Math.min(end-at,d),v*duck*part.intensity);
  }
  if(pad){
   const sustain=answer?answerStart:end;
   const voices=energy<.43&&pitches.length>2?[pitches[0],pitches.at(-1)]:pitches;
   for(const p of voices){
    const reprise=energy>.78&&!answer&&to-from===4&&p===pitches.at(-1);
    play(p,from,Math.max(.18,(reprise?2.4:sustain)-from-.06),cfg.chords==='swell'?.75:.63,true);
    if(reprise)play(p,2.5,.8,.37);
   }
  }else{
   const patterns={
    arpeggio:[0,.5,1,1.5,2,2.5,3,3.5],
    pentatonic:[0,.5,1.5,2.5,3.5],
    offbeat:[.5,1.5,2.5,3.5],
    jazz:[0,1+2/3,2.5,3+2/3],
    pulse:[[0,.5,2,3],[0,1.5,2,3],[0,1,2.5,3],[0,1,2,3.5]][groove]
   };
   const offsets=patterns[cfg.chords].filter(t=>t>=from && t<end-.25);
   if(from>0&&!offsets.includes(from))offsets.unshift(from);
   // Let accented syncopations and the space around them shape the comping.
   const pickup=attacks.find(t=>t>from+.35&&t<end-.3&&Math.abs(t-Math.round(t))>.2);
   if(!arpeggio&&pickup!==undefined&&energy>.58&&!offsets.some(t=>Math.abs(t-pickup)<.35))offsets.push(pickup);
   const orders=[[0,2,1,2,0,1,2,1],[0,1,2,1,2,1,0,1],[2,1,0,1,2,0,1,2]];
   const order=orders[(groove+variant+bar%2+(peak?1:0))%3];
   for(const [i,t] of offsets.sort((a,b)=>a-b).entries()){
    if(answer && t>=answerStart-.25 && t<answerEnd)continue;
    const coincides=attacks.some(x=>Math.abs(x-t)<.09);
    const priority=t===from||i===0?0:t===2?.24:coincides?.67:.47;
    if(priority && energy<priority+rng()*.35-.13)continue;
    if(arpeggio){
     const k=order[i%order.length];
     const tone=pitches[Math.round(k*(pitches.length-1)/2)];
     play(tone,t,.48+.25*energy,coincides?.68:.82);
    }else{
     const voiced=pitches.length>=3&&t!==from&&(energy<.5||coincides)?[pitches[0],pitches.at(-1)]:pitches;
     for(const p of voiced)play(p,t,cfg.chords==='jazz'?.32:.44,t===from?.75:.63,true);
    }
   }
  }
  if(answer){
   const count=pad?1:Math.min(3,Math.ceil((answerEnd-answerStart)*energy*2));
   const gap=Math.min(.62,(answerEnd-answerStart)/count);
   const last=melody.filter(n=>n.start<start+answerStart).at(-1);
   const descending=last&&last.pitch>=(melody[0]?.pitch??60);
   for(let i=0;i<count;i++){
    const j=descending?pitches.length-1-i:i;
    play(pitches[(j+pitches.length*3)%pitches.length],answerStart+i*gap,gap*.86,.76-i*.065);
   }
  }
 }
}

function addBass(add,cfg,sections,following,tonal,start,part){
 const {energy,variant,breath,peak}=part;
 for(const [i,section] of sections.entries()){
  const next=sections[i+1]||following;
  const end=section.to-(section.to===4?breath:0);
  const walk=next&&next.root!==section.root&&!['pad','swell'].includes(cfg.chords);
  const approach=section.to-(breath?1:.5);
  const rhythm=cfg.bass.filter(t=>t>section.from&&t<end-.1 &&
   (energy>.7||energy>.35&&t%1===0||energy>.21&&t===2));
  const steps=new Set([section.from,...rhythm]);
  if(part.upbeat!==undefined && part.upbeat>section.from && part.upbeat<end-.15 && energy>.46 && !['pad','swell'].includes(cfg.chords)){
   if(energy<.8)for(const t of steps)if(t!==section.from&&t%1!==0)steps.delete(t);
   steps.add(part.upbeat);
  }
  if(energy>.72 && peak && section.from===0 && !['pad','swell','jazz'].includes(cfg.chords))steps.add(variant%2?.75:1.5);
  if(walk&&energy>.42&&(part.cadence||part.bar%2||variant%2||peak))steps.add(approach);
  const order=[...steps].filter(t=>t<end-.08).sort((a,b)=>a-b);
  for(const [i,t] of order.entries()){
   const root=36+section.root;
   const lead=walk&&t===approach;
   let pitch=root;
   if(lead){
    const target=36+next.root,dir=Math.sign(target-root);
    pitch=[target-dir,target-2*dir,target+dir,target+2*dir].find(n=>tonal.includes(n%12))??root;
   }else if(i>0 && (cfg.drums==='swing'||t>=2||variant%2)){
    const fifth=section.chord.find(p=>(p-section.root+12)%12===7);
    if(fifth!==undefined)pitch=root+7>48?root-5:root+7;
    if(cfg.drums==='swing'&&i%2===1)pitch=36+section.chord[1%section.chord.length];
   }
   const gap=(order[i+1]??end)-t;
   const d=Math.min(gap*.93,lead?.43:cfg.drums==='swing'?.82:energy<.49?2.7:1.85*cfg.gate);
   add(2,pitch,start+t,d,(i===0?.98:lead?.63:.79)*part.intensity);
  }
 }
}

function addRhythm(add,cfg,attacks,melody,start,part,rng){
 const {energy,variant,bar,cadence,peak}=part;
 const hits=new Map();
 function hit(p,t,v=.7,d=.12){
  if(t>=4-part.breath||t<0)return;
  const accent=attacks.some(a=>Math.abs(a-t)<.1);
  const sounding=melody.some(n=>n.start<=start+t&&n.start+n.duration>start+t);
  const weight=accent?1.14:sounding?.93:.81;
  hits.set(p+'@'+t,[p,t,v*weight*part.intensity*(.94+rng()*.12),d]);
 }
 const pickup=attacks.find(t=>t>.26&&t<3.5&&Math.abs(t-Math.round(t))>.2);
 if(cfg.drums==='sparse'){
  if(bar%2===0||energy>.58)hit(42,Math.min(3,attacks[0]??0),.21);
  if(energy>.76&&peak)hit(36,2,.28);
 }else{
  hit(36,0,cfg.drums==='soft'?.51:.85,.25);
  if(cfg.drums==='cinematic'||cfg.drums==='charge'){
   if(bar%2||energy>.54)hit(36,2,.84,.3);
   if(cfg.drums==='charge'){
    for(const t of [1,3])hit(38,t,.72);
    if(energy>.42)hit(36,1.5,.64);
    if(energy>.69||peak)hit(36,2.75,.56);
   }
   if(cadence||peak||energy>.8)hit(38,cadence?3:3.5,.47);
  }else{
   const soft=cfg.drums==='soft',swing=cfg.drums==='swing';
   if(!soft&&!swing)hit(36,2,.81,.24);
   if(cfg.drums==='four')for(const t of [1,3])hit(36,t,.88,.24);
   if(soft)hit(38,2,.29);
   else for(const t of [1,3])if(energy>.27||t===1)hit(38,t,swing?.42:.69);
   const division=(energy>.62&&!soft||energy>.79)?.5:energy>.33?1:2;
   for(let i=0;i<4;i+=division){
    const t=i%1&&swing?Math.floor(i)+2/3:i;
    if(cadence&&t>2.5||soft&&i===0||i%1&&rng()>energy+.12)continue;
    if(cfg.drums!=='four'||i%1||division>=1)hit(42,t,(soft?.22:.39)*(i%1?.72:1));
   }
  }
  if(pickup!==undefined&&energy>.32)hit(36,pickup,.51,.17);
  else if(!cadence&&energy>.46&&(peak||bar%2||energy>.65))hit(36,part.upbeat,.49,.2);
  if(cadence&&energy>.52)hit(38,variant%2?2.75:3.25,cfg.drums==='soft'?.24:.41);
 }
 for(const [p,t,v,d] of hits.values())add(3,p,start+t,Math.min(d,4-part.breath-t),v);
}

function createTake(input,rng,variant){
 const base=genreDefinitions[input.genre]||genreDefinitions.pop;
 const cfg=arranger.style(base,input.mood), mood=moodDefinitions[input.mood]||moodDefinitions.calm;
 const total=input.bars*4, output=structuredClone(input.tracks);
 const tonal=input.scale==='custom'?[...new Set(input.selected)].sort((a,b)=>a-b):
  (input.scale==='minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(n=>(n+input.key)%12);
 const pent=(input.scale==='minor'?[0,3,5,7,10]:[0,2,4,7,9]).map(n=>(n+input.key)%12);
 const functional=input.scale!=='custom'&&cfg.chords!=='pentatonic';
 let pool=[...input.selected];
 if(input.rule==='core' && input.scale!=='custom')pool.push(...tonal);
 if(input.genre==='pentatonic'&&pool.some(n=>pent.includes(n)))pool=pool.filter(n=>pent.includes(n));
 const free=i=>canGenerateTrack(input,i);
 function add(i,pitch,start,duration,velocity=1){
  if(total-start<.00001||duration<.00001)return;
  output[i].notes.push({pitch,start:+start.toFixed(6),duration:+Math.min(duration,total-start).toFixed(6),
   velocity:Math.min(1,Math.max(.04,mood.velocity*velocity))});
 }
 output.forEach((track,i)=>{
  if(track.locked)return;
  if(free(i)){track.notes=[];delete track.rowAccidentals}
  if(!input.keepInstruments&&(free(i)||i===0))track.instrument=cfg.palette[i];
 });
 add.strum=output[1].instrument==='guitar-acoustic';
 let authored=output[0].notes.length;
 if(free(0)){
  composeMelody(add,input,cfg,mood,pool,rng);
  authored=0;
  const theme=output[0].notes;
  output[0].notes=arranger.develop(input,theme,4,pool,cfg,mood,variant,rng);
 }else if(input.melodyMode==='develop'&&!output[0].locked){
  const span=Math.ceil(Math.max(input.phraseEnd||0,...output[0].notes.map(n=>n.start+n.duration))/4)*4;
  output[0].notes=arranger.develop(input,output[0].notes,span,pool,cfg,mood,variant,rng);
 }
 // Choose the timing before fitting harmonies or writing the backing.
 if(!output[0].locked){
  if(free(0)||input.melodyMode==='rhythm')arranger.rephrase(input,output[0].notes,cfg,variant,rng);
  else if(input.melodyMode==='develop')arranger.rephrase(input,output[0].notes,cfg,variant,rng,authored);
 }
 const orderedMelody=output[0].notes.slice().sort((a,b)=>a.start-b.start);
 const alteredNotes=new Set();
 if(!free(0)&&functional){
  for(const n of orderedMelody)if(n.duration>=.35&&!tonal.includes(n.pitch%12))alteredNotes.add(n.pitch%12);
 }
 const plans=Array.from({length:input.bars},(_,bar)=>{
  const start=bar*4,part=arranger.form(input,bar,variant);
  const melody=orderedMelody.filter(n=>n.start<start+4&&n.start+n.duration>start);
  const attacks=[...new Set(melody.filter(n=>n.start>=start).map(n=>n.start-start))];
  const degree=arranger.targetDegree(input,cfg,part)%tonal.length;
  return {part,start,melody,attacks,sections:barHarmony(melody,start,tonal,pent,cfg,degree,rng,alteredNotes,functional,part)};
 });
 if(input.harmonyChart?.length===plans.length&&!free(1)){
  plans.forEach((p,i)=>{p.sections=structuredClone(input.harmonyChart[i])});
 }else phraseHarmony(plans,functional,input.loop);
 const chart=[];
 const groove=Math.floor(rng()*4);
 for(const [bar,{start,melody,attacks,sections,part}] of plans.entries()){
  // A shared upbeat ties the bass, kick and comping together across a take.
  part.groove=(groove+(bar%4===2?1:0))%4;
  part.upbeat=cfg.drums==='swing'?[2/3,1+2/3,2+2/3,3+2/3][part.groove]:[.5,1.5,2.5,3.5][part.groove];
  chart.push(sections.map(({root,chord,from,to,pitches})=>({root,chord,from,to,pitches})));
  const next=plans[bar+1]??(input.loop?plans[0]:null);
  if(free(1))addChords(add,cfg,sections,melody,attacks,start,part,rng);
  if(free(2))addBass(add,cfg,sections,next?.sections[0],tonal,start,part);
  if(free(3))addRhythm(add,cfg,attacks,melody,start,part,rng);
 }
 // Performed notes keep authored events and locked voices byte for byte.
 for(const [i,track] of output.entries()){
  if(!free(i)&&!(i===0&&track.notes.length>authored))continue;
  const generated=track.notes.slice(i===0?authored:0).sort((a,b)=>a.start-b.start||a.pitch-b.pitch);
  track.notes=i===0?[...track.notes.slice(0,authored),...generated]:generated;
  if(track.instrument==='drums')continue;
  const wind=/^(flute|dizi|oboe|horn|trumpet)/.test(track.instrument);
  const bowed=/^(violin|viola|cello|erhu)/.test(track.instrument)&&!track.instrument.includes('pizz');
  for(const n of generated){
   const part=plans[Math.floor(n.start/4)].part;
   const strong=n.start%4===0;
   n.velocity=+Math.min(1,n.velocity*(strong?1.06:.97)*(.96+rng()*.08)).toFixed(4);
   if(i===0&&(bowed||wind))n.touch=n.start%4>=3?'tenuto':'legato';
   else if(strong&&i!==1)n.touch='accent';
   else if(i===1&&cfg.chords==='pulse'&&part.energy>.62&&n.start%1)n.touch='staccato';
   if(wind&&i===0)n.duration=Math.min(n.duration,3.8);
   if(i>0&&bowed&&['violin-solo','violin-section','cello-section'].includes(track.instrument)){
    n.articulation=n.duration<.6&&(i===2||input.mood==='standoff')?'pizzicato':'arco';
   }
  }
 }
 return {tracks:output,chart,score:arranger.quality(input,output,chart)};
}

function openingRhythm(track,from=0){
 const notes=track.notes.filter(n=>n.start>=from);
 const bar=Math.floor((notes[0]?.start??0)/4);
 return notes.filter(n=>n.start<(bar+1)*4).map(n=>n.start).join();
}
function arrangeTakes(input,rng=Math.random){
 const variants=[];
 const known=new Set();
 for(let i=0;i<6;i++){
  const take=createTake(input,rng,i);
  // Loudness jitter alone does not make a new arrangement.
  const signature=JSON.stringify(take.tracks.map(t=>t.notes.map(n=>[n.pitch,n.start,n.duration])));
  if(known.has(signature))continue;
  known.add(signature);
  variants.push(take);
 }
 variants.sort((a,b)=>b.score-a.score);
 const best=variants.shift();
 const chosen=[best];
 // Prefer different openings and progressions among similarly ranked takes.
 const fingerprint=t=>t.chart.map(bar=>bar.map(s=>s.root).join('/')).join(' ');
 const heard=new Set([fingerprint(best)]);
 const from=input.mode!=='auto'&&input.melodyMode==='develop'?input.phraseEnd||0:0;
 const rhythm=t=>openingRhythm(t.tracks[0],from);
 const played=new Set([rhythm(best)]);
 while(variants.length&&chosen.length<3){
  const close=variants.filter(t=>t.score>=variants[0].score-1.45);
  const pick=close.find(t=>!played.has(rhythm(t))&&!heard.has(fingerprint(t)))||
   close.find(t=>!played.has(rhythm(t)))||close.find(t=>!heard.has(fingerprint(t)))||close[0];
  const [take]=variants.splice(variants.indexOf(pick),1);
  played.add(rhythm(take));
  heard.add(fingerprint(take));
  chosen.push(take);
 }
 return chosen;
}

// Reject a repeated entrance when alternatives exist. Re-roll the entire seed
// so pinning the accepted seed will reproduce the same A/B/C ranking.
function pickArrangement(input,previous,seed,makeRng,nextSeed){
 const roll=s=>({seed:s,list:arrangeTakes(input,makeRng(s))});
 if(!nextSeed)return roll(seed);
 const changeTune=!input.tracks[0].locked&&(input.mode==='auto'||['develop','rhythm'].includes(input.melodyMode));
 const from=input.mode!=='auto'&&input.melodyMode==='develop'?input.phraseEnd||0:0;
 const opening=openingRhythm(previous[0],from);
 const signature=tracks=>JSON.stringify((changeTune?tracks.slice(0,1):tracks.slice(1))
  .map(t=>t.notes.map(n=>[n.pitch,n.start,n.duration])));
 const prior=signature(previous);
 let fallback;
 for(let i=0;i<5;i++){
  seed=nextSeed(seed);
  const take=roll(seed),tracks=take.list[0].tracks;
  if(signature(tracks)===prior){fallback??=take;continue}
  if(!changeTune||openingRhythm(tracks[0],from)!==opening)return take;
  fallback=take;
 }
 return fallback;
}

function generateGenre(input,rng=Math.random,chart=[]){
 const [best]=arrangeTakes(input,rng);
 chart.push(...best.chart);
 return best.tracks;
}

function triadName(section) {
 const root=section.root, ints=section.chord.map(p=>(p-root+12)%12);
 if(ints.length===1)return ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][root];
 if(!ints.some(n=>n===3||n===4||n===5)&&ints.length>1&&(!ints.includes(7)||ints.includes(9))){
  return ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][root]+' (no3)';
 }
 const third=ints.includes(3)?'m':ints.includes(4)?'':ints.includes(5)?'sus4':ints.includes(2)?'sus2':'5';
 return ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][root]+
   (ints.includes(6)&&third==='m'?'dim':third)+(ints.includes(11)?'maj7':ints.includes(10)?'7':'');
}

// The selected bar is the editing boundary. A correction never re-rolls other
// bars, manually placed notes elsewhere, drums, or the leading melody.
function resolveSection(options, start, end, previous, melody) {
 const pitches=voiceChord(options.chord,previous,Math.max(49,Math.min(77,...melody.map(n=>n.pitch))-3));
 return {...options,from:start,to:end,pitches};
}
function writeHarmony(input,barIndex,section,following,tonal) {
 const cfg=arranger.style(genreDefinitions[input.genre],input.mood), start=barIndex*4;
 const part=arranger.form(input,barIndex,0);
 const melody=input.tracks[0].notes.filter(n=>n.start<start+4 && n.start+n.duration>start).sort((a,b)=>a.start-b.start);
 const attacks=melody.filter(n=>n.start>=start).map(n=>n.start-start);
 const begin=start+section.from,end=start+section.to;
 const result=structuredClone(input.tracks);
 for(const index of [1,2]) {
  const track=result[index];
  if(track.locked)continue;
  track.notes=track.notes.filter(n=>n.start<begin||n.start>=end).map(n=>
   n.start<begin && n.start+n.duration>begin ? {...n,duration:begin-n.start}:n);
 }
 const add=(i,pitch,t,d,v)=>{
  if(result[i].locked||t>=end||d<=0)return;
  result[i].notes.push({pitch,start:t,duration:Math.min(end-t,d),velocity:Math.min(1,v*moodDefinitions[input.mood].velocity)});
 };
 add.strum=result[1].instrument==='guitar-acoustic';
 addChords(add,cfg,[section],melody,attacks,start,part,()=>.5);
 addBass(add,cfg,[section],following,tonal,start,part);
 for(const i of [1,2]){
  if(result[i].locked)continue;
  const notes=result[i].notes;
  const changed=notes.filter(n=>n.start>=begin&&n.start<end).sort((a,b)=>a.start-b.start);
  result[i].notes=[...notes.filter(n=>n.start<begin),...changed,...notes.filter(n=>n.start>=end)];
 }
 return result;
}

if(typeof module!=='undefined')module.exports={genreDefinitions,moodDefinitions,generateGenre,arrangeTakes,pickArrangement,writeHarmony,resolveSection,triadName};

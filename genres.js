// Rule-based sketches of musical directions, not trained style imitation.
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
function canGenerateTrack(input, index) {
 return !input.tracks[index].locked && (index !== 0 || input.mode === 'auto');
}

function composeMelody(add, input, cfg, mood, pool, rng) {
 const pitches = [...new Set(pool)].map(p => 60+input.key+((p-input.key+12)%12)+mood.register).sort((a,b) => a-b);
 const tonic = pitches[0];
 const pick = values => values[Math.floor(rng()*values.length)];
 const direction = rng()<.5 ? -1 : 1;
 const anchor = Math.min(pitches.length-1, 2);
 const degree = n => Math.max(0,Math.min(pitches.length-1,n));
 const motif = [anchor,degree(anchor+direction),degree(anchor+2*direction),degree(anchor-direction)];
 const lengthPattern = Array.from({length:4},() => Math.min(2,pick(cfg.durations)));
 const density = Math.max(.25,Math.min(1,input.density/100+.25));
 const rest = Math.max(0,Math.min(.66,input.rests/100+cfg.rest+mood.rest));
 for (let bar=0;bar<input.bars;bar++) {
  const closing = bar%4 === 3 || bar === input.bars-1;
  const answer = bar%2 === 1;
  const limit = closing ? 2 : 4;
  for (let t=0,i=0;t<limit;i++) {
   const index = i%4;
   const shape = answer && index >= 2 ? 3-index : index;
   const duration = Math.min(limit-t,lengthPattern[index]);
   const pitch = pitches[degree(motif[shape]+(bar%4===2 ? direction : 0))];
   if (i===0 || (rng()>=rest && rng()<density)) {
    add(0,pitch,bar*4+t,duration*cfg.gate,i===0 ? 1.02 : .82+rng()*.16);
   }
   t+=duration;
  }
  if (closing) {
   const last = bar*4+2;
   if (pitches.length>1) add(0,pitches[1],last,.45*cfg.gate,.78);
   add(0,tonic,last+.5,1.18*cfg.gate,.91);
  }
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
   const weight = Math.min(2.5, overlap) * (strongBeat ? 1.35 : 1);
   if (candidate.chord.includes(pitch)) {
    fit += weight * (pitch === candidate.root ? 1.18 : 1);
   } else {
    const rub = candidate.chord.some(tone => [1,11].includes((pitch - tone + 12) % 12));
    fit -= weight * (rub ? .7 : .35);
   }
  }
  return {...candidate, fit, score:fit+candidate.preference};
 });
}

function barHarmony(notes, start, tonal, pent, cfg, degree, rng, alteredNotes) {
 const makeSlot = (from,to,candidates) => ({from,to,choices:scoreHarmonies(notes,start+from,start+to,candidates)});
 const best = ({choices}) => choices.reduce((a,b) => a.score >= b.score ? a : b);
 const candidates = tonal.map((root, d) => {
  let chord = [root, tonal[(d+2) % tonal.length], tonal[(d+4) % tonal.length]];
  if (cfg.chords === 'jazz') chord.push(tonal[(d+6) % tonal.length]);
  if (cfg.chords === 'pentatonic') chord = [root, ...pent.filter(p => p !== root && tonal.includes(p)).slice(0,2)];
  return {root, degree:d, chord:[...new Set(chord)], preference:(d === degree ? .14 : 0)+rng()*.13};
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
 const whole = makeSlot(0,4,candidates);
 if (notes.length > 1) {
  const left = makeSlot(0,2,candidates);
  const right = makeSlot(2,4,candidates);
  if (best(left).root !== best(right).root && best(left).fit > .75 && best(right).fit > .75 &&
      best(left).fit+best(right).fit-best(whole).fit > .75) {
   return [left,right];
  }
 }
 return [whole];
}

function harmonicTransition(previous, next, functional, phraseEnd) {
 if (previous.root === next.root) return phraseEnd ? -.20 : .01;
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
     const carry = hasMelody && slot.empty && previous.choice.root === choice.root ? .42 : 0;
     const score = previous.score+choice.score+carry+harmonicTransition(previous.choice,choice,functional,newPhrase);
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
  if (sounded && note.start-position >= 1.25) return {from:position,to:note.start};
  sounded = true;
  position=Math.max(position,note.start+note.duration);
 }
 if (sounded && to-position >= 1.25) return {from:position,to};
 return null;
}

function addChords(add, cfg, sections, melody, starts, start, bar, bars, rng) {
 for (const {pitches, from, to} of sections) {
  const play = (pitch, t, duration, velocity) => add(1,pitch,start+t,Math.min(to-t,duration),velocity);
  const rest = melodyRest(melody,start+from,start+to);
  const answer = rest ? {from:rest.from-start+.25,to:rest.to-start-.14} : null;
  if (cfg.chords === 'pad' || cfg.chords === 'swell') {
   const velocity = cfg.chords === 'swell' ? .5+bar/bars*.4 : .65;
   pitches.forEach(p => play(p,from,(answer?.from ?? to)-from-.08,velocity));
   if (answer) play(pitches.at(-1),answer.from,(answer.to-answer.from)*.75,velocity*.61);
   continue;
  }
  const pickup = starts.find(t => t > from+.45 && t < from+1.2);
  if (cfg.chords === 'arpeggio' || cfg.chords === 'pentatonic') {
   const offsets = cfg.chords === 'arpeggio' ? [0,.5,1,1.5,2,2.5,3,3.5] : [0,1.5,2.5,3.5];
   for (const [i,t] of offsets.filter(t => from+t < to).entries()) {
    if (answer && from+t >= answer.from-.35 && from+t < answer.to) continue;
    const pitch = cfg.chords === 'arpeggio' ? pitches[i % pitches.length] : pitches[Math.floor(rng()*pitches.length)];
    play(pitch,from+t,.64,.72);
   }
  } else {
   const rhythm = cfg.chords === 'offbeat' ? [.5,1.5,2.5,3.5] :
    cfg.chords === 'jazz' ? [0,1+2/3,2.5,3+2/3] : [0,1.5,2,3.5];
   const hits = rhythm.filter(t => t >= from && t < to);
   if (from > 0 && !hits.includes(from)) hits.unshift(from);
   if (pickup !== undefined && !hits.some(t => Math.abs(t-pickup) < .25)) hits.push(pickup);
   for (const t of hits.sort((a,b) => a-b)) {
    if (answer && t >= answer.from-.35 && t < answer.to) continue;
    pitches.forEach(p => play(p,t,cfg.chords === 'jazz' ? .3 : .4,t === from ? .71 : .58));
   }
  }
  if (answer) {
   const first = rng() < .5 ? 0 : pitches.length-1;
   const shape = [first,Math.floor(pitches.length/2),pitches.length-1-first];
   const span = answer.to-answer.from;
   const spacing = Math.min(.51,span/3);
   shape.forEach((index,i) => play(pitches[index],answer.from+i*spacing,spacing*.80,.57+i*.05));
  }
 }
}

function addBass(add, cfg, sections, following, tonal, start) {
 for (const [i,section] of sections.entries()) {
  const next = sections[i+1] || following;
  const walking = !['pad','swell'].includes(cfg.chords) && next && next.root !== section.root;
  const steps = [...new Set([section.from,...cfg.bass.filter(t => t >= section.from && t < section.to)])].sort((a,b) => a-b);
  const approachAt = section.to-.5;
  if (walking && !steps.includes(approachAt)) steps.push(approachAt);
  for (const t of steps) {
   const root = 36+section.root;
   let pitch = root;
   const approach = walking && t === approachAt;
   if (approach) {
    const target = 36+next.root;
    const direction = Math.sign(target-root);
    const neighbors = [target-direction,target-2*direction,target+direction,target+2*direction];
    pitch = neighbors.find(n => tonal.includes((n+12) % 12)) ?? root;
   } else if (t !== section.from && section.chord.length > 1) {
    const fifth = section.chord.find(n => (n-section.root+12) % 12 === 7);
    if (fifth !== undefined && (cfg.drums === 'swing' || steps.length > 2 && t-section.from >= 1.4)) {
     const upper = root+7;
     pitch = upper > 48 ? upper-12 : upper;
    }
   }
   const nextStep = Math.min(section.to,...steps.filter(step => step > t));
   const duration = Math.min(nextStep-t,approach ? .39 : (cfg.drums === 'swing' ? .8 : 1.6*cfg.gate));
   add(2,pitch,start+t,duration,t === section.from ? 1 : approach ? .65 : .81);
  }
 }
}
function generateGenre(input,rng=Math.random){const cfg=genreDefinitions[input.genre]||genreDefinitions.pop,mood=moodDefinitions[input.mood]||moodDefinitions.calm,total=input.bars*4,output=structuredClone(input.tracks),tonal=input.scale==='custom'?[...input.selected].sort((a,b)=>a-b):(input.scale==='minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).map(n=>(n+input.key)%12),pent=(input.scale==='minor'?[0,3,5,7,10]:[0,2,4,7,9]).map(n=>(n+input.key)%12);
 let pool=[...input.selected];if(input.rule==='core'&&input.scale!=='custom')pool.push(...input.selected,...tonal);if(input.genre==='pentatonic'){let subset=pool.filter(p=>pent.includes(p));if(subset.length)pool=subset}
 const free=i=>canGenerateTrack(input,i),add=(i,pitch,start,duration,velocity=1)=>{if(total-start<.00001||duration<.00001)return;output[i].notes.push({pitch,start:+start.toFixed(6),duration:+Math.min(duration,total-start).toFixed(6),velocity:Math.min(1,Math.max(.12,mood.velocity*velocity))})};
 output.forEach((track,i)=>{if(free(i)){track.notes=[];delete track.rowAccidentals;if(!input.keepInstruments)track.instrument=cfg.palette[i]}});
 if (free(0)) composeMelody(add,input,cfg,mood,pool,rng);
 const orderedMelody = output[0].notes.slice().sort((a,b) => a.start-b.start);
 const alteredNotes = new Set();
 if (!free(0) && input.scale !== 'custom' && cfg.chords !== 'pentatonic') {
  orderedMelody.filter(n => n.duration >= .35).forEach(n => {
   const pitch = n.pitch%12;
   if (!tonal.includes(pitch)) alteredNotes.add(pitch);
  });
 }
 const plans = Array.from({length:input.bars},(_,bar) => {
  const start = bar*4;
  const melody = orderedMelody.filter(n => n.start < start+4 && n.start+n.duration > start);
  const attacks = [...new Set(melody.filter(n => n.start >= start).map(n => n.start-start))];
  const degree = cfg.progression[bar % cfg.progression.length] % tonal.length;
  return {start,melody,attacks,sections:barHarmony(melody,start,tonal,pent,cfg,degree,rng,alteredNotes)};
 });
 phraseHarmony(plans,input.scale !== 'custom' && cfg.chords !== 'pentatonic',input.loop);
 for (const [bar,{start,melody,attacks,sections}] of plans.entries()) {
  if (free(1)) addChords(add,cfg,sections,melody,attacks,start,bar,input.bars,rng);
  if (free(2)) {
   const nextPlan = plans[bar+1] ?? (input.loop ? plans[0] : null);
   addBass(add,cfg,sections,nextPlan?.sections[0],tonal,start);
  }
  if (free(3)) {
   const hit = (p,t,v=.7,d=.12) => {
    const accentsMelody = attacks.some(onset => Math.abs(onset-t) < .13);
    const duringMelody = melody.some(n => n.start <= start+t && n.start+n.duration > start+t);
    const weight = accentsMelody ? 1.16 : duringMelody ? .96 : .74;
    add(3,p,start+t,d,v*weight*(.9+rng()*.2));
   };
   switch (cfg.drums) {
    case 'sparse':
     if (bar % 2 === 0) hit(42,attacks[0] ?? 0,.22);
     break;
    case 'soft':
     hit(36,0,.5,.25);
     hit(38,2,.3);
     for (let t=0;t<4;t++) hit(42,t,.22);
     break;
    case 'four':
     for (let t=0;t<4;t++) {
      hit(36,t,1,.25);
      hit(42,t+.5,.55);
      if (t % 2 === 1) hit(38,t,.7);
     }
     break;
    case 'swing':
     for (let t=0;t<4;t++) {
      hit(42,t,.42);
      hit(42,t+2/3,.24);
      if (t === 1 || t === 3) hit(38,t,.4);
     }
     hit(36,0,.6,.25);
     break;
    case 'cinematic':
     hit(36,0,.7,.3);
     if (bar % 2 === 1) {
      hit(36,2,.85,.3);
      hit(38,3.5,.35);
     }
     break;
    default: {
     for (let t=0;t<4;t+=.5) hit(42,t,t % 1 ? .3 : .5);
     [0,2].forEach(t => hit(36,t,.9,.25));
     [1,3].forEach(t => hit(38,t,.75));
     const pickup = attacks.find(t => t > .30 && t < 1.75 && Math.abs(t-Math.round(t)) > .23);
     if (pickup !== undefined) hit(36,pickup,.52,.18);
    }
   }
  }
 }
 return output;
}
if(typeof module!=='undefined')module.exports={genreDefinitions,moodDefinitions,generateGenre};

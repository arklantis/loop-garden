const bowedPairs={'violin-solo':'violin-pizz','violin-section':'violin-section-pizz','cello-section':'cello-pizz'};
function articulationInstrument(instrument,articulation){if(articulation==='pizzicato')return bowedPairs[instrument]||instrument;if(articulation==='arco')return Object.keys(bowedPairs).find(k=>bowedPairs[k]===instrument)||instrument;return instrument}
const openGuitarVoicings={C:[48,52,55,60,64],G:[43,47,50,55,59,67],D:[50,57,62,66],A:[45,52,57,61,64],E:[40,47,52,56,59,64],Am:[45,52,57,60,64],Em:[40,47,52,55,59,64],Dm:[50,57,62,65]};
function guitarChord(symbol){const match=/^([A-G])([#b]?)(maj7|m7|m|7)?$/.exec(symbol);if(!match)throw Error('無法辨識和弦：'+symbol+'。例：C Am F G Dm G7 Cmaj7');if(openGuitarVoicings[symbol])return [...openGuitarVoicings[symbol]];const root=({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[match[1]]+(match[2]==='#'?1:match[2]==='b'?-1:0)+12)%12,fret=(root-4+12)%12,quality=match[3]||'',voices=quality==='m'?[40,47,52,55,59,64]:quality==='7'?[40,47,50,56,59,64]:quality==='maj7'?[40,47,51,56,59,64]:quality==='m7'?[40,47,50,55,59,64]:[40,47,52,56,59,64];return voices.map(n=>n+fret)}
function guitarProgression(symbols,bars,pattern){const notes=[];for(let bar=0;bar<bars;bar++){const pitches=guitarChord(symbols[bar%symbols.length]);if(pattern==='arpeggio'){const order=[0,2,3,4,Math.min(5,pitches.length-1),4,3,2];order.forEach((s,i)=>notes.push({pitch:pitches[Math.min(s,pitches.length-1)],start:bar*4+i*.5,duration:Math.min(.75,bars*4-(bar*4+i*.5)),velocity:.75}))}else{[0,2].forEach((beat,attack)=>{const reversed=pattern==='up'||(pattern==='alternate'&&attack%2===1),strings=reversed?[...pitches].reverse():pitches;strings.forEach((pitch,i)=>notes.push({pitch,start:bar*4+beat+i*.04,duration:Math.min(1.7,4-beat-i*.04),velocity:.8-i*.035}))})}}return notes}
if(typeof module!=='undefined')module.exports={guitarChord,guitarProgression,articulationInstrument};
// Keep note data and playback articulation separate. Long/short phrasing
// should never shift following notes or change the score's beat positions.
const touches = ['normal','legato','staccato','accent','tenuto'];
function performedNotes(track, endBeat) {
 const sorted = track.notes.slice().sort((a,b)=>a.start-b.start);
 return sorted.map((n,i) => {
  let duration=n.duration, velocity=n.velocity;
  const inst=articulationInstrument(track.instrument,n.articulation);
  const longTone=/^(violin|viola|cello|horn|oboe|trumpet|flute|vowel|dizi|erhu|synth)/.test(inst) && !inst.includes('pizz');
  const next=sorted[i+1], gap=next && next.start-n.start;
  const joined=n.touch==='legato' && gap>0 && gap-duration<=Math.min(.22,duration*.36)
   && sorted[i-1]?.start!==n.start && sorted[i+2]?.start!==next.start && next.pitch!==n.pitch;
  if(joined) duration=gap+(longTone?.05:0);
  if(n.touch==='staccato') duration=Math.max(.04,Math.min(.32,duration*.48));
  if(n.touch==='accent') velocity*=1.25;
  if(n.touch==='tenuto') duration*=1.06;
  return {...n, duration:Math.min(duration,endBeat-n.start), velocity:Math.min(1,velocity),
   swell:longTone && duration>=1.25 && n.touch!=='accent'};
 });
}
function playPart(ac,bus,track,start,sec,endBeat,live=false,offset=0,balance) {
 for(const n of performedNotes(track,endBeat)) {
  const missed=Math.max(0,offset-n.start);
  if(missed>=n.duration||missed>0&&track.instrument==='drums')continue;
  sound(ac,bus,track.instrument,n.pitch,start+(n.start+missed)*sec,(n.duration-missed)*sec,
        n.velocity,live,track.ensemble||1,n.articulation,n.swell,balance);
 }
}
function repeatMotif(source,span,total){
 if(!source.length || span<=0 || span>=total) return structuredClone(source);
 const notes=[];
 for(let offset=0;offset<total;offset+=span) {
  for(const n of source) {
   const start=offset+n.start;
   if(start<total)notes.push({...n,start,duration:Math.min(n.duration,total-start)});
  }
 }
 return notes;
}

if(typeof module!=='undefined')Object.assign(module.exports,{performedNotes,repeatMotif});

async function previewWrittenNote(track,note){
 try{
  await initAudio([articulationInstrument(track.instrument,note.articulation)]);
  const performed=performedNotes(track,beats()).find(n=>n.pitch===note.pitch&&n.start===note.start);
  if(!performed)return;
  sound(ctx,ctx.destination,track.instrument,note.pitch,ctx.currentTime+.01,
   Math.min(2,performed.duration*60/+$('bpm').value),performed.velocity*track.volume,true,
   track.ensemble||1,note.articulation,performed.swell);
 }catch(error){status(error.message)}
}

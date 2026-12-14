const {test} = require('node:test');
const assert = require('node:assert/strict');
const {genreDefinitions, generateGenre, arrangeTakes, pickArrangement, writeHarmony, resolveSection, triadName} = require('../genres.js');
const {seededRandom} = require('../performance.js');
const {repeatMotif,performedNotes,articulationInstrument} = require('../articulation.js');

function phrase(pitches=[60,64,67],bars=4) {
 const notes=pitches.map((pitch,start)=>({pitch,start,duration:1,velocity:.8}));
 return {
  bars,key:0,scale:'major',genre:'pop',mood:'calm',mode:'manual',loop:true,
  density:65,rests:20,rule:'strict',selected:[0,2,4,5,7,9,11],keepInstruments:true,
  tracks:['piano','guitar-acoustic','bass-electric','drums'].map((instrument,i)=>({
   instrument,notes:i===0?repeatMotif(notes,4,bars*4):[],locked:false,volume:.5
  }))
 };
}
function arrange(input){
 const chart=[];
 const tracks=generateGenre(input,seededRandom(31415),chart);
 return {tracks,chart};
}

test('short phrase fills the loop while preserving note order, pitch and intentional rests',()=>{
 const p=phrase();
 const {tracks,chart}=arrange(p);
 assert.deepEqual(tracks[0],p.tracks[0]);
 assert.deepEqual(tracks[0].notes.map(n=>n.start),[0,1,2,4,5,6,8,9,10,12,13,14]);
 assert.ok(new Set(chart.flat().map(triadName)).size>1);
 assert.deepEqual(arrange(p),{tracks,chart});
 assert.notDeepEqual(chart,arrange(phrase([62,65,69])).chart);
 assert.notDeepEqual(tracks[2],arrange(phrase([62,65,69])).tracks[2]);
});
test('all styles produce playable, bounded notes and respect locks',()=>{
 for(const genre of Object.keys(genreDefinitions)){
  for(const bars of [2,4,8])for(const scale of ['major','minor','custom']){
   const input={...phrase([60,67,65,62],bars),genre,scale,selected:[0,2,5,7]};
   const {tracks}=arrange(input);
   for(const t of tracks){
    assert(t.notes.length>0,genre);
    for(const n of t.notes){
     assert(Number.isInteger(n.pitch)&&n.pitch>=24&&n.pitch<=108);
     assert(n.velocity>0&&n.velocity<=1);
     assert(n.duration>0&&n.start>=0&&n.start+n.duration<=bars*4+.00001);
    }
   }
   input.tracks[1]={...tracks[1],locked:true};
   assert.deepEqual(arrange(input).tracks[1],input.tracks[1]);
  }
 }
});
test('a chord change is local, including strum order, and can guide a new bass line',()=>{
 const p=phrase(),{tracks,chart}=arrange(p);
 const next=resolveSection({root:2,chord:[2,5,9]},0,4,undefined,tracks[0].notes);
 const corrected=writeHarmony({...p,tracks},0,next,chart[1][0],p.selected);
 for(const i of [0,3])assert.deepEqual(corrected[i],tracks[i]);
 for(const i of [1,2]){
  const later=t=>t.notes.filter(n=>n.start>=4);
  assert.deepEqual(later(corrected[i]),later(tracks[i]));
  assert.notDeepEqual(corrected[i],tracks[i]);
 }
 chart[0]=[next];
 corrected[1].locked=true;
 const regen=arrange({...p,tracks:corrected,harmonyChart:chart});
 assert.equal(regen.tracks[2].notes[0].pitch%12,2);
 assert.deepEqual(regen.tracks[1],corrected[1]);
});
test('articulation changes the performance, not the saved score',()=>{
 const t=phrase().tracks[0];
 t.instrument='violin-solo';
 ['legato','accent','staccato'].forEach((touch,i)=>t.notes[i].touch=touch);
 const original=structuredClone(t);
 const [a,b,c]=performedNotes(t,16);
 assert(a.duration>1&&b.velocity>.8&&c.duration<.5);
 assert.equal(articulationInstrument(t.instrument,'pizzicato'),'violin-pizz');
 assert.deepEqual(t,original);
});

const {scenes,suggestedKey}=require('../arrangement.js');
function develop(pitches=[60,64,67],bars=8) {
 const p=phrase(pitches,bars);
 p.tracks[0].notes=p.tracks[0].notes.slice(0,pitches.length);
 return {...p,melodyMode:'develop',phraseEnd:4};
}
const notesOnly=t=>t.notes.map(n=>[n.pitch,n.start,n.duration]);

test('six candidates yield distinct, reproducible takes with a verbatim opening',()=>{
 const p=develop(),original=structuredClone(p);
 p.tracks[0].notes[1].touch='accent';
 const list=arrangeTakes(p,seededRandom(97));
 assert.equal(list.length,3);
 assert.deepEqual(list,arrangeTakes(p,seededRandom(97)));
 assert.equal(new Set(list.map(t=>JSON.stringify(t.tracks.map(notesOnly)))).size,3);
 assert.ok(list.every(t=>t.score<=list[0].score));
 for(const {tracks} of list){
  const tune=tracks[0].notes;
  assert.deepEqual(tune.filter(n=>n.start<4),p.tracks[0].notes);
  assert(tune.some(n=>n.start>=28));
  assert(tune.some(n=>![60,64,67].includes(n.pitch)));
  assert(Math.abs(tune.at(-1).pitch-60)<=2);
 }
 delete p.tracks[0].notes[1].touch;
 assert.deepEqual(p,original);
});
test('a polyphonic phrase with rests stays intact, including a silent authored bar',()=>{
 const p=develop();
 p.tracks[0].notes[1].start=0;
 p.tracks[0].notes[2].start=2.33;
 p.phraseEnd=8;
 const out=arrange(p);
 assert.deepEqual(out.tracks[0].notes.filter(n=>n.start<8),p.tracks[0].notes);
 assert.ok(out.tracks[0].notes.some(n=>n.start===8));
 p.tracks[0].locked=true;
 p.keepInstruments=false;
 p.mood='battle';
 assert.deepEqual(arrange(p).tracks[0],p.tracks[0]);
});
test('eight bars can leave the two-chord rut and respond to an entirely different theme',()=>{
 for(const genre of ['pop','ballad','ambient','electronic','orchestral']){
  const p={...phrase([60,64,67],8),genre};
  const {chart,tracks}=arrange(p);
  assert(new Set(chart.flat().map(s=>s.root)).size>=3,genre);
  assert.deepEqual(tracks[0],p.tracks[0]);
  const other=arrange({...phrase([62,65,69],8),genre});
  assert.notDeepEqual(other.chart,chart);
  assert.notDeepEqual(notesOnly(other.tracks[2]),notesOnly(tracks[2]));
 }
});
test('manual mode density and rests change actual backing notes without moving the lead',()=>{
 const p=phrase([60,64,67],8);
 for(const genre of Object.keys(genreDefinitions)){
  const output=(density,rests)=>arrange({...p,genre,density,rests}).tracks;
  const dense=output(95,0),sparse=output(20,0),space=output(95,65);
  const count=tracks=>tracks.slice(1).reduce((sum,t)=>sum+t.notes.length,0);
  assert(count(dense)>count(sparse),genre+' density');
  assert(count(dense)>count(space),genre+' rests');
  for(const tracks of [dense,sparse,space])assert.deepEqual(tracks[0],p.tracks[0]);
 }
});
test('scene arrangements change orchestration, rhythm and bass at constant tempo',()=>{
 const p=phrase([60,64,67],8);
 const signatures=new Set();
 for(const mood of Object.keys(scenes)){
  const {tracks}=arrange({...p,mood,keepInstruments:false});
  assert.deepEqual(tracks.map(t=>t.instrument),scenes[mood].palette);
  assert.deepEqual(tracks[0].notes,p.tracks[0].notes);
  signatures.add(JSON.stringify(tracks.slice(1).map(notesOnly)));
 }
 assert.equal(signatures.size,5);
 const gentle=arrange({...p,mood:'chapel'}),battle=arrange({...p,mood:'battle'});
 assert(gentle.tracks[3].notes.length<battle.tracks[3].notes.length);
});
test('strict selected pitches, irregular sources and tiny custom scales remain playable',()=>{
 for(const bars of [2,4,8])for(const selected of [[0],[0,3],[0,3,7,10]]){
  for(const mode of ['auto','manual']){
   const p={...develop([60],bars),mode,selected,scale:'custom',genre:'pentatonic'};
   for(const {tracks,chart} of arrangeTakes(p,seededRandom(31415))){
    assert.equal(chart.length,bars);
    for(const [index,t] of tracks.entries()){
     for(const n of t.notes){
      assert(Number.isInteger(n.pitch)&&n.pitch>=24&&n.pitch<=108);
      assert(n.start>=0&&n.duration>0&&n.start+n.duration<=bars*4+.00001);
      if(index!==3)assert(selected.includes(n.pitch%12));
     }
    }
   }
  }
 }
});
test('key hints need supporting notes and never retune a compatible or custom phrase',()=>{
 const notes=develop([62,66,69]).tracks[0].notes;
 const guess=suggestedKey(notes,0,'major');
 assert.equal(guess.key,2);
 assert.equal(guess.scale,'major');
 assert.equal(suggestedKey(notes.slice(0,2),0,'major'),null);
 assert.equal(suggestedKey(notes,2,'major'),null);
 assert.equal(suggestedKey(notes,0,'custom'),null);
});

test('repeated generations keep the notes, rewrite the rhythm and re-score the backing',()=>{
 const p={...phrase([60,60,67],8),melodyMode:'rhythm'};
 const original=structuredClone(p);
 const signatures=p.tracks.map(()=>new Set());
 let previous=p.tracks,seed=31415;
 for(let i=0;i<10;i++){
  const roll=pickArrangement(p,previous,seed,seededRandom,s=>s+1);
  const {tracks}=roll.list[0];
  assert.notEqual(roll.seed,seed);
  assert.deepEqual(roll,pickArrangement(p,previous,roll.seed,seededRandom,null));
  for(const take of roll.list){
   assert.deepEqual(take.tracks[0].notes.map(n=>n.pitch),original.tracks[0].notes.map(n=>n.pitch));
  }
  assert.notDeepEqual(tracks[0].notes.map(n=>n.start),previous[0].notes.map(n=>n.start));
  for(const [index,t] of tracks.entries())signatures[index].add(JSON.stringify(notesOnly(t)));
  previous=tracks;
  seed=roll.seed;
 }
 assert(signatures.every(s=>s.size>=5));
 assert.deepEqual(p,original);
});

test('retiming keeps chord attacks together, avoids silent bars and respects all locks',()=>{
 const p={...phrase([64,60,67],4),melodyMode:'rhythm'};
 const lead=p.tracks[0];
 lead.notes=lead.notes.filter(n=>n.start<4||n.start>=8);
 lead.notes[1].start=0;
 lead.notes[1].touch='tenuto';
 p.tracks[2].locked=true;
 for(const {tracks} of arrangeTakes(p,seededRandom(711))){
  const notes=tracks[0].notes;
  assert.equal(notes[1].start,notes[0].start);
  assert.equal(notes[1].touch,'tenuto');
  assert(notes.every(n=>n.start<4||n.start>=8));
  assert.deepEqual(tracks[2],p.tracks[2]);
 }
 lead.locked=true;
 const a=arrange(p);
 assert.deepEqual(a.tracks[0],lead);
 const b=pickArrangement(p,a.tracks,31415,seededRandom,s=>s+1).list[0];
 assert.deepEqual(b.tracks[0],lead);
 assert.notDeepEqual(b.tracks.slice(1).map(notesOnly),a.tracks.slice(1).map(notesOnly));
});

test('a single pitch and dense phrases can change time without losing notes or overrunning the loop',()=>{
 for(const genre of ['jazz','pop','ambient'])for(const count of [1,5,8,19]){
  const p={...phrase([60],2),genre,melodyMode:'rhythm'};
  p.tracks[0].notes=Array.from({length:count},(_,i)=>({pitch:60,start:i*4/count,duration:2/count,velocity:.75}));
  const takes=arrangeTakes(p,seededRandom(88));
  assert(new Set(takes.map(t=>JSON.stringify(notesOnly(t.tracks[0])))).size>1);
  for(const t of takes){
   const notes=t.tracks[0].notes;
   assert.equal(notes.length,count);
   notes.forEach((n,i)=>{
    assert.equal(n.pitch,60);
    assert(n.start>=0&&n.duration>0&&n.start+n.duration<=(notes[i+1]?.start??4)+.00001);
   });
  }
 }
});

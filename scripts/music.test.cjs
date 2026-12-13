const {test} = require('node:test');
const assert = require('node:assert/strict');
const {genreDefinitions, generateGenre, writeHarmony, resolveSection, triadName} = require('../genres.js');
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

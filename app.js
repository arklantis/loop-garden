// Throwaway prototype: compare three layouts while exercising the same music state.
const $=id=>document.getElementById(id), names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10];
const instruments={piano:'鋼琴', 'guitar-acoustic':'木吉他',violin:'小提琴',flute:'長笛',trumpet:'小號','bass-electric':'電貝斯','violin-pizz':'小提琴 · 獨奏撥弦（取樣）','violin-section-pizz':'小提琴 · 群奏撥弦（取樣）','cello-pizz':'大提琴 · 群奏撥弦（取樣）','violin-solo':'小提琴 · 獨奏（取樣）','violin-section':'小提琴 · 群奏（取樣）','viola-section':'中提琴 · 群奏（取樣）','cello-section':'大提琴 · 群奏（取樣）',horn:'法國號 · 獨奏（取樣）',oboe:'雙簧管 · 獨奏（取樣）',harp:'豎琴（取樣）',erhu:'二胡（合成近似）',pipa:'琵琶（合成近似）',guzheng:'古箏（合成近似）',dizi:'竹笛（合成近似）','synth-sine':'正弦波合成器','synth-triangle':'三角波合成器','synth-sawtooth':'鋸齒波合成器','synth-square':'方波合成器',vowel:'合成母音',drums:'合成鼓'};
const samples={piano:{48:'C3',60:'C4',72:'C5'},'guitar-acoustic':{48:'C3',60:'C4'},violin:{60:'C4',72:'C5'},flute:{60:'C4',72:'C5'},trumpet:{60:'C4',65:'F4'},'bass-electric':{40:'E2',52:'E3'}};
Object.assign(samples,{"violin-solo": {"60": "LLVln_ArcoVib_C4_f.wav", "72": "LLVln_ArcoVib_C5_f.wav"}, "violin-section": {"72": "VlnEns_susVib_C4_v2.wav", "79": "VlnEns_susVib_G4_v2.wav", "55": "VlnEns_susVib_G2_v2.wav", "62": "VlnEns_susVib_D3_v2.wav"}, "viola-section": {"72": "ViolaEns_susvib_C4_v2_1.wav", "79": "ViolaEns_susvib_G4_v2_1.wav", "48": "ViolaEns_susvib_C2_v2_1.wav", "62": "ViolaEns_susvib_D3_v2_1.wav"}, "cello-section": {"60": "susvib_C3_v3_1.wav", "67": "susvib_G3_v3_1.wav", "43": "susvib_G1_v3_1.wav", "50": "susvib_D2_v3_1.wav"}, "horn": {"60": "MOHorn_sus_C3_v2_1.wav", "74": "MOHorn_sus_D4_v1_1.wav"}, "oboe": {"74": "Oboe_Sus_D4_v3_Main.wav", "77": "Oboe_Sus_F4_v3_Main.wav", "62": "Oboe_Sus_D3_v3_Main.wav"}, "harp": {"48": "KSHarp_C3_mf.wav", "72": "KSHarp_C5_mf.wav"}});

Object.assign(samples,{"violin-pizz": {"60": "LLVln_Pizz_C4_f_RR1.wav", "72": "LLVln_Pizz_C5_f_RR1.wav"}, "violin-section-pizz": {"72": "VlnEns_Pizz_C4_v1_rr1.wav", "55": "VlnEns_Pizz_G2_v1_rr1.wav"}, "cello-pizz": {"36": "pizzT_C1_v2_RR1.wav", "60": "pizzT_C3_v2_RR1.wav"}});

let selected=[0,2,4,5,7,9,11],oldKey=0,oldScaleMode='major',version=0,playbackFromTrack=0,playbackRequest=0,ctx,buffers={},timer=null,headTimer=null,sources=[],playing=false,cycleStart=0,tracks=[{name:'主旋律',instrument:'piano',volume:.7,locked:false,notes:[]},{name:'和弦伴奏',instrument:'guitar-acoustic',volume:.56,locked:false,notes:[]},{name:'低音',instrument:'bass-electric',volume:.5,locked:false,notes:[]},{name:'節奏',instrument:'drums',volume:.28,locked:false,notes:[]}];
const rand=a=>a[Math.floor(Math.random()*a.length)],beats=()=>+$('bars').value*4,scale=()=>($('scale').value==='minor'?minor:major).map(n=>(n+ +$('key').value)%12),noteName=n=>tonalNoteName(n);
const signatureCounts={major:[0,-5,2,-3,4,-1,6,1,-4,3,-2,5],minor:[-3,4,-1,-6,1,-4,3,-2,5,0,-5,2]};
const tonicNames={major:['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'],minor:['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B']};
function signatureShift(base){const count=signatureCounts[$('scale').value]?.[+$('key').value]||0;return (count>0?[5,0,7,2,9,4,11]:[11,4,9,2,7,0,5]).slice(0,Math.abs(count)).includes((base%12+12)%12)?Math.sign(count):0}
function tonalBase(pitch){for(const base of [pitch-1,pitch,pitch+1])if([0,2,4,5,7,9,11].includes((base%12+12)%12)&&base+signatureShift(base)===pitch)return base;return [0,2,4,5,7,9,11].includes(pitch%12)?pitch:pitch-1}
function tonalNoteName(pitch){const base=tonalBase(pitch),shift=pitch-base,letter=['C','','D','','E','F','','G','','A','','B'][base%12];return letter+(shift===1?'#':shift===-1?'b':'')+(Math.floor(base/12)-1)}
function syncTonality(){const mode=$('scale').value,label=mode==='minor'?'自然小調':mode==='major'?'大調':'自訂';Array.from($('key').options).forEach((o,i)=>o.textContent=(tonicNames[mode]||tonicNames.major)[i]+' '+label);$('tonalityHint').textContent=mode==='custom'?'自訂可用音。':$('key').selectedOptions[0].textContent+'：'+scale().map(p=>tonalNoteName(p+60).replace(/[0-9]/g,'').replace('#','♯').replace('b','♭')).join('、')+'。'+($('mode').value==='auto'?'更換調性會自動編出一套 Loop。':'更換調性會調整現有非鼓音軌。')}
function parsePitch(s){let m=/^([A-G])([#b]?)([0-8])$/.exec(s);if(!m)throw Error('無法辨識音名：'+s);return ({C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+(+m[3]+1)*12)}
function status(s){$('status').textContent=s}
names.forEach((n,i)=>$('key').add(new Option(n,i)));
function drawKeys() {
 syncTonality();
 $('keys').innerHTML = '';
 names.forEach((_,i) => {
  const button = document.createElement('button');
  button.textContent = tonalNoteName(60+i).replace(/[0-9]/g,'').replace('#','♯').replace('b','♭');
  button.className = (selected.includes(i) ? 'chosen ' : '')+(!scale().includes(i) ? 'outside' : '');
  button.onclick = () => {
   if (selected.includes(i)) {
    if (selected.length === 1) return;
    selected = selected.filter(pitch => pitch !== i);
   } else {
    selected.push(i);
   }
   drawKeys();
   if ($('mode').value === 'auto') generate();
   else preview(60+i);
  };
  $('keys').append(button);
 });
}
function generationSettings(){return {genre:$('genre').value,mood:$('mood').value,keepInstruments:$('keepInstruments').checked,bars:+$('bars').value,key:+$('key').value,scale:$('scale').value,selected:[...selected],rule:$('rule').value,mode:$('mode').value,density:+$('density').value,rests:+$('rests').value,loop:$('loop').checked,tracks}}
function genreInfo(){const genre=genreDefinitions[$('genre').value];$('genreInfo').textContent=genre.name+'：生成時改變音符長短、和弦奏法、低音與鼓點。情緒不會自動更換 Key 或大小調。'+($('genre').value==='pentatonic'?'五聲方向優先使用選音中的五聲音；若完全沒有交集，保留你的選音。':'')}
Object.entries(genreDefinitions).forEach(([id,cfg])=>$('genre').add(new Option(cfg.name,id)));$('genre').value='pop';Object.entries(moodDefinitions).forEach(([id,cfg])=>$('mood').add(new Option(cfg.name,id)));$('genre').onchange=genreInfo;genreInfo();
function generate() {
 const seed = +$('seed').value;
 if (!Number.isInteger(seed) || seed < 1 || seed > 4294967295) {
  status('請輸入有效的隨機種子');
  return;
 }
 if ($('noteEditor').value !== renderedNoteText) keepEditedMelody();
 const input = generationSettings();
 const editable = tracks.map((_, i) => i).filter(i => canGenerateTrack(input, i));
 if (!editable.length) {
  status('沒有可生成的軌道，請先解鎖要生成的聲部。');
  return;
 }
 const preserveMelody = input.mode !== 'auto';
 const editingMelody = Number($('editTrack').value) === 0;
 if (preserveMelody && editingMelody && $('noteEditor').value !== renderedNoteText) {
  try {
   const melody = readEditedNotes(0);
   input.tracks = tracks.map((track, i) => {
    if (i !== 0) return track;
    const updated = { ...track, notes: melody };
    delete updated.rowAccidentals;
    return updated;
   });
  } catch (error) {
   status(error.message);
   return;
  }
 }
 stop();
 tracks = generateGenre(input, seededRandom(seed));
 version++;
 $('version').textContent = '版本 '+version+' · '+genreDefinitions[input.genre].name;
 if (preserveMelody && editingMelody) {
  const firstGenerated = editable.find(i => tracks[i].notes.length);
  if (firstGenerated !== undefined) $('editTrack').value = firstGenerated;
 }
 render();
 const summary = editable.map(i => tracks[i].name+'（'+tracks[i].notes.length+' 個音符）').join('、');
 status('已生成：'+summary+' · 按播放或試聽伴奏');
}

function changeAutomaticTonality() {
 if ($('mode').value !== 'auto') return false;
 const key = +$('key').value;
 const mode = $('scale').value;
 if (mode === 'custom') {
  selected = selected.map(pitch => (pitch+key-oldKey+12)%12);
 } else {
  selected = scale();
 }
 oldKey = key;
 oldScaleMode = mode;
 drawKeys();
 generate();
 return true;
}

function keepEditedMelody() {
 if ($('mode').value !== 'auto' || Number($('editTrack').value) !== 0) return;
 setInputMethod('mouse');
 syncTonality();
}

function render(){ $('tracks').innerHTML='';tracks.forEach((tr,i)=>{let d=document.createElement('div');d.className='track';d.innerHTML=`<b>${tr.name}</b><select aria-label="${tr.name}樂器">${instrumentOptions(tr.instrument)}</select><select class="ensemble" aria-label="${tr.name}演奏方式"><option value="1">音源原貌</option><option value="3" ${tr.ensemble===3?'selected':''}>3 聲部合奏模擬</option><option value="6" ${tr.ensemble===6?'selected':''}>6 聲部合奏模擬</option></select><input aria-label="${tr.name}音量" type="range" min="0" max="1" step=".01" value="${tr.volume}"><label><input type="checkbox" ${tr.locked?'checked':''}> 鎖定</label>`;d.querySelector('select').onchange=e=>{stop();tr.instrument=e.target.value;preview(tr.notes[0]?.pitch||60,tr.instrument)};d.querySelector('.ensemble').onchange=e=>{stop();tr.ensemble=+e.target.value;status('合奏模擬疊加同一音源，與真正群奏取樣不同。')};d.querySelector('input[type=range]').oninput=e=>tr.volume=+e.target.value;d.querySelector('input[type=checkbox]').onchange=e=>tr.locked=e.target.checked;$('tracks').append(d)});let current=$('editTrack').value;$('editTrack').innerHTML=tracks.map((t,i)=>`<option value="${i}">${t.name}</option>`).join('');$('editTrack').value=current||0;drawRoll() }
function drawRoll(){if(typeof syncPerformance==='function')syncPerformance();const tr=tracks[+$('editTrack').value],steps=beats()*2;let pitches=tr.instrument==='drums'?[42,38,36]:Array.from({length:Math.max(25,Math.max(72,...tr.notes.map(n=>n.pitch))-Math.min(60,...tr.notes.map(n=>n.pitch))+1)},(_,i)=>Math.max(72,...tr.notes.map(n=>n.pitch))-i);$('roll').style.gridTemplateColumns=`42px repeat(${steps},minmax(12px,1fr))`;$('roll').innerHTML='';pitches.forEach(p=>{let label=document.createElement('div');label.className='pitch';label.textContent=tr.instrument==='drums'?({36:'大鼓',38:'小鼓',42:'鈸'}[p]):noteName(p);$('roll').append(label);for(let i=0;i<steps;i++){let start=tr.notes.some(n=>n.pitch===p&&Math.abs(n.start-i/2)<.01),tail=tr.notes.some(n=>n.pitch===p&&n.start<i/2&&n.start+n.duration>i/2);let c=document.createElement('div');c.className='cell '+(start?'on':tail?'tail':'')+(i%8===0?' bar':'');c.dataset.step=i;c.onclick=()=>{stop();if(start)tr.notes=tr.notes.filter(n=>!(n.pitch===p&&Math.abs(n.start-i/2)<.01));else{tr.notes.push({pitch:p,start:i/2,duration:Math.min(+$('duration').value,beats()-i/2),velocity:.8});preview(p,tr.instrument)}drawRoll()};$('roll').append(c)}});showNoteText(tr.notes.slice().sort((a,b)=>a.start-b.start).map(n=>`${noteName(n.pitch)}@${n.start}/${+n.duration.toFixed(3)}${n.articulation?':'+n.articulation:''}`).join(' '))}
async function initAudio(wanted=tracks.flatMap(t=>[t.instrument,...t.notes.map(n=>articulationInstrument(t.instrument,n.articulation))])){if(!ctx)ctx=new AudioContext();await ctx.resume();let needed=[...new Set(wanted)].filter(inst=>samples[inst]&&!buffers[inst]);if(!needed.length)return;status('正在載入選用的內建音源…');for(const inst of needed){let list=[];for(const [pitch,file]of Object.entries(samples[inst])){let r=await fetch(`assets/${inst}/${file}${/\.(wav|mp3)$/.test(file)?'':'.mp3'}`);if(!r.ok)throw Error('音源載入失敗：'+inst);list.push({pitch:+pitch,buffer:await ctx.decodeAudioData(await r.arrayBuffer())})}buffers[inst]=list}status('選用音源已就緒 · 中國樂器目前為合成近似')}

function sound(ac,dest,inst,pitch,time,duration,volume,register=false,ensemble=1,articulation='default'){inst=articulationInstrument(inst,articulation);if(inst==='drums')ensemble=1;ensemble=[1,3,6].includes(ensemble)?ensemble:1;for(let i=0;i<ensemble;i++){let offset=ensemble===1?0:(i-(ensemble-1)/2)*.025;soundSingle(ac,dest,inst,pitch+offset,time+i*.003,duration,volume/ensemble,register)}}
function soundSingle(ac,dest,inst,pitch,time,duration,volume,register=false){let gain=ac.createGain(),end=time+Math.max(.05,duration),level=volume*.24;gain.connect(dest);gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(level,time+.012);gain.gain.setValueAtTime(level,Math.max(time+.013,end-.06));gain.gain.linearRampToValueAtTime(0,end+.07);if(['erhu','pipa','guzheng','dizi'].includes(inst)){chineseSound(ac,gain,inst,pitch,time,duration,register);return}const track=s=>{if(register)rememberSource(s);s.connect(gain);s.start(time);s.stop(end+.1)};if(buffers[inst]){let sample=buffers[inst].reduce((a,b)=>Math.abs(a.pitch-pitch)<Math.abs(b.pitch-pitch)?a:b),s=ac.createBufferSource();s.buffer=sample.buffer;s.playbackRate.value=2**((pitch-sample.pitch)/12);track(s)}else if(inst.startsWith('synth-')){let osc=ac.createOscillator();osc.type=inst.slice(6);osc.frequency.value=440*2**((pitch-69)/12);track(osc)}else if(inst==='drums'){if(pitch===36){let s=ac.createOscillator();s.frequency.setValueAtTime(140,time);s.frequency.exponentialRampToValueAtTime(45,time+.15);track(s)}else{let b=ac.createBuffer(1,ac.sampleRate*.22,ac.sampleRate),data=b.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;let s=ac.createBufferSource(),filter=ac.createBiquadFilter();filter.type='highpass';filter.frequency.value=pitch===42?7000:1200;s.buffer=b;s.connect(filter);filter.connect(gain);gain.gain.exponentialRampToValueAtTime(.0001,end);s.start(time);s.stop(end+.08);if(register)rememberSource(s)}}else{let s=ac.createOscillator();s.type='sawtooth';s.frequency.value=440*2**((pitch-69)/12);let filter=ac.createBiquadFilter();filter.type='bandpass';filter.frequency.value=800;filter.Q.value=3;s.connect(filter);filter.connect(gain);s.start(time);s.stop(end+.1);if(register)rememberSource(s)}}
async function preview(p,inst=tracks[0].instrument){try{await initAudio([inst]);sound(ctx,ctx.destination,inst,p,ctx.currentTime+.02,.65,.7,true)}catch(e){status(e.message)}}
function schedule(nextStart){cycleStart=nextStart??ctx.currentTime+.08;let sec=60/+$('bpm').value;if(liveCycle>0&&$('evolve').checked){tracks=varyLoop(loopBase,generationSettings(),+$('variation').value,seededRandom((+$('seed').value+liveCycle)>>>0));render()}$('cycleInfo').textContent='第 '+(liveCycle+1)+' 輪'+($('evolve').checked?' · 變化中':' · 固定');const buses=tracks.map(tr=>trackBus(ctx,tr,+$('bpm').value,true));tracks.forEach((tr,i)=>{if(i>=playbackFromTrack)tr.notes.forEach(n=>sound(ctx,buses[i],tr.instrument,n.pitch,cycleStart+n.start*sec,n.duration*sec,n.velocity*tr.volume,true,tr.ensemble||1,n.articulation))});const oldBuses=audioBuses.splice(0,Math.max(0,audioBuses.length-tracks.length));setTimeout(()=>oldBuses.forEach(nodes=>nodes.forEach(n=>{try{n.disconnect()}catch{}})),2500);liveCycle++;timer=setTimeout(()=>{if($('loop').checked&&playing){schedule(cycleStart+beats()*sec)}else{timer=setTimeout(stop,2300)}},Math.max(1,(cycleStart+beats()*sec-ctx.currentTime-($('loop').checked?.05:0))*1000))}

function stop() {
 playbackRequest++;
 playing = false;
 playbackFromTrack = 0;
 disconnectBuses();
 clearTimeout(timer);
 clearInterval(headTimer);
 sources.slice().forEach(source => { try {source.stop()} catch {} });
 sources = [];
 document.querySelectorAll('.playhead').forEach(cell => cell.classList.remove('playhead'));
 $('play').textContent = '▶ 播放';
 $('previewBacking').textContent = '▶ 試聽伴奏';
 $('position').textContent = '已停止';
}

async function play(backingOnly = false) {
 stop();
 const firstTrack = backingOnly ? 1 : 0;
 const audible = tracks.slice(firstTrack).filter(track => track.volume>0 && track.notes.some(n => n.velocity>0));
 if (!audible.length) {
  status(backingOnly ? '目前沒有可播放的伴奏音符，或伴奏音量為零。' : '目前沒有可播放的音符。選音階或生成後再播放。');
  return;
 }
 const request = playbackRequest;
 try {
  await initAudio(audible.flatMap(track => [track.instrument,...track.notes.map(n => articulationInstrument(track.instrument,n.articulation))]));
  if (request !== playbackRequest) return;
  playing = true;
  playbackFromTrack = firstTrack;
  liveCycle = 0;
  loopBase = structuredClone(tracks);
  if (backingOnly) $('previewBacking').textContent = '■ 停止試聽伴奏';
  else $('play').textContent = '播放中…';
  schedule();
  headTimer = setInterval(() => {
   const beat = Math.max(0,(ctx.currentTime-cycleStart)/(60/+$('bpm').value));
   $('position').textContent = `第 ${Math.min(+$('bars').value,Math.floor(beat/4)+1)} 小節`;
   document.querySelectorAll('.playhead').forEach(cell => cell.classList.remove('playhead'));
   document.querySelectorAll(`[data-step="${Math.floor(beat*4)}"]`).forEach(cell => cell.classList.add('playhead'));
  },80);
  status(backingOnly ? '正在試聽伴奏' : '正在播放整套 Loop');
 } catch (error) {
  if (request !== playbackRequest) return;
  stop();
  status(error.message);
 }
}
function project(){return {format:'loop-garden-v1',seed:+$('seed').value,variation:+$('variation').value,evolve:$('evolve').checked,genre:$('genre').value,mood:$('mood').value,keepInstruments:$('keepInstruments').checked,bpm:+$('bpm').value,bars:+$('bars').value,key:+$('key').value,scale:$('scale').value,selected:[...selected],rule:$('rule').value,mode:$('mode').value,density:+$('density').value,rests:+$('rests').value,loop:$('loop').checked,tracks:structuredClone(tracks)}}
function validate(p){validatePerformance(p);if(p.genre!==undefined&&!Object.hasOwn(genreDefinitions,p.genre))throw Error('未知曲風');if(p.mood!==undefined&&!Object.hasOwn(moodDefinitions,p.mood))throw Error('未知情緒');if(p.keepInstruments!==undefined&&typeof p.keepInstruments!=='boolean')throw Error('保留樂器設定無效');if(p.format!=='loop-garden-v1')throw Error('格式需為 loop-garden-v1');if(!Number.isFinite(p.bpm)||p.bpm<50||p.bpm>180||![2,4,8].includes(p.bars))throw Error('速度或小節數超出範圍');if(!Number.isInteger(p.key)||p.key<0||p.key>11||!['major','minor','custom'].includes(p.scale))throw Error('調性設定無效');if(!Array.isArray(p.selected)||!p.selected.length||!p.selected.every(n=>Number.isInteger(n)&&n>=0&&n<12))throw Error('選音無效');if(!Array.isArray(p.tracks)||p.tracks.length!==4)throw Error('原型需要四個聲部');let count=0;for(let t of p.tracks){if(t.ensemble!==undefined&&![1,3,6].includes(t.ensemble))throw Error('合奏模擬設定無效');if(!Object.hasOwn(instruments,t.instrument)||typeof t.name!=='string'||t.name.length>40||!Number.isFinite(t.volume)||t.volume<0||t.volume>1||!Array.isArray(t.notes))throw Error('聲部資料無效');for(let n of t.notes){if(n.articulation!==undefined&&!['default','arco','pizzicato'].includes(n.articulation))throw Error('音符演奏法無效');count++;if(!Number.isInteger(n.pitch)||n.pitch<24||n.pitch>108||!Number.isFinite(n.start)||n.start<0||!Number.isFinite(n.duration)||n.duration<=0||n.start+n.duration>p.bars*4+.001||!Number.isFinite(n.velocity)||n.velocity<0||n.velocity>1)throw Error('音符時間、音高或力度無效')}}if(count>3000)throw Error('音符數量超過原型限制');return p}
function load(raw){let cleaned=raw.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'');let p=validate(JSON.parse(cleaned));stop();$('seed').value=p.seed||31415;$('variation').value=p.variation??.25;$('evolve').checked=!!p.evolve;$('genre').value=p.genre||'pop';$('mood').value=p.mood||'calm';$('keepInstruments').checked=p.keepInstruments!==false;genreInfo();tracks=p.tracks.map(t=>({...t,name:t.name.replace(/[<>&"']/g,''),locked:!!t.locked}));selected=p.selected;['bpm','bars','key','scale'].forEach(k=>$(k).value=p[k]);oldKey=p.key;oldScaleMode=p.scale;['rule','mode','density','rests'].forEach(k=>{if(p[k]!==undefined)$(k).value=p[k]});$('loop').checked=!!p.loop;$('bpmText').textContent=p.bpm;drawKeys();render();status('已匯入完整譜曲，可以播放與編輯')}
function download(data,name,type){let url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function textScore(){return `Loop Garden | ${$('bpm').value} BPM | 4/4 | ${genreDefinitions[$('genre').value].name} / ${moodDefinitions[$('mood').value].name} | ${names[+$('key').value]} ${$('scale').value}\n取樣：N. P. Brosowsky / tonejs-instruments，CC BY 3.0；VSCO 2 CE，CC0；中國樂器為原創合成近似\nhttps://github.com/nbrosowsky/tonejs-instruments\n\n`+tracks.map(t=>`${t.name} / ${instruments[t.instrument]}\n`+t.notes.map(n=>`${noteName(n.pitch)}@${n.start}/${n.duration.toFixed(3)}${n.articulation?':'+n.articulation:''}`).join(' ')).join('\n\n')}
async function renderExportAudio(p){stop();await initAudio(p.tracks.flatMap(t=>[t.instrument,...t.notes.map(n=>articulationInstrument(t.instrument,n.articulation))]));const sec=60/p.bpm,ac=new OfflineAudioContext(2,Math.ceil((p.bars*4*sec+3)*44100),44100);p.tracks.forEach(t=>{const bus=trackBus(ac,t,p.bpm);t.notes.forEach(n=>sound(ac,bus,t.instrument,n.pitch,n.start*sec,n.duration*sec,t.volume*n.velocity,false,t.ensemble||1,n.articulation))});return ac.startRendering()}
async function exportWav(){const b=$('wav');b.disabled=true;try{let audio=await renderExportAudio(project()),length=audio.length,buffer=new ArrayBuffer(44+length*4),v=new DataView(buffer),write=(p,s)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));write(0,'RIFF');v.setUint32(4,36+length*4,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,44100,true);v.setUint32(28,176400,true);v.setUint16(32,4,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,length*4,true);let channels=[audio.getChannelData(0),audio.getChannelData(1)];for(let i=0;i<length;i++)for(let c=0;c<2;c++)v.setInt16(44+(i*2+c)*2,Math.max(-1,Math.min(1,channels[c][i]))*32767,true);download(buffer,'loop-garden.wav','audio/wav');status('WAV 已匯出（含 3 秒效果尾音；目前顯示的一版，非專用無縫循環檔）')}catch(e){status(e.message)}finally{b.disabled=false}}
$('generate').onclick=generate;$('play').onclick=()=>play();$('previewBacking').onclick=()=>playing&&playbackFromTrack>0?stop():play(true);$('stop').onclick=stop;$('wav').onclick=exportWav;$('editTrack').onchange=drawRoll;$('bpm').oninput=()=>{stop();$('bpmText').textContent=$('bpm').value};$('bars').onchange=()=>{stop();tracks.forEach(t=>t.notes=t.notes.filter(n=>n.start<beats()).map(n=>({...n,duration:Math.min(n.duration,beats()-n.start)})));render()};$('scale').onchange=()=>{if(changeAutomaticTonality())return;stop();const prior=oldScaleMode==='major'?major:oldScaleMode==='minor'?minor:null,next=$('scale').value==='major'?major:$('scale').value==='minor'?minor:null;tracks.forEach(t=>{delete t.rowAccidentals;t.notes.forEach(n=>{if(t.instrument!=='drums'&&prior&&next){const degree=prior.indexOf((n.pitch- +$('key').value+120)%12);if(degree>=0)n.pitch=Math.max(24,Math.min(108,n.pitch+next[degree]-prior[degree]))}delete n.rowBase})});oldScaleMode=$('scale').value;if(next)selected=scale();drawKeys();drawRoll();status('調式已更新；調內音依音階級數轉換，鼓點與節奏保留。')};$('key').onchange=()=>{if(changeAutomaticTonality())return;stop();let diff=+$('key').value-oldKey;if(diff>6)diff-=12;if(diff< -6)diff+=12;selected=$('scale').value==='custom'?selected.map(n=>(n+diff+12)%12):scale();tracks.forEach(t=>{if(t.instrument!=='drums'){delete t.rowAccidentals;t.notes.forEach(n=>{n.pitch+=diff;while(n.pitch<24)n.pitch+=12;while(n.pitch>108)n.pitch-=12;delete n.rowBase})}});oldKey=+$('key').value;drawKeys();drawRoll()};$('mode').onchange=()=>status($('mode').value!=='auto'?'手寫模式：生成時會保留目前主旋律；在格子或文字欄修改它。':'自動模式：未鎖定的主旋律會重新生成。');
let renderedNoteText = '';
function showNoteText(text) {
 renderedNoteText = text;
 $('noteEditor').value = text;
}
function readEditedNotes(trackIndex) {
 const tokens = $('noteEditor').value.trim().split(/\s+/).filter(Boolean);
 const notes = tokens.map(token => {
  const match = /^([A-G][#b]?[0-8])@([\d.]+)\/([\d.]+)(?::(default|arco|pizzicato))?$/.exec(token);
  if (!match) throw Error('格式錯誤：'+token);
  const [, name, start, duration, articulation] = match;
  const note = { pitch: parsePitch(name), start: +start, duration: +duration, velocity: .8 };
  if (/[b#]/.test(name)) note.rowBase = parsePitch(name.replace(/[b#]/, ''));
  if (articulation) note.articulation = articulation;
  return note;
 });
 const draft = project();
 draft.tracks[trackIndex].notes = notes;
 validate(draft);
 return notes;
}
$('applyNotes').onclick = () => {
 try {
  const index = +$('editTrack').value;
  const notes = readEditedNotes(index);
   keepEditedMelody();
  stop();
  delete tracks[index].rowAccidentals;
  tracks[index].notes = notes;
  drawRoll();
  status('音符已更新');
 } catch (error) {
  status(error.message);
 }
};
$('save').onclick=()=>download(JSON.stringify(project(),null,2),'loop-garden.json','application/json');$('text').onclick=()=>download(textScore(),'loop-garden-score.txt','text/plain;charset=utf-8');$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{try{if(e.target.files[0])load(await e.target.files[0].text())}catch(err){status('匯入失敗：'+err.message)}e.target.value=''};$('import').onclick=()=>{try{load($('exchangeText').value)}catch(e){status('匯入失敗，作品未變動：'+e.message)}};$('prompt').onclick=()=>{$('exchangeText').value=`你是音樂編曲助手。曲風：${genreDefinitions[$('genre').value].name}，情緒：${moodDefinitions[$('mood').value].name}。keepInstruments=true 時保留每軌的 instrument，locked=true 時保留該軌全部資料；不要自行改調性或 BPM。要求：${$('wish').value}\n請回傳完整 JSON，不要省略任何聲部，不要回傳程式碼。保持 format 與四軌結構。locked=true 的軌道音符不可修改。音符 pitch 是 MIDI 整數 24–108；start 與 duration 以四分音符拍數計算，start>=0、duration>0、start+duration<=bars*4；velocity 和 volume 為 0–1。bpm 50–180，bars 只能 2/4/8，key 是 0–11，scale 只能 major/minor/custom。instrument 可用：${Object.keys(instruments).join(', ')}。drums 的 pitch：36 大鼓、38 小鼓、42 鈸。主旋律遵守 selected 用音；rule=core 時可用調內音。伴奏與低音依調性配和聲，自訂音階則使用 selected。合成母音用 vowel。弦樂音符可加 articulation: arco（拉奏）或 pizzicato（撥弦）；只支援對應小提琴／大提琴音源。保留每軌 effects、pan、ensemble。保留資料結構，產生可直接匯入的完整專案：\n${JSON.stringify(project(),null,2)}`;status('編曲要求已產生，請複製到你使用的 AI')};$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('exchangeText').value);status('已複製')}catch{$('exchangeText').select();status('請按 Ctrl+C 複製')}};
let variant=new URLSearchParams(location.search).get('variant')||'A';function layout(v){variant=['A','B','C'].includes(v)?v:'A';document.body.dataset.variant=variant;$('variantLabel').textContent={A:'A · 左側控制台',B:'B · 逐步工作區',C:'C · 編輯與混音優先'}[variant];history.replaceState(null,'','?variant='+variant)}function cycle(d){layout(['A','B','C'][(['A','B','C'].indexOf(variant)+d+3)%3])}$('prev').onclick=()=>cycle(-1);$('next').onclick=()=>cycle(1);document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||e.repeat||e.target.closest('#rollWrap'))return;if(e.key==='ArrowLeft')cycle(-1);else if(e.key==='ArrowRight')cycle(1);});window.addEventListener('pagehide',stop);$('mode').value='auto';layout(variant);drawKeys();render();

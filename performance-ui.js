function syncPerformance(){const track=tracks[+$('editTrack').value||0];if(!track)return;$('trackPan').value=track.pan||0;$('trackDelay').value=track.effects?.delay||0;$('trackReverb').value=track.effects?.reverb||0}
function rhythmPreview(){const steps=+$('rhythmSteps').value;$('rhythmPulses').max=steps;$('rhythmPulses').value=Math.min(steps,Math.max(1,+$('rhythmPulses').value||1));$('rhythmRotation').max=steps-1;$('rhythmRotation').value=Math.min(steps-1,Math.max(0,+$('rhythmRotation').value||0));$('rhythmPattern').textContent=euclidPattern(steps,+$('rhythmPulses').value,+$('rhythmRotation').value).map(hit=>hit?'●':'·').join(' ')}
['rhythmSteps','rhythmPulses','rhythmRotation'].forEach(id=>$(id).oninput=rhythmPreview);rhythmPreview();
$('fixedSeed').onchange=()=>updateArrangeControls();
$('seed').oninput=()=>{
 $('fixedSeed').checked=true;
 updateArrangeControls();
};
$('newSeed').onclick=()=>{
 $('seed').value=randomSeed(+$('seed').value);
 $('seed').oninput();
 recordState();
};
$('evolve').onchange=()=>{if($('evolve').checked)$('loop').checked=true;status($('evolve').checked?'播放時從下一輪開始變化；鎖定與哼唱／手寫主旋律保留。':'已關閉每輪變化，保留目前顯示版本。')};
$('freezeLoop').onclick=()=>{stop();$('evolve').checked=false;$('cycleInfo').textContent='已凍結 · 可儲存或匯出';status('已停止並凍結目前顯示版本。再次播放會固定重播；可儲存專案或匯出 WAV。')};
$('applyRhythm').onclick=()=>{let index=+$('editTrack').value,track=tracks[index];if(track.locked){status('這個軌道已鎖定，請先解鎖再套用規則節奏。');return}const steps=+$('rhythmSteps').value,pulses=+$('rhythmPulses').value,rotation=+$('rhythmRotation').value,seed=+$('seed').value;if(!Number.isInteger(pulses)||pulses<1||pulses>steps||!Number.isInteger(rotation)||rotation<0||rotation>=steps||!Number.isInteger(seed)||seed<1||seed>4294967295){status('請確認敲擊數、旋轉格數與隨機種子有效。');return}stop();const pattern=euclidPattern(steps,pulses,rotation),rng=seededRandom(seed),original=track.notes.slice().sort((a,b)=>a.start-b.start),notes=[];let noteIndex=0;for(let bar=0;bar<+$('bars').value;bar++)pattern.forEach((hit,step)=>{if(!hit||rng()>=+$('rhythmProbability').value)return;let pitch=track.instrument==='drums'?+$('rhythmDrum').value:original.length?original[noteIndex++%original.length].pitch:60+selected[noteIndex++%selected.length];notes.push({pitch,start:bar*4+step*4/steps,duration:track.instrument==='drums'?.12:4/steps*.8,velocity:.75})});track.notes=notes;drawRoll();status('已套用規則節奏：'+notes.length+' 個音。觸發機率已固定成譜，可繼續編輯。')};
for(const id of ['trackPan','trackDelay','trackReverb'])$(id).oninput=()=>{stop();let track=tracks[+$('editTrack').value];track.pan=+$('trackPan').value;track.effects={delay:+$('trackDelay').value,reverb:+$('trackReverb').value};status('已更新「'+track.name+'」效果；再次播放或匯出 WAV 會套用。')};
syncPerformance();

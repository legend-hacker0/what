let GEMINI_KEY = localStorage.getItem('gemini_key') || "";
let GROQ_KEY = localStorage.getItem('groq_key') || "";
let canvas = document.getElementById('videoCanvas');
let ctx = canvas.getContext('2d');
let subtitleEl = document.getElementById('subtitle');
let scenes = [];
let sceneIndex = 0, isSpeaking = false, recorder, chunks=[];

function drawAvatar(style, t){
  ctx.clearRect(0,0,1280,720);
  let g = ctx.createLinearGradient(0,0,0,720); g.addColorStop(0,'#1a1a3a'); g.addColorStop(1,'#0f0f1a');
  ctx.fillStyle=g; ctx.fillRect(0,0,1280,720);
  ctx.fillStyle="#fff"; ctx.font="bold 38px Arial"; ctx.fillText(scenes[sceneIndex]?.title || "Nova AI Explains", 60, 70);
  ctx.font="20px Arial"; ctx.fillStyle="#00e5ff"; ctx.fillText("● Nova Video Studio  •  Subscribe", 60, 105);
  ctx.fillStyle="#222244"; ctx.fillRect(60,140,620,340);
  ctx.fillStyle="#fff"; ctx.font="bold 26px Arial";
  wrapText(scenes[sceneIndex]?.text || "Welcome! Type a topic and press Generate.", 80, 190, 580, 32);
  ctx.font="110px Arial"; ctx.fillText(scenes[sceneIndex]?.emoji || "🇮🇳", 760, 340);
  let y = 500 + Math.sin(t*2)*6; let x = 920;
  ctx.beginPath(); ctx.arc(x, y, 95, 0, Math.PI*2);
  ctx.fillStyle = style==='anime' ? '#ff9ecf' : style==='anime-boy' ? '#7ec8ff' : style==='human' ? '#f2c89b' : '#aaa';
  ctx.fill();
  ctx.fillStyle = style==='anime' ? '#ff2e88' : style==='anime-boy' ? '#222' : style==='human' ? '#4a2c00' : '#00e5ff';
  ctx.beginPath(); ctx.arc(x, y-20, 95, Math.PI, Math.PI*1.9); ctx.fill();
  let blink = (t % 3 < 0.12) ? 2 : 10;
  ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(x-35, y-5, 10, blink, 0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+35, y-5, 10, blink, 0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#8b0000"; ctx.beginPath();
  let mh = isSpeaking ? 8 + Math.sin(t*18)*10 : 4;
  ctx.ellipse(x, y+45, 22, Math.max(3,mh), 0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#00e5ff"; ctx.fillRect(x-70, y+100, 140, 120);
  ctx.fillStyle="#fff"; ctx.font="bold 20px Arial"; ctx.fillText("NOVA AI", x-38, y+165);
  ctx.fillStyle="#333"; ctx.fillRect(60,680,1160,10);
  ctx.fillStyle="#00e5ff"; ctx.fillRect(60,680,1160 * ((sceneIndex+1)/Math.max(1,scenes.length)), 10);
  requestAnimationFrame((tt)=> drawAvatar(document.getElementById('avatarStyle').value, tt/1000));
}
function wrapText(text,x,y,maxW,lineH){
  let words=text.split(' '), line='', yy=y;
  for(let w of words){ let test=line+w+' '; if(ctx.measureText(test).width>maxW){ ctx.fillText(line,x,yy); line=w+' '; yy+=lineH; } else line=test; }
  ctx.fillText(line,x,yy);
}
drawAvatar('anime',0);

let voices=[];
function loadVoices(){
  voices = speechSynthesis.getVoices();
  let sel=document.getElementById('voiceSelect');
  sel.innerHTML = voices.map((v,i)=>`<option value="${i}">${v.name} (${v.lang})</option>`).join('') || "<option>No voice</option>";
}
speechSynthesis.onvoiceschanged = loadVoices; loadVoices();

async function generateVideo(){
  let prompt = document.getElementById('videoPrompt').value;
  document.getElementById('videoStatus').innerText = "🤖 AI is writing your script...";
  let mode = document.getElementById('videoMode').value;
  if(mode==='cinematic'){ return generateCinematic(prompt); }
  let aiPrompt = `Write a YouTube explainer script for: "${prompt}". Make 4 short scenes. For each scene give: title (short), text (2 sentences, simple, spoken style), emoji (one emoji). Return ONLY JSON like: [{"title":"...","text":"...","emoji":"🇮🇳"}]`;
  let scriptText = "";
  try{
    if(GEMINI_KEY){
      let r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${GEMINI_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:aiPrompt}]}]})});
      let d=await r.json(); scriptText=d.candidates[0].content.parts[0].text;
    } else if(GROQ_KEY){
      let r = await fetch(`https://api.groq.com/openai/v1/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${GROQ_KEY}`},body:JSON.stringify({model:"openai/gpt-oss-120b",messages:[{role:"user",content:aiPrompt}]})});
      let d=await r.json(); scriptText=d.choices[0].message.content;
    } else throw new Error("no key");
    let json = scriptText.match(/\[.*\]/s)[0];
    scenes = JSON.parse(json);
  }catch(e){
    scenes = [
      {title:"Indian History - Intro", text:"Hello friends! Today we will travel through amazing Indian History, from ancient Indus Valley to modern India.", emoji:"🇮🇳"},
      {title:"Ancient India", text:"India started with Indus Valley Civilization, one of the oldest in the world. Then came Mauryas, Guptas and great kings.", emoji:"🏛️"},
      {title:"Mughals & Freedom", text:"Mughals built Taj Mahal. Later, freedom fighters like Gandhi ji fought and India got freedom in 1947.", emoji:"🕊️"},
      {title:"Modern India", text:"Today India is the world's largest democracy, with technology, space, and culture inspiring the world. Like and Subscribe!", emoji:"🚀"}
    ];
  }
  document.getElementById('scriptBox').innerText = scenes.map((s,i)=>`Scene ${i+1}: ${s.title}\n${s.text} ${s.emoji}\n`).join("\n");
  document.getElementById('videoStatus').innerText = "✅ Script ready! Now press Start Recording + Speak";
  sceneIndex=0;
}

function speakScript(){
  speechSynthesis.cancel();
  isSpeaking=true;
  let v = voices[document.getElementById('voiceSelect').value] || voices[0];
  scenes.forEach((s,i)=>{
    let u = new SpeechSynthesisUtterance(s.text);
    u.voice=v; u.rate=1; u.pitch=1;
    u.onstart = ()=>{ sceneIndex=i; subtitleEl.innerText=s.text; };
    u.onend = ()=>{ if(i===scenes.length-1){ isSpeaking=false; subtitleEl.innerText=""; } };
    speechSynthesis.speak(u);
  });
}
function playPreview(){ if(!scenes.length) return alert("Generate first!"); speakScript(); }
function startRecording(){
  if(!scenes.length) return alert("Generate script first!");
  chunks=[];
  let stream = canvas.captureStream(30);
  let mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  recorder = new MediaRecorder(stream, {mimeType:mime});
  recorder.ondataavailable = e=>{ if(e.data.size>0) chunks.push(e.data); };
  recorder.onstop = ()=>{
    let blob = new Blob(chunks,{type:'video/webm'});
    let url = URL.createObjectURL(blob);
    let a=document.createElement('a'); a.href=url; a.download=`nova-video-${Date.now()}.webm`; a.click();
    document.getElementById('videoStatus').innerText="✅ Video Downloaded! Upload to YouTube.";
  };
  recorder.start();
  document.getElementById('videoStatus').innerText="🔴 Recording... Avatar is speaking now";
  speakScript();
}
function stopRecording(){ if(recorder) recorder.stop(); speechSynthesis.cancel(); isSpeaking=false; }

async function generateCinematic(prompt){
  let token = document.getElementById('hfKey').value;
  if(!token) return alert("For Cinematic mode, paste free Hugging Face token. Or use Mode 1 which needs no token.");
  document.getElementById('videoStatus').innerText="⏳ Generating cinematic clip via Hugging Face... may take 1-2 mins in queue";
  try{
    let r = await fetch("https://api-inference.huggingface.co/models/Wan-AI/Wan2.1-T2V-14B",{
      method:'POST', headers:{'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify({inputs: prompt})
    });
    let blob = await r.blob();
    let url = URL.createObjectURL(blob);
    document.getElementById('cinematicBox').style.display='block';
    document.getElementById('cinematicVideo').src=url;
    document.getElementById('cinematicDownload').href=url;
    document.getElementById('videoStatus').innerText="✅ Cinematic clip ready!";
  }catch(e){ document.getElementById('videoStatus').innerText="Cinematic failed / queue busy. Use Mode 1 - it always works."; }
}

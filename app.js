let GEMINI_KEY = localStorage.getItem('gemini_key') || "";
let GROQ_KEY = localStorage.getItem('groq_key') || "";
let OPENROUTER_KEY = localStorage.getItem('openrouter_key') || "";

let chats = JSON.parse(localStorage.getItem('nova_chats') || "[]");
let currentChat = [];
let currentId = Date.now();

const chatBox = document.getElementById('chatBox');
const userInput = document.getElementById('userInput');

document.getElementById('apiKeyInput').value = GEMINI_KEY;
document.getElementById('groqKeyInput').value = GROQ_KEY;
document.getElementById('openRouterKeyInput').value = OPENROUTER_KEY;

document.getElementById('apiKeyInput').onchange = e => { GEMINI_KEY=e.target.value; localStorage.setItem('gemini_key', GEMINI_KEY); };
document.getElementById('groqKeyInput').onchange = e => { GROQ_KEY=e.target.value; localStorage.setItem('groq_key', GROQ_KEY); };
document.getElementById('openRouterKeyInput').onchange = e => { OPENROUTER_KEY=e.target.value; localStorage.setItem('openrouter_key', OPENROUTER_KEY); };

function addMsg(role, text){
  if(document.querySelector('.welcome')) document.querySelector('.welcome').remove();
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.innerHTML = `<div class="bubble"></div>`;
  div.querySelector('.bubble').innerText = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

async function callGemini(prompt){
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${GEMINI_KEY}`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({contents:[{parts:[{text: "You are Nova AI, helpful like Meta AI. Answer clearly, with examples and code when needed.\nUser: "+prompt}]}]})
  });
  const data = await res.json();
  if(!res.ok) throw new Error(data.error?.message || "Gemini limit");
  return data.candidates[0].content.parts[0].text;
}

async function callGroq(prompt){
  const res = await fetch(`https://api.groq.com/openai/v1/chat/completions`, {
    method:'POST', headers:{'Content-Type':'application/json','Authorization':`Bearer ${GROQ_KEY}`},
    body: JSON.stringify({model:"openai/gpt-oss-120b", messages:[{role:"system",content:"You are Nova AI, helpful like Meta AI."},{role:"user",content:prompt}], temperature:0.7})
  });
  const data = await res.json();
  if(!res.ok) throw new Error("Groq limit");
  return data.choices[0].message.content;
}

async function callOpenRouter(prompt){
  const res = await fetch(`https://openrouter.ai/api/v1/chat/completions`, {
    method:'POST', headers:{'Content-Type':'application/json','Authorization':`Bearer ${OPENROUTER_KEY}`},
    body: JSON.stringify({model:"openrouter/free", messages:[{role:"system",content:"You are Nova AI."},{role:"user",content:prompt}]})
  });
  const data = await res.json();
  if(!res.ok) throw new Error("OpenRouter limit");
  return data.choices[0].message.content;
}

async function askAI(prompt){
  const mode = document.getElementById('modelSelect').value;
  const tries = mode==='gemini' ? ['gemini'] : mode==='groq' ? ['groq'] : mode==='openrouter' ? ['openrouter'] : ['gemini','groq','openrouter'];
  for(let t of tries){
    try{
      document.getElementById('modelBadge').innerText = "Using "+t+"...";
      if(t==='gemini' && GEMINI_KEY) return await callGemini(prompt);
      if(t==='groq' && GROQ_KEY) return await callGroq(prompt);
      if(t==='openrouter' && OPENROUTER_KEY) return await callOpenRouter(prompt);
    }catch(e){ console.log(t+" failed", e.message); continue; }
  }
  return "⚠️ Please add at least one free API key in left sidebar.\n\n1. Gemini: https://aistudio.google.com/apikey\n2. Groq: https://console.groq.com/keys\n3. OpenRouter: https://openrouter.ai/keys\n\nAll are FREE, no credit card.";
}

async function send(){
  const text = userInput.value.trim();
  if(!text) return;
  if(text.toLowerCase().includes("create video") || text.toLowerCase().includes("make video")){
    addMsg('user', text);
    addMsg('ai', "🎬 Great! Opening Video Studio for you...\nClick here: video.html\n\nOr type your topic there like 'Indian History' and press Generate.");
    setTimeout(()=>{ window.location.href="video.html"; }, 1500);
    userInput.value="";
    return;
  }
  addMsg('user', text);
  currentChat.push({role:'user', text});
  userInput.value = "";
  const loading = addMsg('ai', 'Thinking... ✨');
  const reply = await askAI(text);
  loading.querySelector('.bubble').innerText = reply;
  currentChat.push({role:'ai', text: reply});
  saveChat();
}

function saveChat(){
  const title = currentChat[0]?.text.slice(0,30) || "New Chat";
  chats = chats.filter(c=>c.id!==currentId);
  chats.unshift({id:currentId, title, messages: currentChat});
  localStorage.setItem('nova_chats', JSON.stringify(chats));
  renderHistory();
}
function renderHistory(){
  const h = document.getElementById('historyList');
  h.innerHTML = chats.map(c=>`<div class="history-item" onclick="loadChat(${c.id})">${c.title}</div>`).join('');
}
function loadChat(id){
  const c = chats.find(x=>x.id===id);
  if(!c) return;
  currentId = id; currentChat = c.messages;
  chatBox.innerHTML = "";
  c.messages.forEach(m=> addMsg(m.role, m.text));
}
function quickAsk(t){ userInput.value = t; send(); }
document.getElementById('sendBtn').onclick = send;
document.getElementById('newChatBtn').onclick = ()=>{ currentId=Date.now(); currentChat=[]; location.reload(); };
userInput.addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); }});
renderHistory();

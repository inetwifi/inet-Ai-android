const micButton=document.getElementById("micButton");
const sendButton=document.getElementById("sendButton");
const commandInput=document.getElementById("command");
const statusText=document.getElementById("status");
const answerText=document.getElementById("answer");
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null;

function speak(message){
  if(!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(message);
  utterance.lang="fil-PH";
  window.speechSynthesis.speak(utterance);
}
function runCommand(raw){
  const command=raw.trim();
  if(!command){answerText.textContent="Wala akong narinig na utos. Subukan ulit.";return;}
  commandInput.value=command;
  const lower=command.toLocaleLowerCase("fil-PH");
  if(/^(oras|time)\b/.test(lower)){
    const message="Ang oras ngayon ay "+new Date().toLocaleTimeString("fil-PH",{hour:"numeric",minute:"2-digit"})+".";
    answerText.textContent=message;speak(message);return;
  }
  if(/^(hello|hi|kumusta)\b/.test(lower)){
    const message="Kumusta! Ako ang INET AI. Ano ang maitutulong ko?";
    answerText.textContent=message;speak(message);return;
  }
  let query=command.replace(/^hey\s+inet[\s,]*/i,"").replace(/^(inet ai[\s,]*)?/i,"").replace(/^(hanapin sa google|search sa google|google|hanapin|search)\s*/i,"").trim();
  if(!query) query=command;
  answerText.textContent="Binubuksan ko ang Google para hanapin: "+query;
  speak("Hinahanap ko sa Google ang "+query);
  window.open("https://www.google.com/search?q="+encodeURIComponent(query),"_blank","noopener,noreferrer");
}
if(SpeechRecognition){
  recognition=new SpeechRecognition();
  recognition.lang="fil-PH";
  recognition.continuous=false;
  recognition.interimResults=false;
  recognition.onstart=()=>{micButton.classList.add("listening");statusText.textContent="Nakikinig ako. Magsalita ngayon.";};
  recognition.onresult=event=>{statusText.textContent="Narinig ko ang utos mo.";runCommand(event.results[0][0].transcript);};
  recognition.onerror=event=>{statusText.textContent="Hindi gumana ang mikropono: "+event.error+". Maaari mo ring i-type ang utos.";};
  recognition.onend=()=>micButton.classList.remove("listening");
}else{
  statusText.textContent="Hindi suportado ng browser ang voice recognition. Subukan ang Chrome.";
  micButton.disabled=true;
}
micButton.addEventListener("click",()=>{if(recognition) recognition.start();});
sendButton.addEventListener("click",()=>runCommand(commandInput.value));
commandInput.addEventListener("keydown",event=>{if(event.key==="Enter")runCommand(commandInput.value);});
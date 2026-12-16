"use strict";

const micButton = document.getElementById("micButton");
const sendButton = document.getElementById("sendButton");
const commandInput = document.getElementById("command");
const statusText = document.getElementById("status");
const answerText = document.getElementById("answer");
const serverUrlInput = document.getElementById("serverUrl");
const accessTokenInput = document.getElementById("accessToken");
const saveSettingsButton = document.getElementById("saveSettings");
const providerText = document.getElementById("provider");
const DEFAULT_SERVER_URL = "https://inet-ai-multibrain.onrender.com";
let chatBusy = false;

function loadSettings() {
  if (serverUrlInput) serverUrlInput.value = localStorage.getItem("inetAiServerUrl") || DEFAULT_SERVER_URL;
  if (accessTokenInput) accessTokenInput.value = localStorage.getItem("inetAiAccessToken") || "";
}
function saveSettings() {
  const url = (serverUrlInput?.value || DEFAULT_SERVER_URL).trim().replace(/\\/+$/, "");
  if (!/^https:\\/\\//i.test(url)) {
    setStatus("Dapat HTTPS ang server URL.");
    return;
  }
  localStorage.setItem("inetAiServerUrl", url);
  localStorage.setItem("inetAiAccessToken", (accessTokenInput?.value || "").trim());
  setStatus("Na-save ang INET AI server settings sa device na ito.");
}
if (saveSettingsButton) saveSettingsButton.addEventListener("click", saveSettings);
loadSettings();

async function askInetAI(message) {
  if (chatBusy) return;
  const serverUrl = localStorage.getItem("inetAiServerUrl") || DEFAULT_SERVER_URL;
  const token = localStorage.getItem("inetAiAccessToken") || "";
  chatBusy = true;
  if (sendButton) sendButton.disabled = true;
  if (micButton) micButton.disabled = true;
  setStatus("Kumokonekta sa INET AI Multi-Brain...");
  if (providerText) providerText.textContent = "AI: kumokonekta";
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const response = await fetch(serverUrl + "/api/chat", {
      method: "POST", headers,
      body: JSON.stringify({ message, task: "general", useWeb: false, saveKnowledge: false }),
      signal: AbortSignal.timeout(35000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error || ("HTTP " + response.status);
      throw new Error(response.status === 401
        ? "Hindi tugma ang Access Token. Ilagay ang parehong INET_AI_ACCESS_TOKEN na nasa Render."
        : detail);
    }
    if (!data.answer) throw new Error("Walang natanggap na sagot mula sa AI.");
    if (providerText) providerText.textContent = "AI provider: " + (data.provider || "connected") + (data.fallbackUsed ? " (fallback)" : "");
    setStatus(data.fallbackUsed ? "Nakakonekta. Gumamit ng backup AI provider." : "Nakakonekta sa INET AI.");
    reply(data.answer);
  } catch (error) {
    if (providerText) providerText.textContent = "AI: offline";
    setStatus("Hindi makakonekta sa AI: " + error.message);
    reply("Pasensya na Boss INET, hindi ako makakonekta sa AI server ngayon. Tingnan ang internet at server settings, pagkatapos subukan ulit.");
  } finally {
    chatBusy = false;
    if (sendButton) sendButton.disabled = false;
    if (micButton) micButton.disabled = false;
  }
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;
let finalTranscript = "";
let interimTranscript = "";
let silenceTimer = null;
let maxListenTimer = null;
let recognitionError = "";
let commandHandled = false;

function setStatus(message) {
  if (statusText) statusText.textContent = message;
}

function reply(message) {
  if (answerText) answerText.textContent = message;
  speak(message);
}

function clearListeningTimers() {
  if (silenceTimer) clearTimeout(silenceTimer);
  if (maxListenTimer) clearTimeout(maxListenTimer);
  silenceTimer = null;
  maxListenTimer = null;
}

function speak(message) {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "fil-PH";
  window.speechSynthesis.speak(utterance);
}

function cleanCommand(raw) {
  return String(raw || "")
    .trim()
    .replace(/^(hey\s+)?inet\s+ai[\s,]*/i, "")
    .trim();
}

function calculate(expression) {
  const source = expression.replace(/,/g, "").replace(/\s+/g, "");
  if (!/^[0-9+*/().%-]+$/.test(source)) return null;
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+|[()+*/%-])/g);
  if (!tokens || tokens.join("") !== source) return null;
  let position = 0;

  function factor() {
    const token = tokens[position++];
    if (token === "+") return factor();
    if (token === "-") return -factor();
    if (token === "(") {
      const value = sum();
      if (tokens[position++] !== ")") throw new Error("parenthesis");
      return value;
    }
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error("number");
    return value;
  }
  function term() {
    let value = factor();
    while (position < tokens.length && ["*", "/", "%"].includes(tokens[position])) {
      const op = tokens[position++];
      const next = factor();
      if ((op === "/" || op === "%") && next === 0) throw new Error("zero");
      value = op === "*" ? value * next : op === "/" ? value / next : value % next;
    }
    return value;
  }
  function sum() {
    let value = term();
    while (position < tokens.length && (tokens[position] === "+" || tokens[position] === "-")) {
      const op = tokens[position++];
      const next = term();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  }

  try {
    const result = sum();
    if (position !== tokens.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(8));
  } catch (_) {
    return null;
  }
}

function runCommand(raw) {
  const command = cleanCommand(raw);
  if (!command) {
    reply("Wala akong narinig na utos. Pindutin ang mikropono at magsalita.");
    return;
  }

  if (commandInput) commandInput.value = command;
  const lower = command.toLocaleLowerCase("fil-PH");
  const now = new Date();

  if (/^(oras|anong oras|what time is it|time|unsay oras|unsa orasa)\??$/.test(lower)) {
    reply("Ang oras ngayon ay " + now.toLocaleTimeString("fil-PH", { hour: "numeric", minute: "2-digit" }) + ".");
    return;
  }

  if (/^(petsa|anong petsa|date|what is the date|today|karong adlawa)\??$/.test(lower)) {
    reply("Ngayon ay " + now.toLocaleDateString("fil-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" }) + ".");
    return;
  }

  if (/^(hello|hi|hey|kumusta|kamusta|kumosta|maayong buntag|maayong hapon|maayong gabii|good morning|good afternoon|good evening)\b/.test(lower)) {
    reply("HI BOSS INET AKO ANG EYONG KONSINSYA ANONG MA E TOTOLONG KO");
    return;
  }

  if (/^(salamat|thank you|thanks|daghang salamat)\b/.test(lower)) {
    reply("Walang anuman! Amping kanunay. Nandito lang ang INET AI para tumulong.");
    return;
  }

  if (/^(tulong|help|ano ang kaya mo|unsa imong mahimo|what can you do)\??$/.test(lower)) {
    reply("Ako si INET AI. Nakakonekta ako sa online AI brain kapag tama ang server URL at access token. Kaya kong tumulong sa tanong, programming, research, at iba pang gawain.");
    return;
  }

  const mathText = command
    .replace(/^(magkano ang|compute|calculate|kalkulahin|kuwentahin|kwentahin)\s*/i, "")
    .replace(/^(plus|add)\s+/i, "")
    .replace(/plus/gi, "+").replace(/minus/gi, "-")
    .replace(/times|multiplied by/gi, "*")
    .replace(/divided by|divide/gi, "/")
    .replace(/percent/gi, "%");
  if (/^(magkano ang|compute|calculate|kalkulahin|kuwentahin|kwentahin)\s*/i.test(command) || /^[0-9.\s()+*/%-]+$/.test(command)) {
    const value = calculate(mathText);
    if (value !== null) {
      reply("Ang sagot ay " + value + ".");
      return;
    }
  }

  const googleMatch = command.match(/^(?:hanapin sa google|search sa google|google search|search google|google|hanapin|search)\s+(.+)$/i);
  if (googleMatch) {
    const query = googleMatch[1].trim();
    reply("Hinahanap ko sa Google ang " + query + ".");
    window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(query);
    return;
  }

  const openMatch = command.match(/^(?:buksan|open)\s+(google|youtube|facebook|messenger)$/i);
  if (openMatch) {
    const sites = {
      google: "https://www.google.com/",
      youtube: "https://www.youtube.com/",
      facebook: "https://www.facebook.com/",
      messenger: "https://www.messenger.com/"
    };
    const site = openMatch[1].toLowerCase();
    reply("Binubuksan ko ang " + site + ".");
    window.location.href = sites[site];
    return;
  }

  askInetAI(command);
}

function showRecognitionError(error) {
  const messages = {
    "not-allowed": "Walang microphone permission. Payagan ang Microphone sa site settings ng Chrome.",
    "service-not-allowed": "Hindi pinayagan ang voice service. Tingnan ang microphone permission at Google voice service.",
    "audio-capture": "Hindi makita ang microphone. Tingnan kung may ibang app na gumagamit nito.",
    "no-speech": "Walang boses na narinig. Pindutin ang mikropono at magsalita agad.",
    "network": "May problema sa koneksyon habang kinikilala ang boses. Subukan ulit kapag online.",
    "language-not-supported": "Hindi suportado ang Filipino voice recognition sa browser na ito. Subukan ang English.",
    "aborted": "Itinigil ang pakikinig."
  };
  setStatus(messages[error] || ("Hindi gumana ang voice recognition (" + error + "). Subukan ulit o i-type ang utos."));
}

function stopRecognitionAfterSpeech() {
  if (!recognition || !isListening) return;
  try {
    recognition.stop();
  } catch (_) {
    // Browser may already have stopped listening.
  }
}

if (micButton) {
  micButton.disabled = false;

  if (SpeechRecognition) {
    try {
      recognition = new SpeechRecognition();
      recognition.lang = "fil-PH";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        isListening = true;
        finalTranscript = "";
        interimTranscript = "";
        recognitionError = "";
        commandHandled = false;
        micButton.classList.add("listening");
        micButton.setAttribute("aria-label", "Nakikinig ang INET AI");
        setStatus("Nakikinig ako. Magsalita ngayon; awtomatiko akong hihinto kapag tapos ka na.");
        maxListenTimer = setTimeout(() => {
          if (!finalTranscript && !interimTranscript) {
            setStatus("Wala pa akong naririnig. Subukan ulit at magsalita agad pagkatapos pindutin ang mikropono.");
          }
          stopRecognitionAfterSpeech();
        }, 12000);
      };

      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result && result[0] ? result[0].transcript : "";
          if (result.isFinal) finalText += text + " ";
          else interimText += text + " ";
        }

        if (finalText.trim()) finalTranscript = finalText.trim();
        interimTranscript = interimText.trim();

        const visibleText = (finalTranscript + " " + interimTranscript).trim();
        if (visibleText) {
          setStatus("Naririnig ko: " + visibleText + " — pinoproseso ko na.");
          if (silenceTimer) clearTimeout(silenceTimer);
          silenceTimer = setTimeout(stopRecognitionAfterSpeech, 1800);
        }
        if (finalText.trim()) stopRecognitionAfterSpeech();
      };

      recognition.onerror = (event) => {
        recognitionError = event.error || "unknown";
        showRecognitionError(recognitionError);
      };

      recognition.onnomatch = () => setStatus("Hindi ko maintindihan ang sinabi mo. Subukan ulit.");

      recognition.onend = () => {
        clearListeningTimers();
        isListening = false;
        micButton.classList.remove("listening");
        micButton.setAttribute("aria-label", "Magsalita");

        const transcript = (finalTranscript || interimTranscript).trim();
        if (transcript && !commandHandled) {
          commandHandled = true;
          setStatus("Nakuha ko na ang sinabi mo. Pinoproseso ko...");
          runCommand(transcript);
        } else if (!transcript && !recognitionError) {
          setStatus("Wala akong narinig. Pindutin ang mikropono nang isang beses at magsalita.");
        }
      };
    } catch (error) {
      recognition = null;
      setStatus("Hindi maihanda ang microphone: " + error.message);
    }
  } else {
    setStatus("Hindi suportado ng browser na ito ang voice recognition. Buksan ang INET AI sa Google Chrome at tiyaking online.");
  }

  micButton.addEventListener("click", () => {
    if (!window.isSecureContext) {
      setStatus("Kailangan buksan ang INET AI gamit ang HTTPS.");
      return;
    }
    if (!recognition) {
      setStatus("Hindi available ang voice recognition. Subukan ang Google Chrome; maaari mo ring i-type ang utos.");
      return;
    }
    if (isListening) {
      setStatus("Nakikinig pa ako. Ituloy mo lang ang pagsasalita; hindi mo na kailangang pindutin ulit.");
      return;
    }

    setStatus("Binubuksan ang mikropono...");
    try {
      recognition.start();
    } catch (error) {
      setStatus(error.name === "InvalidStateError"
        ? "Nagsisimula pa ang microphone. Maghintay sandali."
        : "Hindi mabuksan ang microphone: " + error.message + ". Tingnan ang site permissions.");
    }
  });
}

if (sendButton) {
  sendButton.addEventListener("click", () => runCommand(commandInput ? commandInput.value : ""));
}
if (commandInput) {
  commandInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runCommand(commandInput.value);
  });
}

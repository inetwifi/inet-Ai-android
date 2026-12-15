"use strict";

const micButton = document.getElementById("micButton");
const sendButton = document.getElementById("sendButton");
const commandInput = document.getElementById("command");
const statusText = document.getElementById("status");
const answerText = document.getElementById("answer");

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
    .replace(/^(hey\\s+)?inet\\s+ai[\\s,]*/i, "")
    .trim();
}

function calculate(expression) {
  const source = expression.replace(/,/g, "").replace(/\\s+/g, "");
  if (!/^[0-9+*/().%-]+$/.test(source)) return null;
  const tokens = source.match(/(?:\\d+(?:\\.\\d*)?|\\.\\d+|[()+*/%-])/g);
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

  if (/^(oras|anong oras|what time is it|time|unsay oras|unsa orasa)\\??$/.test(lower)) {
    reply("Ang oras ngayon ay " + now.toLocaleTimeString("fil-PH", { hour: "numeric", minute: "2-digit" }) + ".");
    return;
  }

  if (/^(petsa|anong petsa|date|what is the date|today|karong adlawa)\\??$/.test(lower)) {
    reply("Ngayon ay " + now.toLocaleDateString("fil-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" }) + ".");
    return;
  }

  if (/^(hello|hi|hey|kumusta|kamusta|maayong buntag|maayong hapon|maayong gabii|good morning|good afternoon|good evening)\\b/.test(lower)) {
    reply("Kumusta! Maayong adlaw! Ako ang INET AI. Ano ang maitutulong ko?");
    return;
  }

  if (/^(salamat|thank you|thanks|daghang salamat)\\b/.test(lower)) {
    reply("Walang anuman! Amping kanunay. Nandito lang ang INET AI para tumulong.");
    return;
  }

  if (/^(tulong|help|ano ang kaya mo|unsa imong mahimo|what can you do)\\??$/.test(lower)) {
    reply("Sa libreng bersyon, kaya kong sumagot sa simpleng pagbati, sabihin ang oras at petsa, magkalkula, at magbukas ng Google kapag inutusan mo. Hindi pa ako nakakonekta sa online AI na kayang sumagot sa lahat ng tanong.");
    return;
  }

  const mathText = command
    .replace(/^(magkano ang|compute|calculate|kalkulahin|kuwentahin|kwentahin)\\s*/i, "")
    .replace(/^(plus|add)\\s+/i, "")
    .replace(/plus/gi, "+").replace(/minus/gi, "-")
    .replace(/times|multiplied by/gi, "*")
    .replace(/divided by|divide/gi, "/")
    .replace(/percent/gi, "%");
  if (/^(magkano ang|compute|calculate|kalkulahin|kuwentahin|kwentahin)\\s*/i.test(command) || /^[0-9.\\s()+*/%-]+$/.test(command)) {
    const value = calculate(mathText);
    if (value !== null) {
      reply("Ang sagot ay " + value + ".");
      return;
    }
  }

  const googleMatch = command.match(/^(?:hanapin sa google|search sa google|google search|search google|google|hanapin|search)\\s+(.+)$/i);
  if (googleMatch) {
    const query = googleMatch[1].trim();
    reply("Hinahanap ko sa Google ang " + query + ".");
    window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(query);
    return;
  }

  const openMatch = command.match(/^(?:buksan|open)\\s+(google|youtube|facebook|messenger)$/i);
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

  reply("Narinig ko: " + command + ". Pasensya na, limitado pa ang libreng INET AI at hindi pa nakakonekta sa online AI. Subukan mong sabihin: oras, petsa, magkalkula, tulong, o hanapin sa Google ang isang bagay.");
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

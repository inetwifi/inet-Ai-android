"use strict";

const micButton = document.getElementById("micButton");
const sendButton = document.getElementById("sendButton");
const commandInput = document.getElementById("command");
const statusText = document.getElementById("status");
const answerText = document.getElementById("answer");

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let isListening = false;

function setStatus(message) {
  if (statusText) statusText.textContent = message;
}

function speak(message) {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "fil-PH";
  window.speechSynthesis.speak(utterance);
}

function runCommand(raw) {
  const command = String(raw || "").trim();
  if (!command) {
    answerText.textContent = "Wala akong narinig na utos. Subukan ulit.";
    return;
  }

  commandInput.value = command;
  const lower = command.toLocaleLowerCase("fil-PH");

  if (/^(oras|time)\b/.test(lower)) {
    const message = "Ang oras ngayon ay " +
      new Date().toLocaleTimeString("fil-PH", { hour: "numeric", minute: "2-digit" }) + ".";
    answerText.textContent = message;
    speak(message);
    return;
  }

  if (/^(hello|hi|kumusta)\b/.test(lower)) {
    const message = "Kumusta! Ako ang INET AI. Ano ang maitutulong ko?";
    answerText.textContent = message;
    speak(message);
    return;
  }

  let query = command
    .replace(/^hey\s+inet[\s,]*/i, "")
    .replace(/^(inet ai[\s,]*)?/i, "")
    .replace(/^(hanapin sa google|search sa google|google|hanapin|search)\s*/i, "")
    .trim();

  if (!query) query = command;
  answerText.textContent = "Binubuksan ko ang Google para hanapin: " + query;
  speak("Hinahanap ko sa Google ang " + query);

  // Open the search in the current tab to avoid popup blocking after voice recognition.
  window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(query);
}

function showRecognitionError(error) {
  const messages = {
    "not-allowed": "Walang microphone permission. Payagan ang Microphone sa site settings ng Chrome.",
    "service-not-allowed": "Hindi pinayagan ang voice service. Tingnan ang microphone permission at Google voice service.",
    "audio-capture": "Hindi makita ang microphone. Tingnan kung may ibang app na gumagamit nito.",
    "no-speech": "Walang boses na narinig. Pindutin ulit at magsalita nang malinaw.",
    "network": "May problema sa koneksyon habang kinikilala ang boses. Subukan ulit kapag online.",
    "language-not-supported": "Hindi suportado ang Filipino voice recognition sa browser na ito. Subukan ang English.",
    "aborted": "Itinigil ang pakikinig. Pindutin ulit kung gusto mong magsalita."
  };
  setStatus(messages[error] || ("Hindi gumana ang voice recognition (" + error + "). Subukan ulit o i-type ang utos."));
}

if (micButton) {
  // Do not disable the button silently: always give visible feedback when tapped.
  micButton.disabled = false;

  if (SpeechRecognition) {
    try {
      recognition = new SpeechRecognition();
      recognition.lang = "fil-PH";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        isListening = true;
        micButton.classList.add("listening");
        micButton.setAttribute("aria-label", "Itigil ang pakikinig");
        setStatus("Nakikinig ako. Magsalita ngayon.");
      };

      recognition.onresult = (event) => {
        const transcript = event.results && event.results[0] && event.results[0][0]
          ? event.results[0][0].transcript : "";
        setStatus(transcript ? "Narinig ko: " + transcript : "Hindi malinaw ang iyong sinabi. Subukan ulit.");
        if (transcript) runCommand(transcript);
      };

      recognition.onerror = (event) => {
        showRecognitionError(event.error || "unknown");
      };

      recognition.onnomatch = () => {
        setStatus("Hindi ko maintindihan ang sinabi mo. Subukan ulit.");
      };

      recognition.onend = () => {
        isListening = false;
        micButton.classList.remove("listening");
        micButton.setAttribute("aria-label", "Magsalita");
      };
    } catch (error) {
      recognition = null;
      setStatus("Hindi maihanda ang microphone: " + error.message);
    }
  } else {
    setStatus("Hindi suportado ng browser na ito ang voice recognition. Buksan ang site sa Google Chrome at tiyaking online. Maaari mo pa ring i-type ang utos.");
  }

  micButton.addEventListener("click", () => {
    if (!window.isSecureContext) {
      setStatus("Kailangan buksan ang INET AI gamit ang HTTPS. Gamitin ang GitHub Pages link na nagsisimula sa https://.");
      return;
    }
    if (!recognition) {
      setStatus("Hindi available ang voice recognition sa browser na ito. Subukan ang Google Chrome; maaari mo ring i-type ang utos.");
      return;
    }
    if (isListening) {
      try { recognition.stop(); } catch (_) {}
      return;
    }

    setStatus("Sinusubukan buksan ang microphone...");
    try {
      recognition.start();
    } catch (error) {
      if (error.name === "InvalidStateError") {
        setStatus("Nagsisimula pa ang microphone. Maghintay sandali at subukan ulit.");
      } else {
        setStatus("Hindi mabuksan ang microphone: " + error.message + ". Tingnan ang site permissions.");
      }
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

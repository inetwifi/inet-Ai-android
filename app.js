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

function runCommand(raw) {
  const command = String(raw || "").trim();
  if (!command) {
    answerText.textContent = "Wala akong narinig na utos. Pindutin ang mikropono at magsalita.";
    return;
  }

  if (commandInput) commandInput.value = command;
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
  window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(query);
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
  } catch (error) {
    // onend will still reset the button if the browser has already stopped.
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
        // Safety timeout: the user never needs to tap the microphone again to finish.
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
        if (interimText.trim()) interimTranscript = interimText.trim();

        const visibleText = (finalTranscript + " " + interimTranscript).trim();
        if (visibleText) {
          setStatus("Naririnig ko: " + visibleText + " — sandali, pinoproseso ko na.");
          // Stop automatically after a short pause in speech.
          if (silenceTimer) clearTimeout(silenceTimer);
          silenceTimer = setTimeout(stopRecognitionAfterSpeech, 1800);
        }

        // A final result means the phrase is complete; stop without another button tap.
        if (finalText.trim()) stopRecognitionAfterSpeech();
      };

      recognition.onerror = (event) => {
        recognitionError = event.error || "unknown";
        showRecognitionError(recognitionError);
      };

      recognition.onnomatch = () => {
        setStatus("Hindi ko maintindihan ang sinabi mo. Subukan ulit.");
      };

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
      // Ignore a second tap: speech will stop automatically after the user pauses.
      setStatus("Nakikinig pa ako. Ituloy mo lang ang pagsasalita; hindi mo na kailangang pindutin ulit.");
      return;
    }

    setStatus("Binubuksan ang mikropono...");
    try {
      recognition.start();
    } catch (error) {
      if (error.name === "InvalidStateError") {
        setStatus("Nagsisimula pa ang microphone. Maghintay sandali.");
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

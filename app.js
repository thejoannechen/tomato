const startBtn = document.getElementById("start-btn");
const countdownEl = document.getElementById("countdown");
const timerEl = document.getElementById("timer");
const statusEl = document.getElementById("status");
const modePill = document.getElementById("mode-pill");
const modeGrid = document.getElementById("mode-grid");
const musicToggle = document.getElementById("music-toggle");
const soundStatus = document.getElementById("sound-status");
const soundOptionInputs = document.querySelectorAll(".sound-options input");
const switchLabel = document.querySelector(".switch-label");

let focusMinutes = 25;
let breakMinutes = 5;

let timerId = null;
let secondsLeft = focusMinutes * 60;
let isFocus = true;
let isCountingDown = false;

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimerDisplay() {
  timerEl.textContent = formatTime(secondsLeft);
}

function setMode(focusMode) {
  isFocus = focusMode;
  const label = focusMode ? `Focus ${focusMinutes}` : `Break ${breakMinutes}`;
  modePill.textContent = label;
  statusEl.textContent = focusMode
    ? "Your only job: begin. The rest will follow."
    : "Break time. Breathe, stretch, hydrate.";
  secondsLeft = (focusMode ? focusMinutes : breakMinutes) * 60;
  updateTimerDisplay();
}

function beep() {
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 760;
  gainNode.gain.value = 0.08;
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.2);
}

function countdownStart() {
  if (isCountingDown || timerId) {
    return;
  }
  isCountingDown = true;
  startBtn.disabled = true;
  let count = 3;
  countdownEl.textContent = String(count);
  statusEl.textContent = "Tiny start. You are safe to begin.";
  beep();
  const countdownId = setInterval(() => {
    count -= 1;
    if (count === 0) {
      clearInterval(countdownId);
      countdownEl.textContent = "Go";
      beep();
      setTimeout(() => {
        countdownEl.textContent = "Focused";
        startTimer();
        isCountingDown = false;
      }, 500);
      return;
    }
    countdownEl.textContent = String(count);
    beep();
  }, 900);
}

function startTimer() {
  timerId = setInterval(() => {
    secondsLeft -= 1;
    updateTimerDisplay();
    if (secondsLeft <= 0) {
      clearInterval(timerId);
      timerId = null;
      handleTimerEnd();
    }
  }, 1000);
}

function handleTimerEnd() {
  beep();
  if (isFocus) {
    setMode(false);
  } else {
    setMode(true);
  }
  startBtn.disabled = false;
}

modeGrid.addEventListener("click", (event) => {
  const target = event.target.closest(".chip");
  if (!target) {
    return;
  }
  document.querySelectorAll(".chip").forEach((chip) => chip.classList.remove("active"));
  target.classList.add("active");
  focusMinutes = Number(target.dataset.focus);
  breakMinutes = Number(target.dataset.break);
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  isCountingDown = false;
  startBtn.disabled = false;
  setMode(true);
});

let audioContext = null;
let soundNodes = new Map();

function ensureAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioContext;
}

function createNoiseNode(type = "brown") {
  const context = ensureAudioContext();
  const bufferSize = 2 * context.sampleRate;
  const noiseBuffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  let lastOut = 0.0;
  for (let i = 0; i < bufferSize; i += 1) {
    const white = Math.random() * 2 - 1;
    if (type === "brown") {
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5;
    } else {
      output[i] = white;
    }
  }
  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  return noise;
}

function createAmbientNode() {
  const context = ensureAudioContext();
  const osc = context.createOscillator();
  const lfo = context.createOscillator();
  const lfoGain = context.createGain();
  const gain = context.createGain();
  osc.type = "sine";
  osc.frequency.value = 196;
  lfo.type = "sine";
  lfo.frequency.value = 0.2;
  lfoGain.gain.value = 22;
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);
  gain.gain.value = 0.08;
  osc.connect(gain);
  return { osc, lfo, gain };
}

function createLofiNode() {
  const context = ensureAudioContext();
  const osc = context.createOscillator();
  const tremolo = context.createOscillator();
  const tremoloGain = context.createGain();
  const gain = context.createGain();
  osc.type = "triangle";
  osc.frequency.value = 174;
  tremolo.type = "sine";
  tremolo.frequency.value = 1.5;
  tremoloGain.gain.value = 0.05;
  tremolo.connect(tremoloGain);
  tremoloGain.connect(gain.gain);
  gain.gain.value = 0.12;
  osc.connect(gain);
  return { osc, tremolo, gain };
}

function createNatureNode() {
  const context = ensureAudioContext();
  const noise = createNoiseNode("brown");
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  const gain = context.createGain();
  gain.gain.value = 0.06;
  noise.connect(filter);
  filter.connect(gain);
  return { noise, gain };
}

function connectNode(node) {
  const context = ensureAudioContext();
  node.connect(context.destination);
}

function startSound(type) {
  if (soundNodes.has(type)) {
    return;
  }
  if (type === "brown") {
    const noise = createNoiseNode("brown");
    const gain = ensureAudioContext().createGain();
    gain.gain.value = 0.08;
    noise.connect(gain);
    connectNode(gain);
    noise.start();
    soundNodes.set(type, { noise, gain });
    return;
  }
  if (type === "ambient") {
    const { osc, lfo, gain } = createAmbientNode();
    connectNode(gain);
    osc.start();
    lfo.start();
    soundNodes.set(type, { osc, lfo, gain });
    return;
  }
  if (type === "lofi") {
    const { osc, tremolo, gain } = createLofiNode();
    connectNode(gain);
    osc.start();
    tremolo.start();
    soundNodes.set(type, { osc, tremolo, gain });
    return;
  }
  if (type === "nature") {
    const { noise, gain } = createNatureNode();
    connectNode(gain);
    noise.start();
    soundNodes.set(type, { noise, gain });
  }
}

function stopSound(type) {
  const node = soundNodes.get(type);
  if (!node) {
    return;
  }
  Object.values(node).forEach((source) => {
    if (source.stop) {
      try {
        source.stop();
      } catch (_) {
        // ignore
      }
    }
    if (source.disconnect) {
      source.disconnect();
    }
  });
  soundNodes.delete(type);
}

function stopAllSounds() {
  Array.from(soundNodes.keys()).forEach(stopSound);
}

function updateSoundscape() {
  if (!musicToggle.checked) {
    stopAllSounds();
    soundStatus.textContent = "Sound is off.";
    if (switchLabel) {
      switchLabel.textContent = "Off";
    }
    return;
  }
  const context = ensureAudioContext();
  if (context.state === "suspended") {
    context.resume();
  }
  const selected = Array.from(soundOptionInputs)
    .filter((input) => input.checked)
    .map((input) => input.value);
  if (selected.length === 0) {
    stopAllSounds();
    soundStatus.textContent = "Pick at least one style.";
    return;
  }
  soundStatus.textContent = "Sound is playing.";
  if (switchLabel) {
    switchLabel.textContent = "On";
  }
  const active = new Set(selected);
  soundNodes.forEach((_value, key) => {
    if (!active.has(key)) {
      stopSound(key);
    }
  });
  selected.forEach(startSound);
}

musicToggle.addEventListener("change", updateSoundscape);
soundOptionInputs.forEach((input) => {
  input.addEventListener("change", () => {
    if (input.checked && !musicToggle.checked) {
      musicToggle.checked = true;
    }
    updateSoundscape();
  });
});

startBtn.addEventListener("click", countdownStart);

window.addEventListener("load", () => {
  setMode(true);
  document.querySelectorAll(".panel, .stage").forEach((el) => {
    el.classList.add("fade-in");
  });
});

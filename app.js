const themeSwitch = document.getElementById("dark-mode");
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

function syncThemeSwitch() {
    const theme = document.documentElement.style.colorScheme;
    themeSwitch.checked = theme ? theme === "dark" : systemTheme.matches;
}

syncThemeSwitch();
systemTheme.addEventListener("change", syncThemeSwitch);
themeSwitch.addEventListener("change", () => {
    const theme = themeSwitch.checked ? "dark" : "light";
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("timers-theme", theme);
});

let timers = JSON.parse(localStorage.getItem("timers")) || [];
let intervals = {}
timers.forEach(timer => {
    if (timer.running) {
        timer.time = Math.floor((Date.now() - timer.startTime) / 1000);
        scheduleTicks(timer);
    }
});
render();
let nextId = timers.length > 0 ? Math.max(...timers.map(t => t.id)) + 1 : 0;

function saveTimers() {
    localStorage.setItem("timers", JSON.stringify(timers));
}

function scheduleTicks(timer) {
    intervals[timer.id] = setInterval(() => {
        timer.time = Math.floor((Date.now() - timer.startTime) / 1000);
        saveTimers();
        document.getElementById(`timer-${timer.id}`).textContent = formatTime(timer.time);
        updateTotalTime();
    }, 1000);
}

function updateTotalTime() {
    const total = document.getElementById("total-time");
    total.hidden = timers.length < 2;
    if (!total.hidden) {
        const seconds = timers.reduce((sum, timer) => sum + timer.time, 0);
        total.querySelector("strong").textContent = formatTime(seconds);
    }
}

function render() {
    const app = document.getElementById("app");
    const buttons = document.getElementById("buttons");
    updateTotalTime();
    app.innerHTML = "";
    buttons.innerHTML = "<button class=\"material-button\" onclick=\"addTimer()\">New timer</button>";

    if (timers.length > 1) {
        buttons.innerHTML += `
            <button class="material-button start-button" onclick="startAll()">Start all</button>
            <button class="material-button pause-button" onclick="pauseAll()">Pause all</button>
            <button class="material-button" onclick="resetAll()">Reset all</button>
            <button class="material-button danger" onclick="deleteAll()">Delete all</button>
        `;
    }

    timers.forEach(timer => {
        const div = document.createElement("div");
        div.className = "timer-card";
        const nameHTML = timer.editing
            ? `<input
                id="timer-name-${timer.id}"
                aria-label="Timer name"
                onkeydown="handleNameKey(event, ${timer.id})"
                onblur="saveName(${timer.id}, this.value)"
            />`
            : `<div class="timer-heading">
                <h3 onclick="editTimer(${timer.id})"></h3>
                <button type="button" class="edit-name" title="Edit timer name"
                    aria-label="Edit timer name" onclick="editTimer(${timer.id})">✎</button>
            </div>`;

        div.innerHTML = `
      ${nameHTML}
      <p class="timer-time" id="timer-${timer.id}">${formatTime(timer.time)}</p>
      
      <textarea maxlength="150" placeholder="comments..." oninput="updateNotes(${timer.id}, this.value)">${timer.notes}</textarea>
      <small>${timer.notes.length}/150</small>
      <div class="timer-actions">
        <button
          class="timer-toggle ${timer.running ? "pause-button" : "start-button"}"
          onclick="toggleTimer(${timer.id})"
        >
          <span class="timer-toggle-icon" aria-hidden="true">${timer.running ? "" : "▶"}</span>
          <span>${timer.running ? "Pause" : "Start"}</span>
        </button>
        <button class="material-button" onclick="editTime(${timer.id})">Edit time</button>
        <button class="material-button" onclick="resetTimer(${timer.id})">Reset</button>
        <button class="material-button danger" onclick="deleteTimer(${timer.id})">Delete</button>
      </div>
    `;

        app.appendChild(div);
        if (timer.editing) {
            div.querySelector("input").value = timer.name;
        } else {
            div.querySelector("h3").textContent = timer.name;
        }

        div.querySelector("textarea").value = timer.notes;
    });
}

function addTimer() {
    timers.push({
        id: nextId++,
        name: "Timer " + nextId,
        time: 0,
        running: false,
        startTime: null,
        notes: "",
        editing: false
    });

    saveTimers();
    render();
}

function startAll() {
    timers.forEach(timer => {
        if (!timer.running) {
            startTimer(timer.id);
        }
    });
}

function pauseAll() {
    timers.forEach(timer => {
        if (timer.running) {
            pauseTimer(timer.id);
        }
    });
}

function resetAll() {
    timers.forEach(timer => {
        resetTimer(timer.id);
    });
}

function deleteAll() {
    stopAllIntervals()
    timers = [];
    saveTimers();
    render();
}

function editTimer(id) {
    const timer = timers.find(t => t.id === id);
    timer.editing = true;

    render();
    const input = document.getElementById(`timer-name-${id}`);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
}

function editTime(id) {
    const timer = timers.find(t => t.id === id);
    const dialog = document.getElementById("time-editor");
    const input = dialog.querySelector("input");
    const seconds = timer.running ? Math.floor((Date.now() - timer.startTime) / 1000) : timer.time;

    dialog.dataset.timerId = id;
    dialog.querySelector("h2").textContent = "Edit time · " + timer.name;
    input.value = formatTime(seconds);
    dialog.showModal();
    input.select();
}

function saveEditedTime(form) {
    const id = Number(form.closest("dialog").dataset.timerId);
    const timer = timers.find(t => t.id === id);
    const [hours, minutes, seconds] = form.elements.duration.value.split(":").map(Number);
    const elapsed = hours * 3600 + minutes * 60 + seconds;

    timer.time = elapsed;
    if (timer.running) {
        timer.startTime = Date.now() - elapsed * 1000;
    }
    saveTimers();
    document.getElementById(`timer-${id}`).textContent = formatTime(elapsed);
    updateTotalTime();
}

function toggleTimer(id) {
    const timer = timers.find(t => t.id === id);

    if (timer.running) {
        pauseTimer(id);
    } else {
        startTimer(id);
    }
}

function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function startTimer(id) {
    const timer = timers.find(t => t.id === id);

    if (timer.running) return;

    timer.running = true;
    timer.startTime = Date.now() - timer.time * 1000;
    saveTimers();
    scheduleTicks(timer);
    render()
}

function pauseTimer(id) {
    const timer = timers.find(t => t.id === id);

    if (!timer.running) return;

    clearInterval(intervals[id]);
    delete intervals[id];

    const now = Date.now();
    timer.time = Math.floor((now - timer.startTime) / 1000);

    timer.running = false;
    timer.startTime = null;

    saveTimers();

    render()
}

function resetTimer(id) {
    const timer = timers.find(t => t.id === id);

    clearInterval(intervals[id]);
    delete intervals[id];
    timer.running = false;
    timer.time = 0;

    saveTimers();
    render();
}

function deleteTimer(id) {
    timers.find(t => t.id === id);

    clearInterval(intervals[id]);
    delete intervals[id];
    timers = timers.filter(t => t.id !== id);

    saveTimers();
    render();
}

function updateNotes(id, value) {
    const timer = timers.find(t => t.id === id);

    timer.notes = value.slice(0, 150);

    saveTimers();
}

function saveName(id, value) {
    const timer = timers.find(t => t.id === id);

    timer.name = value;
    timer.editing = false;

    saveTimers();
    render();
}

function handleNameKey(e) {
    if (e.key === "Enter") {
        e.target.blur();
    }
}

function stopAllIntervals() {
    Object.values(intervals).forEach(clearInterval);
    intervals = {};
}

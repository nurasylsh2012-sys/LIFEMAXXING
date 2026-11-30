const STORAGE_KEY = "lifemaxxing_os_v2";

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

const defaultData = {
  tasks: [
    {id:1,title:"SAT preparation",time:"Study",done:false},
    {id:2,title:"English reading",time:"Learning",done:false},
    {id:3,title:"Work on AI project",time:"Projects",done:false},
    {id:4,title:"Read a book",time:"Personal",done:false},
    {id:5,title:"Physical activity",time:"Body",done:false}
  ],
  habits: [
    {id:1,title:"Read for 30 minutes",time:"08:00",duration:30,startDate:todayKey(),completedDates:[]},
    {id:2,title:"Learn English vocabulary",time:"16:00",duration:30,startDate:todayKey(),completedDates:[]},
    {id:3,title:"Exercise or walk",time:"18:00",duration:30,startDate:todayKey(),completedDates:[]}
  ],
  goals: [
    {id:1,title:"Reach SAT 1500+",progress:10},
    {id:2,title:"Build a real AI product",progress:15},
    {id:3,title:"Improve chess rating",progress:20}
  ],
  events: [],
  sleepEntries: [],
  theme:"light"
};

function loadData(){
  try{
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if(saved && typeof saved === "object"){
      const result = {...defaultData,...saved};

      result.tasks = Array.isArray(saved.tasks) ? saved.tasks : structuredClone(defaultData.tasks);
      result.habits = Array.isArray(saved.habits) ? saved.habits : structuredClone(defaultData.habits);
      result.goals = Array.isArray(saved.goals) ? saved.goals : structuredClone(defaultData.goals);
      result.events = Array.isArray(saved.events) ? saved.events : [];
      result.sleepEntries = Array.isArray(saved.sleepEntries) ? saved.sleepEntries : [];

      result.habits = result.habits.map(h=>({
        ...h,
        time:h.time || "09:00",
        duration:Number(h.duration) || 30,
        startDate:h.startDate || todayKey(),
        completedDates:Array.isArray(h.completedDates)
          ? h.completedDates
          : (h.done ? [todayKey()] : [])
      }));

      return result;
    }
  }catch(e){
    console.error("Could not load data:",e);
  }

  return structuredClone(defaultData);
}

let data = loadData();
let currentPage = "dashboard";
let selectedScheduleDate = todayKey();
let editingEventId = null;

function saveData(){
  localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
}

function escapeHTML(value){
  return String(value).replace(/[&<>"']/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#039;"
  })[c]);
}

function showToast(message){
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(()=>{
    toast.classList.remove("show");
  },2200);
}

function getProgress(){
  if(!data.tasks.length)return 0;
  return Math.round(data.tasks.filter(t=>t.done).length/data.tasks.length*100);
}

function getDate(){
  return new Date().toLocaleDateString("en-US",{
    weekday:"long",
    month:"long",
    day:"numeric",
    year:"numeric"
  });
}

function dateString(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function getHabitDays(h){
  return (h.completedDates||[]).length;
}

function isHabitDoneToday(h){
  return (h.completedDates||[]).includes(todayKey());
}

function getHabitProgress(h){
  const start = new Date(h.startDate+"T00:00:00");
  const today = new Date(todayKey()+"T00:00:00");
  const elapsed = Math.max(0,Math.floor((today-start)/86400000)+1);
  return Math.min(100,Math.round(Math.min(elapsed,h.duration)/h.duration*100));
}

function getHabitStreak(h){
  let streak = 0;
  const completed = new Set(h.completedDates||[]);
  const d = new Date();

  if(!completed.has(todayKey()))d.setDate(d.getDate()-1);

  while(completed.has(dateString(d))){
    streak++;
    d.setDate(d.getDate()-1);
  }

  return streak;
}

function renderIcons(){
  if(window.lucide)lucide.createIcons();
}


// SLEEP MODE

function formatSleepDuration(minutes){
  const hours = Math.floor(minutes/60);
  const mins = minutes%60;
  return `${hours}h ${String(mins).padStart(2,"0")}m`;
}

function getSleepMinutes(bedtime,wakeTime){
  const [bh,bm] = bedtime.split(":").map(Number);
  const [wh,wm] = wakeTime.split(":").map(Number);
  let start = bh*60+bm;
  let end = wh*60+wm;
  if(end<=start)end+=1440;
  return end-start;
}

function sleepPage(){
  const entries = [...(data.sleepEntries||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const latest = entries[0];
  const lastSevenDates = [];

  for(let i=6;i>=0;i--){
    const d = new Date();
    d.setDate(d.getDate()-i);
    lastSevenDates.push(dateString(d));
  }

  const recent = lastSevenDates.map(date=>entries.find(e=>e.date===date)).filter(Boolean);
  const avg = recent.length ? Math.round(recent.reduce((sum,e)=>sum+e.minutes,0)/recent.length) : 0;

  const chart = lastSevenDates.map(date=>{
    const d = new Date(date+"T12:00:00");
    const entry = entries.find(e=>e.date===date);
    const minutes = entry ? entry.minutes : 0;
    const height = Math.min(100,minutes/600*100);

    return `<div class="sleep-chart-day">
      <div class="sleep-chart-bar-wrap"><div class="sleep-chart-bar" style="height:${height}%"></div></div>
      <strong>${entry ? formatSleepDuration(minutes) : "—"}</strong>
      <small>${d.toLocaleDateString("en-US",{weekday:"short"})}</small>
    </div>`;
  }).join("");

  return `
  <div class="page-heading">
    <div><h1>Sleep Mode</h1><p>Track your sleep duration and understand your weekly routine.</p></div>
  </div>

  <div class="sleep-hero">
    <div class="card sleep-main-card">
      <div class="card-title">LATEST SLEEP SESSION</div>
      <div class="sleep-duration">${latest ? formatSleepDuration(latest.minutes) : "—"}</div>
      <div class="card-subtitle">${latest ? `Wake-up date: ${new Date(latest.date+"T12:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})}` : "Add your first sleep record to get started."}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${latest ? Math.min(100,latest.minutes/600*100) : 0}%"></div></div>
      <div class="progress-footer"><span>Sleep duration</span><span>${latest ? `${Math.round(latest.minutes/60*10)/10} hours` : "No data yet"}</span></div>
    </div>

    <div class="card">
      <div class="card-title">Log your sleep</div>
      <div class="card-subtitle">Enter the time you went to bed and woke up.</div>
      <form class="sleep-form" onsubmit="addSleepEntry(event)">
        <div class="habit-field">
          <label for="sleepDate">Wake-up date</label>
          <input class="form-input" id="sleepDate" type="date" value="${todayKey()}" required>
        </div>
        <div class="habit-field">
          <label for="sleepBedtime">Bedtime</label>
          <input class="form-input" id="sleepBedtime" type="time" value="23:00" required>
        </div>
        <div class="habit-field">
          <label for="sleepWakeTime">Wake-up time</label>
          <input class="form-input" id="sleepWakeTime" type="time" value="07:00" required>
        </div>
        <button class="primary-btn" type="submit"><i data-lucide="plus"></i>Save sleep</button>
      </form>
    </div>
  </div>

  <div class="sleep-stat-grid">
    <div class="card sleep-stat"><div class="stat-label">7-day average</div><div class="stat-value">${recent.length ? formatSleepDuration(avg) : "—"}</div><div class="stat-note">${recent.length} recorded night${recent.length===1?"":"s"}</div></div>
    <div class="card sleep-stat"><div class="stat-label">Records this week</div><div class="stat-value">${recent.length}/7</div><div class="stat-note">Sleep sessions logged</div></div>
    <div class="card sleep-stat"><div class="stat-label">Latest bedtime</div><div class="stat-value">${latest ? escapeHTML(latest.bedtime) : "—"}</div><div class="stat-note">${latest ? `Wake-up ${escapeHTML(latest.wakeTime)}` : "No record yet"}</div></div>
  </div>

  <div class="card" style="margin-bottom:18px">
    <div class="card-title">Last 7 days</div>
    <div class="card-subtitle">Recorded sleep duration by wake-up date</div>
    ${recent.length ? `<div class="sleep-chart">${chart}</div>` : `<div class="sleep-empty">Your weekly chart will appear after you save sleep records.</div>`}
    <p class="sleep-note">For teenagers, the general recommendation is 8–10 hours of sleep per 24 hours. This tracker records duration only; it does not measure sleep quality or diagnose sleep problems.</p>
  </div>

  <div class="card">
    <div class="card-title">Sleep history</div>
    <div class="card-subtitle">Your saved sleep sessions</div>
    <div class="sleep-history">
      ${entries.length ? entries.map(e=>`
        <div class="sleep-record">
          <div class="sleep-record-icon"><i data-lucide="moon-star"></i></div>
          <div class="sleep-record-main">
            <strong>${new Date(e.date+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"})}</strong>
            <small>${escapeHTML(e.bedtime)} → ${escapeHTML(e.wakeTime)}</small>
          </div>
          <div class="sleep-record-duration">${formatSleepDuration(e.minutes)}</div>
          <button class="delete-btn" title="Delete record" onclick="deleteSleepEntry('${e.id}')"><i data-lucide="trash-2"></i></button>
        </div>`).join("") : `<div class="sleep-empty">No sleep records yet. Add your first one above.</div>`}
    </div>
  </div>`;
}

function addSleepEntry(event){
  event.preventDefault();

  const date = document.getElementById("sleepDate").value;
  const bedtime = document.getElementById("sleepBedtime").value;
  const wakeTime = document.getElementById("sleepWakeTime").value;

  if(!date || !bedtime || !wakeTime)return;

  const minutes = getSleepMinutes(bedtime,wakeTime);

  if(minutes<=0 || minutes>18*60){
    showToast("Please check the times. Sleep duration must be under 18 hours.");
    return;
  }

  const existing = (data.sleepEntries||[]).findIndex(e=>e.date===date);
  const entry = {id:Date.now(),date,bedtime,wakeTime,minutes};

  if(existing>=0)data.sleepEntries[existing]=entry;
  else data.sleepEntries.push(entry);

  saveData();
  navigate("sleep");
  showToast("Sleep record saved!");
}

function deleteSleepEntry(id){
  if(!confirm("Delete this sleep record?"))return;

  data.sleepEntries = (data.sleepEntries||[]).filter(e=>String(e.id)!==String(id));
  saveData();
  navigate("sleep");
  showToast("Sleep record deleted.");
}


// LIFE AREAS

const areas = [
  {name:"Body",page:"body",icon:"activity",progress:60},
  {name:"Sleep",page:"sleep",icon:"moon-star",progress:70},
  {name:"Mind",page:"mind",icon:"brain",progress:75},
  {name:"Projects",page:"projects",icon:"code-2",progress:45},
  {name:"Social",page:"social",icon:"users",progress:80},
  {name:"Lifestyle",page:"body",icon:"sun",progress:65},
  {name:"Discipline",page:"habits",icon:"flame",progress:70},
  {name:"Future",page:"goals",icon:"rocket",progress:55},
  {name:"Learning",page:"mind",icon:"book-open",progress:85}
];


// DASHBOARD

function dashboardPage(){
  const completed = data.tasks.filter(t=>t.done).length;
  const habitsDone = data.habits.filter(isHabitDoneToday).length;
  const progress = getProgress();

  const todayEvents = data.events
    .filter(e=>e.date===todayKey())
    .sort((a,b)=>a.start.localeCompare(b.start));

  return `
  <div class="page-heading">
    <div>
      <h1>Good day, welcome back.</h1>
      <p>Your life, your progress, your system.</p>
    </div>
    <button class="primary-btn" onclick="navigate('planner')">
      <i data-lucide="plus"></i> Add task
    </button>
  </div>

  <div class="stats-grid">
    ${[
      ["Daily progress",progress+"%","trending-up"],
      ["Completed tasks",completed+"/"+data.tasks.length,"check-circle"],
      ["Habits completed",habitsDone+"/"+data.habits.length,"repeat"],
      ["Active goals",data.goals.length,"target"]
    ].map(s=>`
      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">${s[0]}</span>
          <div class="stat-icon"><i data-lucide="${s[2]}"></i></div>
        </div>
        <div class="stat-value">${s[1]}</div>
        <div class="stat-note">Your personal progress</div>
      </div>
    `).join("")}
  </div>

  <div class="dashboard-grid">
    <div class="card progress-card">
      <div class="card-title">YOUR DAILY PERFORMANCE</div>
      <div class="progress-number">${progress}%</div>
      <div class="card-subtitle" style="color:#e4edff">
        Every small step contributes to your progress.
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${progress}%"></div>
      </div>
      <div class="progress-footer">
        <span>${completed} completed</span>
        <span>${data.tasks.length-completed} remaining</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Today's tasks</div>
      <div class="card-subtitle">Your daily priorities</div>
      <div class="task-list">
        ${data.tasks.length ? data.tasks.slice(0,5).map(t=>`
          <label class="task-row ${t.done?"done":""}">
            <input class="task-check" type="checkbox"
              ${t.done?"checked":""}
              onchange="toggleTask(${t.id})">
            <span>${escapeHTML(t.title)}</span>
          </label>
        `).join("") : `<div class="empty-state">No tasks yet.</div>`}
      </div>
    </div>
  </div>

  <div class="card" style="margin-bottom:21px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <div>
        <div class="card-title">Today's schedule</div>
        <div class="card-subtitle">Your upcoming activities</div>
      </div>
      <button class="secondary-btn" onclick="navigate('schedule')">View all →</button>
    </div>

    <div class="schedule-events" style="margin-top:12px">
      ${todayEvents.length ? todayEvents.slice(0,4).map(eventHTML).join("") :
        `<div class="empty-state">No events planned for today.</div>`}
    </div>
  </div>

  <div class="section-heading">Your life areas</div>
  <div class="area-grid">
    ${areas.map(a=>`
      <div class="area-card" onclick="navigate('${a.page}')">
        <div class="area-icon"><i data-lucide="${a.icon}"></i></div>
        <div class="area-name">${a.name}</div>
        <div class="area-percent">${a.progress}%</div>
        <div class="mini-track">
          <div class="mini-fill" style="width:${a.progress}%"></div>
        </div>
      </div>
    `).join("")}
  </div>

  <div class="bottom-grid">
    <div class="card">
      <div class="card-title">Daily habits</div>
      <div class="card-subtitle">Your routines</div>
      <div class="habit-list">
        ${data.habits.slice(0,5).map(h=>`
          <label class="habit-row">
            <input type="checkbox"
              ${isHabitDoneToday(h)?"checked":""}
              onchange="toggleHabit(${h.id})">
            <span>${escapeHTML(h.title)}</span>
          </label>
        `).join("") || `<div class="empty-state">No habits yet.</div>`}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Active goals</div>
      <div class="item-list" style="margin-top:17px">
        ${data.goals.slice(0,4).map(g=>`
          <div class="list-item" onclick="navigate('goals')">
            <i data-lucide="target"></i>
            <span>${escapeHTML(g.title)}</span>
            <strong>${g.progress}%</strong>
          </div>
        `).join("") || `<div class="empty-state">No goals yet.</div>`}
      </div>
    </div>
  </div>`;
}


// DAILY PLANNER

function plannerPage(){
  return `
  <div class="page-heading">
    <div>
      <h1>Daily Planner</h1>
      <p>Organize your day and stay focused.</p>
    </div>
  </div>

  <div class="card panel">
    <div class="card-title">Add a new task</div>
    <form class="form-row" onsubmit="addTask(event)">
      <input class="form-input" id="taskInput"
        placeholder="What do you need to do?"
        maxlength="100" required>
      <button class="primary-btn">
        <i data-lucide="plus"></i>Add task
      </button>
    </form>
  </div>

  <div class="card">
    <div class="card-title">Your tasks (${data.tasks.length})</div>
    <div class="entry-list">
      ${data.tasks.map(t=>`
        <div class="entry">
          <input class="task-check" type="checkbox"
            ${t.done?"checked":""}
            onchange="toggleTask(${t.id})">
          <div class="entry-main">
            <strong style="${t.done?"text-decoration:line-through;color:var(--muted)":""}">
              ${escapeHTML(t.title)}
            </strong>
            <small>${escapeHTML(t.time)}</small>
          </div>
          <button class="delete-btn" onclick="deleteTask(${t.id})">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      `).join("") || `<div class="empty-state">Your planner is empty.</div>`}
    </div>
  </div>`;
}


// HABITS

function habitsPage(){
  const done = data.habits.filter(isHabitDoneToday).length;

  return `
  <div class="page-heading">
    <div>
      <h1>My Habits</h1>
      <p>Build better routines, one day at a time.</p>
    </div>
  </div>

  <div class="card panel">
    <div class="card-title">Create a new habit</div>
    <form class="habit-form" onsubmit="addHabit(event)">
      <input class="form-input" id="habitInput"
        placeholder="e.g. Read 30 minutes"
        maxlength="100" required>

      <div class="habit-form-options">
        <div class="habit-field">
          <label for="habitTime">Daily time</label>
          <input class="form-input" id="habitTime"
            type="time" value="09:00" required>
        </div>
        <div class="habit-field">
          <label for="habitDuration">Duration</label>
          <select class="form-input" id="habitDuration">
            <option value="7">7 days</option>
            <option value="14">14 days</option>
            <option value="30" selected>30 days</option>
            <option value="60">60 days</option>
            <option value="90">90 days</option>
          </select>
        </div>
      </div>

      <button class="primary-btn" type="submit">
        <i data-lucide="plus"></i>Create habit
      </button>
    </form>
  </div>

  <div class="habit-summary">
    <div class="card">
      <div class="stat-label">Total habits</div>
      <div class="stat-value">${data.habits.length}</div>
    </div>
    <div class="card">
      <div class="stat-label">Completed today</div>
      <div class="stat-value">${done}</div>
    </div>
  </div>

  <div class="section-heading">Your habits</div>

  <div class="habit-cards">
    ${data.habits.map(h=>{
      const days = getHabitDays(h);
      const progress = getHabitProgress(h);
      const today = isHabitDoneToday(h);
      const streak = getHabitStreak(h);
      const completed = days>=h.duration;

      return `
      <div class="card habit-detail-card">
        <div class="habit-detail-top">
          <div class="habit-detail-icon"><i data-lucide="repeat"></i></div>
          <button class="delete-btn" onclick="deleteHabit(${h.id})">
            <i data-lucide="trash-2"></i>
          </button>
        </div>

        <h3>${escapeHTML(h.title)}</h3>

        <div class="habit-meta">
          <span><i data-lucide="clock"></i>${escapeHTML(h.time)}</span>
          <span><i data-lucide="calendar"></i>${h.duration} days</span>
          <span><i data-lucide="flame"></i>${streak} day streak</span>
        </div>

        <div class="habit-progress-header">
          <span>Completed days</span>
          <strong>${days}/${h.duration}</strong>
        </div>
        <div class="progress-small">
          <div style="width:${Math.min(100,days/h.duration*100)}%"></div>
        </div>

        <div class="habit-progress-header">
          <span>Time elapsed</span><strong>${progress}%</strong>
        </div>
        <div class="progress-small">
          <div style="width:${progress}%"></div>
        </div>

        <div class="habit-actions">
          ${completed ?
            `<span class="habit-complete">Challenge completed!</span>` :
            `<button class="done-btn ${today?"completed":""}"
              onclick="toggleHabit(${h.id})">
              ${today?"✓ Completed today":"Mark as done"}
            </button>`}
          <span class="habit-meta">${days} completed</span>
        </div>
      </div>`;
    }).join("") || `<div class="card empty-state">No habits yet. Create your first habit above.</div>`}
  </div>`;
}


// GOALS

function goalsPage(){
  return `
  <div class="page-heading">
    <div>
      <h1>My Goals</h1>
      <p>Define your direction and track progress.</p>
    </div>
  </div>

  <div class="card panel">
    <div class="card-title">Create a goal</div>
    <form class="form-row" onsubmit="addGoal(event)">
      <input class="form-input" id="goalInput"
        placeholder="What do you want to achieve?"
        maxlength="100" required>
      <button class="primary-btn">
        <i data-lucide="plus"></i>Add goal
      </button>
    </form>
  </div>

  <div class="card">
    <div class="card-title">Long-term objectives</div>
    <div class="entry-list">
      ${data.goals.map(g=>`
        <div class="entry">
          <div class="area-icon"><i data-lucide="target"></i></div>
          <div class="entry-main">
            <strong>${escapeHTML(g.title)}</strong>
            <small>${g.progress}% completed</small>
            <div class="progress-small">
              <div style="width:${g.progress}%"></div>
            </div>
            <div style="display:flex;gap:8px;margin-top:9px">
              <button class="primary-btn" style="padding:7px 10px"
                onclick="changeGoalProgress(${g.id},-10)">-10%</button>
              <button class="primary-btn" style="padding:7px 10px"
                onclick="changeGoalProgress(${g.id},10)">+10%</button>
            </div>
          </div>
          <button class="delete-btn" onclick="deleteGoal(${g.id})">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      `).join("") || `<div class="empty-state">No goals yet.</div>`}
    </div>
  </div>`;
}


// SCHEDULE

const categoryColors = {
  Study:"#3979ed",
  Gym:"#16a37a",
  Work:"#9067db",
  Personal:"#e5a13b",
  Rest:"#8995a8"
};

function getWeekStart(dateString){
  const date = new Date(dateString+"T12:00:00");
  const day = date.getDay();
  date.setDate(date.getDate()+(day===0?-6:1-day));
  return date;
}

function changeScheduleWeek(offset){
  const date = new Date(selectedScheduleDate+"T12:00:00");
  date.setDate(date.getDate()+offset*7);
  selectedScheduleDate = dateString(date);
  navigate("schedule");
}

function selectScheduleDate(date){
  selectedScheduleDate = date;
  navigate("schedule");
}

function eventHTML(e){
  const color = categoryColors[e.category] || "#3979ed";

  return `
    <div class="schedule-event">
      <div class="schedule-event-time">
        ${escapeHTML(e.start)}
        <span>${escapeHTML(e.end)}</span>
      </div>
      <div class="schedule-event-line" style="background:${color}"></div>
      <div class="schedule-event-info">
        <strong>${escapeHTML(e.title)}</strong>
        <span>${escapeHTML(e.category)}</span>
      </div>
      <div class="schedule-event-actions">
        <button class="delete-btn" title="Edit"
          onclick="editScheduleEvent('${e.id}')">
          <i data-lucide="pencil"></i>
        </button>
        <button class="delete-btn" title="Delete"
          onclick="deleteScheduleEvent('${e.id}')">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    </div>`;
}

function schedulePage(){
  const start = getWeekStart(selectedScheduleDate);
  const end = new Date(start);
  end.setDate(end.getDate()+6);

  const days = [];

  for(let i=0;i<7;i++){
    const date = new Date(start);
    date.setDate(date.getDate()+i);
    const key = dateString(date);

    days.push(`
      <button class="schedule-day ${key===selectedScheduleDate?"active":""}"
        onclick="selectScheduleDate('${key}')">
        <span>${date.toLocaleDateString("en-US",{weekday:"short"})}</span>
        <strong>${date.getDate()}</strong>
      </button>
    `);
  }

  const events = data.events
    .filter(e=>e.date===selectedScheduleDate)
    .sort((a,b)=>a.start.localeCompare(b.start));

  const weeklyEvents = data.events.filter(e=>{
    const d = new Date(e.date+"T12:00:00");
    return d>=start && d<=end;
  });

  return `
  <div class="page-heading">
    <div>
      <h1>My Schedule</h1>
      <p>Plan your time. Build your routine.</p>
    </div>
    <button class="primary-btn" onclick="openEventModal()">
      <i data-lucide="plus"></i>Add event
    </button>
  </div>

  <div class="schedule-stats">
    <div class="card">
      <div class="stat-label">Events this week</div>
      <div class="stat-value">${weeklyEvents.length}</div>
    </div>
    <div class="card">
      <div class="stat-label">Events this day</div>
      <div class="stat-value">${events.length}</div>
    </div>
  </div>

  <div class="card schedule-calendar">
    <div class="schedule-calendar-header">
      <div>
        <div class="card-title">
          ${start.toLocaleDateString("en-US",{month:"long",day:"numeric"})}
          –
          ${end.toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})}
        </div>
        <div class="card-subtitle">Select a day to see your events</div>
      </div>

      <div class="schedule-arrows">
        <button class="icon-button" onclick="changeScheduleWeek(-1)">‹</button>
        <button class="icon-button" onclick="selectScheduleDate(todayKey())">Today</button>
        <button class="icon-button" onclick="changeScheduleWeek(1)">›</button>
      </div>
    </div>

    <div class="schedule-days">${days.join("")}</div>
  </div>

  <div class="schedule-columns">
    <div class="card">
      <div class="schedule-list-header">
        <div class="card-title">Daily timeline</div>
        <div class="card-subtitle">
          ${new Date(selectedScheduleDate+"T12:00:00").toLocaleDateString("en-US",{
            weekday:"long",month:"long",day:"numeric"
          })}
        </div>
      </div>

      <div class="schedule-events">
        ${events.length ?
          events.map(eventHTML).join("") :
          `<div class="empty-state">
            No events planned for this day.<br>
            Add something to your schedule!
          </div>`}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Schedule overview</div>
      <div class="card-subtitle">Your weekly categories</div>

      <div class="item-list" style="margin-top:18px">
        ${Object.entries(categoryColors).map(([name,color])=>`
          <div class="list-item">
            <span style="width:9px;height:9px;border-radius:50%;background:${color};flex:none"></span>
            <span>${name}</span>
            <strong>${weeklyEvents.filter(e=>e.category===name).length}</strong>
          </div>
        `).join("")}
      </div>

      <button class="primary-btn" style="width:100%;margin-top:18px"
        onclick="openEventModal()">
        <i data-lucide="plus"></i>Create event
      </button>
    </div>
  </div>`;
}


// EVENT MODAL

function openEventModal(id=null){
  editingEventId = id;

  const form = document.getElementById("eventForm");
  form.reset();

  if(id!==null){
    const event = data.events.find(e=>String(e.id)===String(id));
    if(!event)return;

    document.getElementById("eventModalTitle").textContent="Edit event";
    document.getElementById("eventTitle").value=event.title;
    document.getElementById("eventDate").value=event.date;
    document.getElementById("eventStart").value=event.start;
    document.getElementById("eventEnd").value=event.end;
    document.getElementById("eventCategory").value=event.category;
    document.getElementById("eventSubmit").textContent="Update event";
  }else{
    document.getElementById("eventModalTitle").textContent="Add event";
    document.getElementById("eventDate").value=selectedScheduleDate;
    document.getElementById("eventStart").value="09:00";
    document.getElementById("eventEnd").value="10:00";
    document.getElementById("eventSubmit").textContent="Save event";
  }

  document.getElementById("eventModal").classList.add("open");
  renderIcons();
}

function closeEventModal(){
  document.getElementById("eventModal").classList.remove("open");
  editingEventId = null;
}

function editScheduleEvent(id){
  openEventModal(id);
}

function deleteScheduleEvent(id){
  if(!confirm("Delete this event?"))return;

  data.events = data.events.filter(e=>String(e.id)!==String(id));
  saveData();
  navigate("schedule");
  showToast("Event deleted.");
}

document.getElementById("eventForm").addEventListener("submit",e=>{
  e.preventDefault();

  const title = document.getElementById("eventTitle").value.trim();
  const date = document.getElementById("eventDate").value;
  const start = document.getElementById("eventStart").value;
  const end = document.getElementById("eventEnd").value;
  const category = document.getElementById("eventCategory").value;

  if(!title || !date || !start || !end)return;

  if(end<=start){
    showToast("End time must be later than start time.");
    return;
  }

  const event = {
    id:editingEventId || Date.now(),
    title,
    date,
    start,
    end,
    category
  };

  if(editingEventId){
    data.events = data.events.map(e=>
      String(e.id)===String(editingEventId) ? event : e
    );
  }else{
    data.events.push(event);
  }

  const wasEditing = editingEventId !== null;
  selectedScheduleDate = date;
  saveData();
  closeEventModal();
  navigate("schedule");
  showToast(wasEditing ? "Event updated!" : "Event added!");
});

document.getElementById("eventModal").addEventListener("click",e=>{
  if(e.target.id==="eventModal")closeEventModal();
});


// LIFE AREAS

function areaPage(page){
  const configs = {
    body:["Body & Health","Take care of your physical wellbeing.","activity",["Training","Sleep","Nutrition","Walking","Personal care"]],
    mind:["Mind & Learning","Invest in knowledge and intellectual growth.","brain",["SAT preparation","English","Reading","Chess","New knowledge"]],
    projects:["Projects","Build, experiment and create.","code-2",["Programming","AI development","Portfolio","Startup","New ideas"]],
    social:["Social Life","Build meaningful connections.","users",["Friendship","Communication","Volunteering","Public speaking","Experiences"]],
    analytics:["Analytics","Your personal progress overview.","chart-no-axes-column-increasing",["Daily progress","Tasks completed","Habits completed","Goals in progress"]],
    settings:["Settings","Manage your personal workspace.","settings",["Personal workspace","Theme","Data storage","Preferences"]]
  };

  const c = configs[page];

  return `
  <div class="page-heading">
    <div><h1>${c[0]}</h1><p>${c[1]}</p></div>
  </div>

  <div class="card">
    <div class="card-title">${c[0]} overview</div>
    <div class="item-list" style="margin-top:18px">
      ${c[3].map(item=>`
        <div class="list-item">
          <i data-lucide="${c[2]}"></i>
          <span>${item}</span>
        </div>
      `).join("")}
    </div>

    ${page==="analytics" ? `
      <div class="stats-grid" style="margin-top:20px">
        <div class="stat-card">
          <div class="stat-label">Task completion</div>
          <div class="stat-value">${getProgress()}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Habits done today</div>
          <div class="stat-value">${data.habits.filter(isHabitDoneToday).length}/${data.habits.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total events</div>
          <div class="stat-value">${data.events.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Goals</div>
          <div class="stat-value">${data.goals.length}</div>
        </div>
      </div>
    `:""}

    ${page==="settings" ? `
      <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">
        <button class="primary-btn" onclick="toggleTheme()">Change theme</button>
        <button class="primary-btn" onclick="exportData()">Export my data</button>
        <button class="secondary-btn" onclick="resetData()">Reset all data</button>
      </div>
    `:""}
  </div>`;
}


// NAVIGATION

const pageNames = {
  dashboard:"Dashboard",
  planner:"Daily Planner",
  schedule:"Schedule",
  habits:"Habits",
  goals:"Goals",
  body:"Body & Health",
  sleep:"Sleep Mode",
  mind:"Mind & Learning",
  projects:"Projects",
  social:"Social Life",
  analytics:"Analytics",
  settings:"Settings"
};

function navigate(page){
  if(!pageNames[page])return;

  currentPage = page;

  document.querySelectorAll("[data-page]").forEach(b=>{
    b.classList.toggle("active",b.dataset.page===page);
  });

  document.getElementById("pageName").textContent=pageNames[page];

  const pages = {
    dashboard:dashboardPage,
    planner:plannerPage,
    schedule:schedulePage,
    habits:habitsPage,
    goals:goalsPage,
    sleep:sleepPage
  };

  document.getElementById("content").innerHTML =
    (pages[page] || (()=>areaPage(page)))();

  document.getElementById("sidebar").classList.remove("open");

  renderIcons();
  window.scrollTo({top:0,behavior:"smooth"});
}


// TASK FUNCTIONS

function toggleTask(id){
  const task = data.tasks.find(t=>t.id===id);
  if(!task)return;

  task.done = !task.done;
  saveData();
  navigate(currentPage);
}

function addTask(e){
  e.preventDefault();

  const input = document.getElementById("taskInput");
  const title = input.value.trim();

  if(!title)return;

  data.tasks.push({
    id:Date.now(),
    title,
    time:"Personal",
    done:false
  });

  saveData();
  navigate("planner");
  showToast("Task added!");
}

function deleteTask(id){
  data.tasks = data.tasks.filter(t=>t.id!==id);
  saveData();
  navigate(currentPage);
  showToast("Task deleted.");
}


// HABIT FUNCTIONS

function toggleHabit(id){
  const habit = data.habits.find(h=>h.id===id);
  if(!habit)return;

  if(!habit.completedDates)habit.completedDates=[];

  const today = todayKey();

  habit.completedDates = habit.completedDates.includes(today)
    ? habit.completedDates.filter(d=>d!==today)
    : [...habit.completedDates,today];

  saveData();
  navigate(currentPage);
}

function addHabit(e){
  e.preventDefault();

  const title = document.getElementById("habitInput").value.trim();
  const time = document.getElementById("habitTime").value;
  const duration = Number(document.getElementById("habitDuration").value);

  if(!title || !time)return;

  data.habits.push({
    id:Date.now(),
    title,
    time,
    duration,
    startDate:todayKey(),
    completedDates:[]
  });

  saveData();
  navigate("habits");
  showToast("New habit created!");
}

function deleteHabit(id){
  if(!confirm("Delete this habit?"))return;

  data.habits = data.habits.filter(h=>h.id!==id);
  saveData();
  navigate("habits");
  showToast("Habit deleted.");
}


// GOAL FUNCTIONS

function addGoal(e){
  e.preventDefault();

  const title = document.getElementById("goalInput").value.trim();
  if(!title)return;

  data.goals.push({
    id:Date.now(),
    title,
    progress:0
  });

  saveData();
  navigate("goals");
  showToast("Goal created!");
}

function deleteGoal(id){
  data.goals = data.goals.filter(g=>g.id!==id);
  saveData();
  navigate("goals");
  showToast("Goal deleted.");
}

function changeGoalProgress(id,amount){
  const goal = data.goals.find(g=>g.id===id);
  if(!goal)return;

  goal.progress = Math.max(0,Math.min(100,goal.progress+amount));
  saveData();
  navigate("goals");
}


// THEME

function toggleTheme(){
  data.theme = data.theme==="dark" ? "light" : "dark";
  applyTheme();
  saveData();
}

function applyTheme(){
  document.body.classList.toggle("dark",data.theme==="dark");

  document.querySelector('meta[name="theme-color"]').content =
    data.theme==="dark" ? "#0b1120" : "#f5f8ff";

  const btn = document.getElementById("themeBtn");

  btn.innerHTML = `
    <i data-lucide="${data.theme==="dark"?"sun":"moon"}"></i>
  `;

  renderIcons();
}


// EXPORT AND RESET

function exportData(){
  const blob = new Blob(
    [JSON.stringify(data,null,2)],
    {type:"application/json"}
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "lifemaxxing-backup.json";
  a.click();

  URL.revokeObjectURL(url);
  showToast("Data exported!");
}

function resetData(){
  if(!confirm("Reset all your data? This cannot be undone."))return;

  data = structuredClone(defaultData);
  saveData();
  applyTheme();
  navigate("dashboard");
  showToast("Workspace reset.");
}


// INITIALIZATION

document.getElementById("menuBtn").addEventListener("click",()=>{
  document.getElementById("sidebar").classList.toggle("open");
});

document.getElementById("themeBtn").addEventListener("click",toggleTheme);

document.querySelectorAll("[data-page]").forEach(button=>{
  button.addEventListener("click",()=>{
    navigate(button.dataset.page);
  });
});

document.getElementById("headerDate").textContent=getDate();

applyTheme();
navigate("dashboard");

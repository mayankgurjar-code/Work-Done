let tasks = [];

const yearSelect = document.getElementById('yearSelect');
const monthSelect = document.getElementById('monthSelect');

function loadTasks() {
  const saved = localStorage.getItem('tasks');
  tasks = saved ? JSON.parse(saved) : [];
  removeOldCompletedDatedTasks();
  renderShelves();
  updateCompletionPercent();
}

// Remove tasks with due dates that are completed and date has passed
function removeOldCompletedDatedTasks() {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  tasks = tasks.filter(task => {
    if (task.repeatDaily) {
      return true;  // keep daily tasks always
    }
    if (task.dueDate && task.completed) {
      // If dueDate < today, i.e. date passed
      if (task.dueDate < todayStr) {
        return false;  // remove this task
      }
    }
    return true;
  });
  saveTasks();
}

function saveTasks() {
  localStorage.setItem('tasks', JSON.stringify(tasks));
}

function addTask() {
  const text = document.getElementById('taskInput').value.trim();
  const dueDate = document.getElementById('dueDate').value;
  const isDaily = document.getElementById('dailyTask').checked;

  if (!text) {
    alert("Enter a task");
    return;
  }

  const task = {
    text,
    dueDate: dueDate || null,
    repeatDaily: isDaily,
    completed: false,
    createdAt: new Date().toISOString()
  };

  tasks.push(task);
  saveTasks();
  clearInputs();
  renderShelves();
  updateCompletionPercent();
}

function clearInputs() {
  document.getElementById('taskInput').value = '';
  document.getElementById('dueDate').value = '';
  document.getElementById('dailyTask').checked = false;
}

function toggleComplete(index) {
  tasks[index].completed = !tasks[index].completed;
  saveTasks();
  renderShelves();
  updateCompletionPercent();

  if (getCompletionPercent() >= 100) {
    showMotivationalPopup();
  }
}

function deleteTask(index) {
  tasks.splice(index, 1);
  saveTasks();
  renderShelves();
  updateCompletionPercent();
}

function editTask(index) {
  const newText = prompt("Edit task:", tasks[index].text);
  if (newText !== null && newText.trim() !== '') {
    tasks[index].text = newText.trim();
    saveTasks();
    renderShelves();
  }
}

function renderShelves() {
  const shelves = {
    daily: [],
    today: [],
    tomorrow: [],
    upcoming: []
  };

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  tasks.forEach((task, i) => {
    // Prepare a rendered HTML string for this task
    const html = renderTaskHTML(task, i);

    if (task.repeatDaily) {
      shelves.daily.push({ html, completed: task.completed });
    } else if (task.dueDate === todayStr) {
      shelves.today.push({ html, completed: task.completed });
    } else if (task.dueDate === tomorrowStr) {
      shelves.tomorrow.push({ html, completed: task.completed });
    } else if (task.dueDate && task.dueDate > tomorrowStr) {
      shelves.upcoming.push({ html, completed: task.completed });
    }
    // tasks with no dueDate and not daily are ignored
  });

  // Sort each shelf: incomplete first, then completed
  function sortShelf(arr) {
    arr.sort((a, b) => {
      if (a.completed === b.completed) return 0;
      return a.completed ? 1 : -1;
    });
    return arr;
  }

  shelves.daily = sortShelf(shelves.daily);
  shelves.today = sortShelf(shelves.today);
  shelves.tomorrow = sortShelf(shelves.tomorrow);
  shelves.upcoming = sortShelf(shelves.upcoming);

  // Build HTML for each shelf
  let htmlOut = '';
  // Merge Daily into Today shelf
  const mergedTodayDaily = [...shelves.daily, ...shelves.today];
  if (mergedTodayDaily.length) {
    htmlOut += `<div class="shelf"><h3>Today + Daily Tasks</h3>${mergedTodayDaily.map(o => o.html).join('')}</div>`;
  }
  if (shelves.tomorrow.length) {
    htmlOut += `<div class="shelf"><h3>Tomorrow</h3>${shelves.tomorrow.map(o => o.html).join('')}</div>`;
  }
  if (shelves.upcoming.length) {
    htmlOut += `<div class="shelf"><h3>Upcoming</h3>${shelves.upcoming.map(o => o.html).join('')}</div>`;
  }

  // Show completed Tomorrow/Upcoming tasks at bottom of Today shelf
  const completedFuture = tasks
    .map((task, idx) => ({ task, idx }))
    .filter(({ task }) => ( (task.dueDate === tomorrowStr || (task.dueDate && task.dueDate > tomorrowStr)) && task.completed));

  if (completedFuture.length) {
    htmlOut += `<div class="shelf"><h3>Completed Future Tasks</h3>`;
    completedFuture.forEach(({ task, idx }) => {
      htmlOut += renderTaskHTML(task, idx);
    });
    htmlOut += '</div>';
  }

  document.getElementById('shelves').innerHTML = htmlOut;
}

function renderTaskHTML(task, index) {
  const checked = task.completed ? 'checked' : '';
  const dueHtml = task.dueDate ? `<small>${task.dueDate}</small>` : '';
  return `
    <div class="task">
      <div class="left">
        <input type="checkbox" ${checked} onchange="toggleComplete(${index})" />
        <div>
          <span>${task.text}</span>
          ${dueHtml}
        </div>
      </div>
      <div class="actions">
        <button onclick="editTask(${index})">✏️</button>
        <button onclick="deleteTask(${index})">🗑️</button>
      </div>
    </div>
  `;
}

// Completion calculations
function getCompletionPercent() {
  const todayNow = new Date().toISOString().split('T')[0];
  const tasksTodayDaily = tasks.filter(t => t.repeatDaily || t.dueDate === todayNow);
  const completedTodayDailyCount = tasksTodayDaily.filter(t => t.completed).length;

  const tasksFutureCompleted = tasks.filter(t => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    return (t.dueDate === tomorrowStr || (t.dueDate && t.dueDate > tomorrowStr)) && t.completed;
  });

  const totalCount = tasksTodayDaily.length;
  if (!totalCount) return 0;

  const percent = ((completedTodayDailyCount + tasksFutureCompleted.length) / totalCount) * 100;
  return Math.min(Math.round(percent), 150);
}

function updateCompletionPercent() {
  const percent = getCompletionPercent();
  document.getElementById('completionPercent').textContent = `Completion: ${percent}%`;
}

// Year and Month selectors population
function populateYearSelect() {
  const currentYear = new Date().getFullYear();
  yearSelect.innerHTML = '';
  for (let y = currentYear - 5; y <= currentYear + 1; y++) {
    const option = document.createElement('option');
    option.value = y;
    option.textContent = y;
    if (y === currentYear) option.selected = true;
    yearSelect.appendChild(option);
  }
}

function populateMonthSelect(selectedYear) {
  monthSelect.innerHTML = '';
  if (!selectedYear) {
    monthSelect.disabled = true;
    return;
  }
  monthSelect.disabled = false;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  monthNames.forEach((name, i) => {
    const option = document.createElement('option');
    option.value = i + 1;
    option.textContent = name;
    monthSelect.appendChild(option);
  });
}

function showStats() {
  const modal = document.getElementById('statsModal');
  modal.classList.remove('hidden');

  populateYearSelect();
  populateMonthSelect(yearSelect.value);

  renderLineGraph('week', yearSelect.value, monthSelect.value);

  yearSelect.onchange = () => {
    populateMonthSelect(yearSelect.value);
    updateChartForYearMonth(yearSelect.value, monthSelect.value);
  };

  monthSelect.onchange = () => {
    updateChartForYearMonth(yearSelect.value, monthSelect.value);
  };

  if (!showStats.viewButtonsInitialized) {
    const buttons = document.querySelectorAll('#viewSelectors button');
    buttons.forEach(button => {
      button.onclick = () => {
        buttons.forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
        renderLineGraph(button.dataset.view, yearSelect.value, monthSelect.value);
      };
    });
    showStats.viewButtonsInitialized = true;
  }
}

function hideStats() {
  document.getElementById('statsModal').classList.add('hidden');
}

let chartInstance = null;

function renderLineGraph(view, year, month) {
  let labels = [];
  let data = [];

  year = parseInt(year, 10);
  month = parseInt(month, 10);

  if (view === 'week') {
    labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    data = getCompletionDataForWeek(year, month);
  } else if (view === 'month') {
    const daysInMonth = new Date(year, month, 0).getDate();
    labels = Array.from({ length: daysInMonth }, (_, i) => (i + 1).toString());
    data = getCompletionDataForMonth(year, month);
  } else if (view === 'year') {
    labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    data = getCompletionDataForYear(year);
  }

  if (chartInstance) {
    chartInstance.destroy();
  }

  const ctx = document.getElementById('statsChart').getContext('2d');
  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Completion %',
        data: data,
        fill: true,
        backgroundColor: 'rgba(66, 165, 245, 0.2)',
        borderColor: '#42a5f5',
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { color: '#fff' }
        },
        x: {
          ticks: { color: '#fff' }
        }
      },
      plugins: {
        legend: { labels: { color: '#fff' } }
      }
    }
  });
}

function getCompletionDataForWeek(year, month) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let data = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    if (d > now) {
      data.push(0);
      continue;
    }
    const dateStr = d.toISOString().split('T')[0];
    const tasksForDay = tasks.filter(t => t.dueDate === dateStr);
    if (tasksForDay.length === 0) {
      data.push(0);
      continue;
    }
    const completedCount = tasksForDay.filter(t => t.completed).length;
    data.push(Math.round((completedCount / tasksForDay.length) * 100));
  }
  return data;
}

function getCompletionDataForMonth(year, month) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysInMonth = new Date(year, month, 0).getDate();
  let data = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month - 1, day);
    if (d > today) {
      data.push(0);
      continue;
    }
    const dateStr = d.toISOString().split('T')[0];
    const tasksForDay = tasks.filter(t => t.dueDate === dateStr);
    if (tasksForDay.length === 0) {
      data.push(0);
      continue;
    }
    const completedCount = tasksForDay.filter(t => t.completed).length;
    data.push(Math.round((completedCount / tasksForDay.length) * 100));
  }
  return data;
}

function getCompletionDataForYear(year) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  let data = [];

  for (let month = 1; month <= 12; month++) {
    if (year > currentYear || (year === currentYear && month > currentMonth)) {
      data.push(0);
      continue;
    }
    const tasksForMonth = tasks.filter(t => {
      if (!t.dueDate) return false;
      const dt = new Date(t.dueDate);
      return dt.getFullYear() === year && (dt.getMonth() + 1) === month;
    });
    if (tasksForMonth.length === 0) {
      data.push(0);
      continue;
    }
    const completedCount = tasksForMonth.filter(t => t.completed).length;
    data.push(Math.round((completedCount / tasksForMonth.length) * 100));
  }
  return data;
}

// Motivational popup function
function showMotivationalPopup() {
  if (document.querySelector('.popup-motivational')) return;
  const popup = document.createElement('div');
  popup.className = 'popup-motivational';
  popup.innerHTML = 'All Done CAPTAIN<br>GROW ALWAYS';
  document.body.appendChild(popup);
  setTimeout(() => {
    popup.remove();
  }, 7000);
}

// Background image selector code (unchanged behavior, improved setBackground)
document.getElementById('backgroundInput').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = evt => {
    localStorage.setItem('customBackground', evt.target.result);
    setBackground(evt.target.result);
  };
  reader.readAsDataURL(file);
});

document.getElementById('clearBackgroundBtn').addEventListener('click', () => {
  localStorage.removeItem('customBackground');
  document.body.style.backgroundImage = '';
  // ensure fallback to default background color
  document.body.style.backgroundColor = '#121212';
});

function loadBackground() {
  const bg = localStorage.getItem('customBackground');
  if (bg) {
    setBackground(bg);
  } else {
    // ensure default background if none
    document.body.style.backgroundImage = '';
    document.body.style.backgroundColor = '#121212';
  }
}

function setBackground(dataUrl) {
  // ensure full cover and correct positioning
  document.body.style.backgroundImage = `url(${dataUrl})`;
  document.body.style.backgroundSize = 'cover';
  document.body.style.backgroundPosition = 'center';
  document.body.style.backgroundRepeat = 'no-repeat';
  // optional: keep background color as fallback
  document.body.style.backgroundColor = '';
}

// Morning notifications logic remains unchanged (call if available)
window.onload = () => {
  loadTasks();
  loadBackground();
  if (typeof showMorningNotification === 'function') {
    showMorningNotification();
  }
};

// ============================
// 番茄钟 - 主逻辑
// ============================

const electron = require('electron');
const { ipcRenderer } = electron;

// DOM 元素
const timeDisplay = document.getElementById('timeDisplay');
const phaseLabel = document.getElementById('phaseLabel');
const pomodoroCount = document.getElementById('pomodoroCount');
const progressBar = document.getElementById('progressBar');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const focusMode = document.getElementById('focusMode');
const shortBreakMode = document.getElementById('shortBreakMode');
const longBreakMode = document.getElementById('longBreakMode');
const settingsToggle = document.getElementById('settingsToggle');
const settingsBody = document.getElementById('settingsBody');
const settingsArrow = document.getElementById('settingsArrow');
const soundEnabled = document.getElementById('soundEnabled');
const minimizeBtn = document.getElementById('minimizeBtn');
const closeBtn = document.getElementById('closeBtn');
const appTitle = document.getElementById('appTitle');

// 输入元素
const focusDurationInput = document.getElementById('focusDuration');
const shortBreakDurationInput = document.getElementById('shortBreakDuration');
const longBreakDurationInput = document.getElementById('longBreakDuration');
const longBreakIntervalInput = document.getElementById('longBreakInterval');

// ============================
// 状态
// ============================
const CIRCUMFERENCE = 553; // 2 * π * 88
progressBar.style.strokeDasharray = CIRCUMFERENCE;

const state = {
  mode: 'focus',        // focus | shortBreak | longBreak
  status: 'idle',       // idle | running | paused
  timeLeft: 25 * 60,
  totalTime: 25 * 60,
  pomodoroCount: 0,
  focusDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4,
  completedInSession: 0,
  timer: null,
};

// ============================
// 加载保存的设置
// ============================
function loadSettings() {
  try {
    const saved = localStorage.getItem('pomodoro-settings');
    if (saved) {
      const s = JSON.parse(saved);
      state.focusDuration = s.focusDuration || 25;
      state.shortBreakDuration = s.shortBreakDuration || 5;
      state.longBreakDuration = s.longBreakDuration || 15;
      state.longBreakInterval = s.longBreakInterval || 4;
      state.pomodoroCount = s.pomodoroCount || 0;

      focusDurationInput.value = state.focusDuration;
      shortBreakDurationInput.value = state.shortBreakDuration;
      longBreakDurationInput.value = state.longBreakDuration;
      longBreakIntervalInput.value = state.longBreakInterval;

      if (s.soundEnabled !== undefined) {
        soundEnabled.checked = s.soundEnabled;
      }
    }
  } catch (e) {
    console.log('Load settings error:', e);
  }
}

function saveSettings() {
  try {
    localStorage.setItem('pomodoro-settings', JSON.stringify({
      focusDuration: state.focusDuration,
      shortBreakDuration: state.shortBreakDuration,
      longBreakDuration: state.longBreakDuration,
      longBreakInterval: state.longBreakInterval,
      pomodoroCount: state.pomodoroCount,
      soundEnabled: soundEnabled.checked,
    }));
  } catch (e) {
    console.log('Save settings error:', e);
  }
}

// ============================
// 更新 UI
// ============================
function updateDisplay() {
  const mins = Math.floor(state.timeLeft / 60);
  const secs = state.timeLeft % 60;
  timeDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // 更新进度环
  const progress = state.totalTime > 0 ? state.timeLeft / state.totalTime : 1;
  progressBar.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  // 更新标题
  appTitle.textContent = state.status === 'running'
    ? `🍅 ${timeDisplay.textContent}`
    : '🍅 番茄钟';

  // 更新阶段标签
  const labels = {
    focus: '🎯 专注时间',
    shortBreak: '☕ 短休息',
    longBreak: '🌿 长休息',
  };
  phaseLabel.textContent = labels[state.mode] || '专注时间';

  // 更新番茄计数
  const modeName = state.mode === 'focus' ? '专注' : '休息';
  pomodoroCount.textContent = state.pomodoroCount > 0
    ? `已完成 ${state.pomodoroCount} 个番茄`
    : '准备开始';
}

function updateModeUI() {
  // 更新 body 类
  document.body.className = state.mode === 'focus' ? 'focus-mode'
    : state.mode === 'shortBreak' ? 'shortbreak-mode'
    : 'longbreak-mode';

  // 更新按钮状态
  document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
  const modeBtn = document.getElementById(
    state.mode === 'focus' ? 'focusMode'
    : state.mode === 'shortBreak' ? 'shortBreakMode'
    : 'longBreakMode'
  );
  if (modeBtn) modeBtn.classList.add('active');

  // 更新开始按钮文本
  if (state.status === 'idle' || state.status === 'paused') {
    startBtn.textContent = state.status === 'paused' ? '▶ 继续' : '▶ 开始';
    startBtn.style.display = '';
    pauseBtn.style.display = 'none';
  }
}

function switchMode(mode) {
  if (state.status === 'running') {
    stopTimer();
  }

  state.mode = mode;
  state.status = 'idle';

  const durations = {
    focus: state.focusDuration * 60,
    shortBreak: state.shortBreakDuration * 60,
    longBreak: state.longBreakDuration * 60,
  };

  state.timeLeft = durations[mode];
  state.totalTime = durations[mode];

  updateModeUI();
  updateDisplay();
}

// ============================
// 计时器控制
// ============================
function startTimer() {
  if (state.status === 'running') return;
  if (state.timeLeft <= 0) {
    switchMode(state.mode);
    return;
  }

  state.status = 'running';
  startBtn.style.display = 'none';
  pauseBtn.style.display = '';

  state.timer = setInterval(() => {
    state.timeLeft--;
    updateDisplay();

    if (state.timeLeft <= 0) {
      completeTimer();
    }
  }, 1000);
}

function pauseTimer() {
  if (state.status !== 'running') return;
  state.status = 'paused';
  clearInterval(state.timer);
  startBtn.textContent = '▶ 继续';
  startBtn.style.display = '';
  pauseBtn.style.display = 'none';
  appTitle.textContent = '🍅 番茄钟';
}

function stopTimer() {
  clearInterval(state.timer);
  state.status = 'idle';
  startBtn.textContent = '▶ 开始';
  startBtn.style.display = '';
  pauseBtn.style.display = 'none';
  appTitle.textContent = '🍅 番茄钟';
}

function resetTimer() {
  stopTimer();
  const durations = {
    focus: state.focusDuration * 60,
    shortBreak: state.shortBreakDuration * 60,
    longBreak: state.longBreakDuration * 60,
  };
  state.timeLeft = durations[state.mode];
  state.totalTime = durations[state.mode];
  updateDisplay();
}

function completeTimer() {
  clearInterval(state.timer);
  state.status = 'idle';
  startBtn.textContent = '▶ 开始';
  startBtn.style.display = '';
  pauseBtn.style.display = 'none';

  if (state.mode === 'focus') {
    state.pomodoroCount++;
    state.completedInSession++;
    saveSettings();

    // 通知：专注完成
    const msg = `🎉 太棒了！完成了 ${state.pomodoroCount} 个番茄！`;
    showNotification('专注完成 ✅', msg);

    // 自动切换到休息
    const isLongBreak = state.completedInSession % state.longBreakInterval === 0;
    if (isLongBreak) {
      switchMode('longBreak');
    } else {
      switchMode('shortBreak');
    }
  } else {
    // 休息结束，自动切回专注
    showNotification('休息结束 ⏰', '该开始下一个番茄了！');
    switchMode('focus');
  }

  updateDisplay();
}

// ============================
// 通知
// ============================
function showNotification(title, body) {
  try {
    ipcRenderer.send('show-notification', { title, body });
  } catch (e) {
    // Fallback: 浏览器环境
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }

  // 播放声音
  if (soundEnabled.checked) {
    try {
      playNotificationSound();
    } catch (e) {
      console.log('Sound error:', e);
    }
  }
}

// ============================
// 保存设置
// ============================
function applySettings() {
  const focus = parseInt(focusDurationInput.value) || 25;
  const shortBreak = parseInt(shortBreakDurationInput.value) || 5;
  const longBreak = parseInt(longBreakDurationInput.value) || 15;
  const interval = parseInt(longBreakIntervalInput.value) || 4;

  state.focusDuration = Math.max(1, Math.min(120, focus));
  state.shortBreakDuration = Math.max(1, Math.min(30, shortBreak));
  state.longBreakDuration = Math.max(1, Math.min(60, longBreak));
  state.longBreakInterval = Math.max(2, Math.min(10, interval));

  saveSettings();

  // 如果当前是空闲状态，更新显示
  if (state.status === 'idle') {
    resetTimer();
  }

  // 收起设置面板
  settingsBody.classList.remove('open');
  settingsArrow.classList.remove('open');
}

// ============================
// 事件绑定
// ============================

// 开始/暂停/重置
startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);

// 模式切换
focusMode.addEventListener('click', () => {
  if (state.mode !== 'focus') switchMode('focus');
});
shortBreakMode.addEventListener('click', () => {
  if (state.mode !== 'shortBreak') switchMode('shortBreak');
});
longBreakMode.addEventListener('click', () => {
  if (state.mode !== 'longBreak') switchMode('longBreak');
});

// 设置面板折叠
settingsToggle.addEventListener('click', () => {
  settingsBody.classList.toggle('open');
  settingsArrow.classList.toggle('open');
});

// 保存设置
document.getElementById('saveSettings').addEventListener('click', applySettings);

// 输入框回车保存
document.querySelectorAll('.settings input[type="number"]').forEach(input => {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applySettings();
  });
});

// 窗口控制
minimizeBtn.addEventListener('click', () => {
  try {
    ipcRenderer.send('minimize-to-tray');
  } catch (e) {
    // 浏览器环境 fallback
    console.log('Minimize not available');
  }
});

closeBtn.addEventListener('click', () => {
  try {
    const { remote } = require('electron');
    const win = remote.getCurrentWindow();
    win.close();
  } catch (e) {
    window.close();
  }
});

// ============================
// 键盘快捷键
// ============================
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Space') {
    e.preventDefault();
    if (state.status === 'running') {
      pauseTimer();
    } else {
      startTimer();
    }
  }
  if (e.key === 'r' || e.key === 'R') {
    resetTimer();
  }
  if (e.key === '1') switchMode('focus');
  if (e.key === '2') switchMode('shortBreak');
  if (e.key === '3') switchMode('longBreak');
});

// ============================
// 初始化
// ============================
loadSettings();
switchMode('focus');

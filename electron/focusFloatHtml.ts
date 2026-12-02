/**
 * 桌面级迷你悬浮专注胶囊 HTML（alwaysOnTop + frameless + transparent + 可拖拽）
 */
export const FOCUS_FLOAT_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif;
    user-select: none;
    -webkit-user-select: none;
  }
  .pill {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 18px;
    background: rgba(18, 18, 22, 0.90);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px 2px 14px;
    gap: 10px;
    -webkit-app-region: drag;
    cursor: grab;
  }
  .left {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    flex: 1;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #10B981;
    box-shadow: 0 0 8px rgba(16, 185, 129, 0.8);
    flex-shrink: 0;
  }
  .dot.paused {
    background: #F59E0B;
    box-shadow: 0 0 8px rgba(245, 158, 11, 0.7);
  }
  .meta {
    min-width: 0;
    flex: 1;
  }
  .title {
    color: rgba(255, 255, 255, 0.92);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .time {
    color: #34D399;
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.3px;
    line-height: 1.15;
    margin-top: 1px;
  }
  .time.paused { color: #FBBF24; }
  .actions {
    display: flex;
    align-items: center;
    gap: 5px;
    -webkit-app-region: no-drag;
    flex-shrink: 0;
  }
  button {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.88);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 0.15s ease, transform 0.1s ease;
  }
  button:hover { background: rgba(255, 255, 255, 0.18); }
  button:active { transform: scale(0.92); }
  button.done {
    background: rgba(16, 185, 129, 0.22);
    border-color: rgba(16, 185, 129, 0.4);
    color: #34D399;
  }
  button.done:hover { background: rgba(16, 185, 129, 0.35); }
  .progress-track {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 0;
    height: 2.5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .progress-fill {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, #10B981, #34D399);
    transition: width 0.6s linear;
  }
</style>
</head>
<body>
  <div class="pill" ondblclick="sendAction('showMain')">
    <div class="left">
      <div id="dot" class="dot"></div>
      <div class="meta">
        <div id="title" class="title">专注中...</div>
        <div id="time" class="time">25:00</div>
      </div>
    </div>
    <div class="actions">
      <button id="btnPause" title="暂停 / 继续" onclick="sendAction('togglePause')">
        <svg id="iconPause" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
      </button>
      <button class="done" title="完成任务" onclick="sendAction('complete')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </button>
      <button title="回到主窗口" onclick="sendAction('showMain')">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
      </button>
    </div>
    <div class="progress-track"><div id="progress" class="progress-fill"></div></div>
  </div>
  <script>
    function sendAction(act) {
      window.electronAPI && window.electronAPI.sendFocusFloatAction && window.electronAPI.sendFocusFloatAction(act);
    }
    function formatSecs(s) {
      var m = Math.floor(s / 60);
      var sec = s % 60;
      return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
    }
    if (window.electronAPI && window.electronAPI.onFocusFloatUpdate) {
      window.electronAPI.onFocusFloatUpdate(function(state) {
        if (!state) return;
        document.getElementById('title').textContent = state.title || '专注计时';
        var timeEl = document.getElementById('time');
        var dotEl = document.getElementById('dot');
        timeEl.textContent = formatSecs(state.seconds || 0);
        if (state.isRunning) {
          timeEl.classList.remove('paused');
          dotEl.classList.remove('paused');
          document.getElementById('iconPause').innerHTML = '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
        } else {
          timeEl.classList.add('paused');
          dotEl.classList.add('paused');
          document.getElementById('iconPause').innerHTML = '<polygon points="6 4 20 12 6 20 6 4"/>';
        }
        var total = state.totalDuration || 1500;
        var pct = Math.min(100, Math.max(0, ((total - (state.seconds || 0)) / total) * 100));
        document.getElementById('progress').style.width = pct.toFixed(1) + '%';
      });
    }
  </script>
</body>
</html>`

/* sci-note · 白天 / 夜间模式（首访跟随系统，手动选择后全站记忆） */
(function () {
  'use strict';

  var STORAGE_KEY = 'sci-note-color-mode';
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function readStoredMode() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      return (saved === 'day' || saved === 'night') ? saved : null;
    } catch (error) {
      return null;
    }
  }

  function systemMode() {
    return media && media.matches ? 'night' : 'day';
  }

  function applyMode(mode) {
    root.setAttribute('data-theme', mode);
    root.style.colorScheme = mode === 'night' ? 'dark' : 'light';

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var dayBg = '';
      try {
        dayBg = window.getComputedStyle(root).getPropertyValue('--bg').trim();
      } catch (error) {
        dayBg = '';
      }
      meta.setAttribute('content', mode === 'night' ? '#121212' : (dayBg || '#fcfcfc'));
    }

    var button = document.getElementById('theme-toggle');
    if (button) {
      var target = mode === 'night' ? '白天模式' : '夜间模式';
      button.setAttribute('aria-label', '切换到' + target);
      button.setAttribute('title', '切换到' + target);
      button.setAttribute('aria-pressed', mode === 'night' ? 'true' : 'false');
    }
  }

  // 在正文绘制前就设置好主题属性，避免夜间刷新时先闪一下白天。
  applyMode(readStoredMode() || systemMode());

  function bindToggle() {
    var button = document.getElementById('theme-toggle');
    if (!button) return;
    applyMode(root.getAttribute('data-theme') === 'night' ? 'night' : 'day');
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'night' ? 'day' : 'night';
      applyMode(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch (error) {
        // 隐私模式等无法写入时，本次页面内仍可切换。
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindToggle);
  } else {
    bindToggle();
  }

  // 尚未手动选择过时，系统偏好变化会同步更新；手动选择后不再覆盖。
  if (media) {
    var onSystemChange = function (event) {
      if (!readStoredMode()) applyMode(event.matches ? 'night' : 'day');
    };
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onSystemChange);
    } else if (typeof media.addListener === 'function') {
      media.addListener(onSystemChange);
    }
  }
})();

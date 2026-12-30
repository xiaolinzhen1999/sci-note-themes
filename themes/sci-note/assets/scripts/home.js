/* sci-note · 首页研究领域「有新文章」实时到期 */
(function () {
  'use strict';

  var badges = document.querySelectorAll('.research-area-badge[data-new-until]');
  if (!badges.length) return;

  function removeExpiredBadge(badge, now) {
    var since = Number(badge.getAttribute('data-new-since'));
    var until = Number(badge.getAttribute('data-new-until'));
    if (!isFinite(since) || !isFinite(until) || now < since || now > until) {
      if (badge.parentNode) badge.parentNode.removeChild(badge);
      return true;
    }
    return false;
  }

  Array.prototype.forEach.call(badges, function (badge) {
    var until = Number(badge.getAttribute('data-new-until'));
    if (removeExpiredBadge(badge, Date.now())) return;

    // 页面长时间停留时，到期的徽标也会自动消失（上限约 24.8 天，14 天窗口内安全）。
    var remaining = until - Date.now();
    if (remaining >= 0 && remaining < 2147483647) {
      window.setTimeout(function () {
        removeExpiredBadge(badge, Date.now());
      }, remaining + 60);
    }
  });
})();

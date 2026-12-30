/* sci-note · 文章页交互：目录定位、回到顶部、分享 */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  /* ------------------------------------------------------------------------
     Markdown 表格：保留横向滚动，同时让表格自身撑满滚动容器
     ------------------------------------------------------------------------ */
  function initMarkdownTables() {
    var content = document.querySelector('.post-content');
    if (!content) return;

    Array.prototype.slice.call(content.querySelectorAll('table')).forEach(function (table) {
      var parent = table.parentNode;
      if (!parent || (parent.classList && parent.classList.contains('table-scroll'))) return;

      var wrapper = document.createElement('div');
      wrapper.className = 'table-scroll';
      parent.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

  /* ------------------------------------------------------------------------
     前景宽度自适应：宽屏外置目录 + 给右下角工具栏让出安全距离
     ------------------------------------------------------------------------ */
  function initArticleLayout() {
    var root = document.documentElement;
    var frame = document.querySelector('.site-frame');
    var toc = document.querySelector('.article-toc');
    var actions = document.querySelector('.article-actions');
    if (!frame) return;

    var pending = false;
    function layout() {
      pending = false;
      var frameRect = frame.getBoundingClientRect();

      if (toc) {
        // 188px 目录 + 18px 间距 = 206px；左侧至少再留 13px 才启用外置固定目录。
        var external = frameRect.left >= 219;
        root.classList.toggle('toc-external', external);
        if (external) {
          // 两侧滚动条槽会把 fixed 定位原点向右推一个槽宽，需从目录坐标中扣除。
          var viewportInset = root.getBoundingClientRect().left;
          root.style.setProperty('--toc-left', (frameRect.left - 206 - viewportInset).toFixed(2) + 'px');
        }
      }

      if (actions) {
        var actionRect = actions.getBoundingClientRect();
        var gutter = Math.max(0, frameRect.right - actionRect.left + 2);
        root.style.setProperty('--toolbar-gutter', Math.ceil(gutter) + 'px');
      }
    }

    function requestLayout() {
      if (pending) return;
      pending = true;
      (window.requestAnimationFrame || function (cb) { return window.setTimeout(cb, 16); })(layout);
    }

    window.addEventListener('resize', requestLayout);
    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }

  /* ------------------------------------------------------------------------
     目录指示框：滚动时定位到当前标题
     ------------------------------------------------------------------------ */
  function initTocSpy() {
    var toc = document.querySelector('.article-toc');
    if (!toc) return;

    var rawLinks = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var entries = [];
    rawLinks.forEach(function (link) {
      var rawHash = link.getAttribute('href') || '';
      var id = rawHash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch (error) {
        // 保留原始 hash，下面 getElementById 会静默跳过找不到的目标。
      }
      var target = id ? document.getElementById(id) : null;
      if (target) entries.push({ link: link, target: target });
    });
    if (!entries.length) return;

    var currentEntry = null;
    var frameRequested = false;

    function keepLinkVisible(link) {
      if (toc.scrollHeight <= toc.clientHeight + 1) return;
      var tocRect = toc.getBoundingClientRect();
      var linkRect = link.getBoundingClientRect();
      var inset = 14;
      if (linkRect.top < tocRect.top + inset) {
        toc.scrollTop -= (tocRect.top + inset - linkRect.top);
      } else if (linkRect.bottom > tocRect.bottom - inset) {
        toc.scrollTop += (linkRect.bottom - (tocRect.bottom - inset));
      }
    }

    function activate(entry) {
      if (!entry || entry === currentEntry) return;
      entries.forEach(function (item) {
        var active = item === entry;
        item.link.classList.toggle('is-active', active);
        if (active) {
          item.link.setAttribute('aria-current', 'location');
        } else {
          item.link.removeAttribute('aria-current');
        }
      });
      currentEntry = entry;
      keepLinkVisible(entry.link);
    }

    function update() {
      frameRequested = false;
      // 以视口上方约 40–60px 处作为“当前阅读线”：
      // 标题越过这条线即点亮对应目录项；跳转到某个标题（顶部 24px）时不会误亮紧接着的下一条。
      var probe = Math.min(Math.max(window.innerHeight * 0.07, 36), 60);
      var activeEntry = entries[0];
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].target.getBoundingClientRect().top <= probe) {
          activeEntry = entries[i];
        } else {
          break;
        }
      }
      var scrollingElement = document.scrollingElement || document.documentElement;
      var atPageBottom = window.innerHeight + window.scrollY >= scrollingElement.scrollHeight - 2;
      if (atPageBottom) activeEntry = entries[entries.length - 1];
      activate(activeEntry);
    }

    function requestUpdate() {
      if (frameRequested) return;
      frameRequested = true;
      (window.requestAnimationFrame || function (cb) { return window.setTimeout(cb, 16); })(update);
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('hashchange', requestUpdate);
    update();
  }

  /* ------------------------------------------------------------------------
     右下角工具栏：回到顶部 + 分享
     ------------------------------------------------------------------------ */
  function initArticleActions() {
    var actions = document.querySelector('.article-actions');
    if (!actions) return;

    var backToTop = document.getElementById('back-to-top');
    var shareButton = document.getElementById('share-post');
    var shareControl = actions.querySelector('.share-control');
    var sharePanel = document.getElementById('share-panel');
    var copyButton = document.getElementById('share-copy');
    var nativeButton = document.getElementById('share-native');
    var toast = document.getElementById('article-toast');
    var toastTimer = null;

    var articleTitleNode = document.querySelector('.article-title');
    var articleTitle = articleTitleNode ? articleTitleNode.textContent.trim() : document.title;
    var shareUrl = window.location.href.split('#')[0];

    function showToast(message) {
      if (!toast) return;
      toast.textContent = message;
      toast.classList.add('is-visible');
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        toast.classList.remove('is-visible');
      }, 2400);
    }

    function setShareOpen(open) {
      if (!sharePanel || !shareButton) return;
      sharePanel.hidden = !open;
      shareButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (backToTop) {
      backToTop.addEventListener('click', function () {
        var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }

    if (shareButton && sharePanel) {
      shareButton.addEventListener('click', function (event) {
        event.stopPropagation();
        setShareOpen(sharePanel.hidden);
      });

      document.addEventListener('click', function (event) {
        if (!sharePanel.hidden && shareControl && !shareControl.contains(event.target)) {
          setShareOpen(false);
        }
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && !sharePanel.hidden) {
          setShareOpen(false);
          shareButton.focus();
        }
      });
    }

    if (nativeButton) {
      if (typeof navigator.share === 'function') {
        nativeButton.hidden = false;
        nativeButton.addEventListener('click', function () {
          navigator.share({ title: document.title, text: articleTitle, url: shareUrl }).then(function () {
            setShareOpen(false);
          }).catch(function (error) {
            if (!error || error.name !== 'AbortError') showToast('未能打开系统分享');
          });
        });
      } else {
        nativeButton.hidden = true;
      }
    }

    function legacyCopy(text) {
      return new Promise(function (resolve, reject) {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-9999px';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        area.focus();
        area.select();
        var ok = false;
        try {
          ok = document.execCommand('copy');
        } catch (error) {
          ok = false;
        }
        document.body.removeChild(area);
        if (ok) resolve(); else reject(new Error('copy failed'));
      });
    }

    function copyLink(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      }
      return legacyCopy(text);
    }

    if (copyButton) {
      copyButton.addEventListener('click', function () {
        copyLink(shareUrl).then(function () {
          setShareOpen(false);
          showToast('链接已复制');
        }).catch(function () {
          showToast('复制失败，请手动复制地址栏链接');
        });
      });
    }
  }

  ready(function () {
    initMarkdownTables();
    initArticleLayout();
    initTocSpy();
    initArticleActions();
  });
})();

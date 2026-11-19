/**
 * Medium-Inspired Editorial Platform Client Script
 * Handles native popovers, scroll-aware header fallback, native modal confirmations,
 * password visibility toggles, and interactive reader engagement (clap, bookmark, share).
 */

(function () {
  'use strict';

  // 1. Conditional Popover Polyfill (load only when native support is missing)
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js';
    document.head.appendChild(s);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initScrollAwareHeaderFallback();
    initPopoverPositionFallback();
    initConfirmDeleteDialog();
    initPasswordToggles();
    initStoryEngagement();
    initAvatarPreview();
    initSidebarDrawer();
  });

  /**
   * 2. Scroll-aware top bar fallback for browsers without CSS scroll-state queries
   */
  function initScrollAwareHeaderFallback() {
    if (CSS.supports('container-type', 'scroll-state')) return;
    const bar = document.querySelector('.m-header');
    if (!bar) return;

    let lastY = window.scrollY;
    window.addEventListener(
      'scroll',
      () => {
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const y = Math.max(0, Math.min(window.scrollY, maxScroll));
        if (y === lastY) return;
        bar.classList.toggle('is-hidden', y > lastY && y > bar.offsetHeight);
        lastY = y;
      },
      { passive: true }
    );
  }

  /**
   * 3. Fallback positioning for anchored popovers when CSS Anchor Positioning isn't supported
   */
  function initPopoverPositionFallback() {
    if (CSS.supports('position-area', 'block-end')) return;
    const menus = document.querySelectorAll('.m-popover-menu[data-anchored="user"]');
    menus.forEach((menu) => {
      const trigger = document.querySelector(`[popovertarget="${menu.id}"]`);
      if (!trigger) return;

      menu.addEventListener('toggle', (event) => {
        if (event.newState !== 'open') return;
        const tr = trigger.getBoundingClientRect();
        const mr = menu.getBoundingClientRect();
        const top = Math.min(tr.bottom + 8, window.innerHeight - mr.height - 12);
        const left = Math.max(12, Math.min(tr.right - mr.width, window.innerWidth - mr.width - 12));
        menu.style.top = `${top}px`;
        menu.style.left = `${left}px`;
        menu.style.right = 'auto';
      });
    });
  }

  /**
   * 4. Native <dialog> Delete Confirmation Modal
   */
  function initConfirmDeleteDialog() {
    const dialog = document.getElementById('confirm-delete-dialog');
    if (!dialog) return;

    const titleEl = document.getElementById('confirm-dialog-title');
    const msgEl = document.getElementById('confirm-dialog-message');
    let pendingForm = null;

    // Fallback for browsers without <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) dialog.close();
      });
    }

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-confirm-delete]');
      if (!trigger) return;
      e.preventDefault();

      pendingForm = trigger.closest('form');
      if (titleEl) {
        titleEl.textContent = trigger.getAttribute('data-confirm-title') || 'Delete this story?';
      }
      if (msgEl) {
        msgEl.textContent =
          trigger.getAttribute('data-confirm-message') ||
          'Deletion is permanent and cannot be undone.';
      }
      dialog.showModal();
    });

    dialog.addEventListener('close', () => {
      const val = dialog.returnValue;
      dialog.returnValue = ''; // Mandatory reset so stale values do not leak
      if (val === 'delete' && pendingForm) {
        const formToSubmit = pendingForm;
        pendingForm = null;
        formToSubmit.submit();
      } else {
        pendingForm = null;
      }
    });
  }

  /**
   * 5. Accessible Password Visibility Toggles
   */
  function initPasswordToggles() {
    document.querySelectorAll('[data-pw-toggle]').forEach((btn) => {
      const targetId = btn.getAttribute('data-pw-toggle');
      const input = document.getElementById(targetId);
      if (!input) return;

      btn.addEventListener('click', () => {
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(isPassword));
        btn.textContent = isPassword ? 'Hide' : 'Show';
        btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
      });
    });
  }

  /**
   * 6. Medium-style Reader Engagement (DB-backed Like & Comments, Bookmark, Share)
   */
  function initStoryEngagement() {
    const commentForm = document.querySelector('[data-comment-form]');
    const bookmarkBtn = document.getElementById('story-bookmark-btn');
    const shareBtn = document.getElementById('story-share-btn');
    const toastEl = document.getElementById('m-live-toast');

    function showToast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg;
      toastEl.hidden = false;
      clearTimeout(toastEl._timer);
      toastEl._timer = setTimeout(() => {
        toastEl.hidden = true;
      }, 2800);
    }

    // Real DB-backed Like toggle (supports both story details page and feed cards)
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-like-form]');
      if (!form) return;
      e.preventDefault();

      const primaryBtn = form.querySelector('button[type="submit"]');
      if (!primaryBtn || primaryBtn.disabled) return;

      const postId = form.getAttribute('data-post-id');
      const matchingForms = postId
        ? document.querySelectorAll(`form[data-like-form][data-post-id="${CSS.escape(postId)}"]`)
        : [form];

      matchingForms.forEach((f) => {
        const b = f.querySelector('button[type="submit"]');
        if (b) b.disabled = true;
      });

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await res.json() : {};
        if (!res.ok) {
          if (data.redirect) {
            window.location.href = data.redirect;
            return;
          }
          showToast(data.error || 'Could not update like');
          return;
        }
        matchingForms.forEach((f) => {
          const b = f.querySelector('button[type="submit"]');
          const countEl = f.querySelector('[data-like-count]') || document.getElementById('story-like-count');
          if (countEl) countEl.textContent = String(data.likeCount);
          if (b) {
            b.setAttribute('aria-pressed', data.liked ? 'true' : 'false');
            b.setAttribute('title', data.liked ? 'Remove like' : 'Like this story');
          }
        });
        showToast(data.liked ? 'Liked this story' : 'Removed like');
      } catch (_err) {
        showToast('Network error while updating like');
      } finally {
        matchingForms.forEach((f) => {
          const b = f.querySelector('button[type="submit"]');
          if (b) b.disabled = false;
        });
      }
    });

    // Real DB-backed Reader Response (Comment) submission
    if (commentForm) {
      const contentInput = document.getElementById('comment-content');
      const guestNameInput = document.getElementById('guest-name');
      const submitBtn = document.getElementById('comment-submit-btn');
      const errorBox = document.getElementById('comment-form-error');
      const listEl = document.getElementById('responses-list');
      const emptyEl = document.getElementById('responses-empty');
      const countEl = document.getElementById('story-comment-count');
      const topCountEl = document.getElementById('story-comment-count-top');

      commentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (errorBox) {
          errorBox.hidden = true;
          errorBox.textContent = '';
        }

        const content = contentInput ? contentInput.value.trim() : '';
        if (!content) {
          if (errorBox) {
            errorBox.textContent = 'Please write a response before posting.';
            errorBox.hidden = false;
          }
          contentInput?.focus();
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Posting…';
        }

        try {
          const body = new URLSearchParams();
          body.append('content', content);
          if (guestNameInput && guestNameInput.value.trim()) {
            body.append('guest_name', guestNameInput.value.trim());
          }

          const res = await fetch(commentForm.action, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            },
            body: body.toString(),
          });
          const data = await res.json();

          if (!res.ok) {
            if (errorBox) {
              errorBox.textContent = data.error || 'Could not post your response.';
              errorBox.hidden = false;
            }
            return;
          }

          if (contentInput) contentInput.value = '';
          if (countEl) countEl.textContent = String(data.commentCount);
          if (topCountEl) topCountEl.textContent = String(data.commentCount);
          if (emptyEl) emptyEl.classList.add('d-none');

          if (listEl && data.comment) {
            const item = buildResponseElement(data.comment, Boolean(data.isPostAuthor));
            listEl.prepend(item);
          }
          showToast('Response published');
        } catch (_err) {
          if (errorBox) {
            errorBox.textContent = 'Network error. Please try again.';
            errorBox.hidden = false;
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Respond';
          }
        }
      });
    }

    if (bookmarkBtn) {
      const postId = bookmarkBtn.getAttribute('data-post-id');
      const key = `m_saved_${postId}`;
      const labelEl = bookmarkBtn.querySelector('[data-bookmark-label]');
      const syncBookmark = (saved) => {
        bookmarkBtn.setAttribute('aria-pressed', String(saved));
        if (labelEl) labelEl.textContent = saved ? 'Saved' : 'Save';
      };
      syncBookmark(localStorage.getItem(key) === '1');

      bookmarkBtn.addEventListener('click', () => {
        const next = localStorage.getItem(key) !== '1';
        localStorage.setItem(key, next ? '1' : '0');
        syncBookmark(next);
        showToast(next ? 'Story saved to your reading list' : 'Removed from reading list');
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          showToast('Story link copied to clipboard');
        } catch (_e) {
          showToast('Copy link from your browser address bar');
        }
      });
    }
  }

  /**
   * Build a response <li> safely via DOM APIs (textContent prevents XSS).
   */
  function buildResponseElement(comment, isPostAuthor) {
    const authorName = comment.author || 'Guest Reader';
    const li = document.createElement('li');
    li.className = 'm-response-item';
    li.setAttribute('data-comment-id', String(comment.id));

    const header = document.createElement('div');
    header.className = 'm-response-header';

    const left = document.createElement('div');
    left.className = 'd-flex align-items-center gap-2';

    let avatar;
    if (comment.author_avatar) {
      avatar = document.createElement('img');
      avatar.src = `/uploads/${comment.author_avatar}`;
      avatar.alt = '';
      avatar.className = 'm-author-dot m-author-avatar-img';
    } else {
      avatar = document.createElement('div');
      avatar.className = 'm-author-dot';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = authorName.charAt(0).toUpperCase();
    }
    avatar.style.inlineSize = '32px';
    avatar.style.blockSize = '32px';
    avatar.style.fontSize = '0.78rem';

    const metaWrap = document.createElement('div');
    const nameRow = document.createElement('div');
    nameRow.className = 'd-flex align-items-center gap-2 flex-wrap';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'fw-semibold small';
    nameSpan.textContent = authorName;
    nameRow.appendChild(nameSpan);

    if (isPostAuthor) {
      const badge = document.createElement('span');
      badge.className = 'm-pill';
      badge.style.fontSize = '0.7rem';
      badge.style.padding = '0.15rem 0.5rem';
      badge.textContent = 'Author';
      nameRow.appendChild(badge);
    }

    const timeEl = document.createElement('time');
    timeEl.className = 'm-hint d-block';
    timeEl.textContent = 'Just now';

    metaWrap.appendChild(nameRow);
    metaWrap.appendChild(timeEl);
    left.appendChild(avatar);
    left.appendChild(metaWrap);

    const delForm = document.createElement('form');
    delForm.action = `/posts/comments/${comment.id}/delete`;
    delForm.method = 'POST';
    delForm.style.display = 'inline';

    const delBtn = document.createElement('button');
    delBtn.type = 'submit';
    delBtn.className = 'm-icon-action m-icon-action-danger';
    delBtn.setAttribute('data-confirm-delete', '');
    delBtn.setAttribute('data-confirm-title', 'Delete response?');
    delBtn.setAttribute('data-confirm-message', 'This will permanently remove your response.');
    delBtn.setAttribute('aria-label', `Delete response by ${authorName}`);
    delBtn.textContent = 'Delete';
    delForm.appendChild(delBtn);

    header.appendChild(left);
    header.appendChild(delForm);

    const body = document.createElement('p');
    body.className = 'm-response-body';
    body.textContent = comment.content;

    li.appendChild(header);
    li.appendChild(body);
    return li;
  }

  /**
   * 7. Live Profile Avatar Preview & Quick Upload
   */
  function initAvatarPreview() {
    document.querySelectorAll('[data-avatar-input]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !file.type.startsWith('image/')) return;

        const targetSel = input.getAttribute('data-avatar-preview');
        if (targetSel) {
          const previewContainer = document.querySelector(targetSel);
          if (previewContainer) {
            const url = URL.createObjectURL(file);
            if (previewContainer.tagName === 'IMG') {
              previewContainer.src = url;
            } else {
              const img = document.createElement('img');
              img.src = url;
              img.alt = '';
              img.className = previewContainer.className + ' m-author-avatar-img';
              img.style.cssText = previewContainer.style.cssText;
              previewContainer.replaceWith(img);
            }
          }
        }

        if (input.hasAttribute('data-avatar-auto-submit') && input.form) {
          input.form.submit();
        }
      });
    });
  }

  /**
   * 8. Responsive Sidebar / Navigation Drawer
   * - Desktop (>= 1080px): toggles persistent collapsible left sidebar
   * - Mobile/Tablet (< 1080px): acts as a scroll-snap popover="manual" modal drawer
   */
  function initSidebarDrawer() {
    const drawer = document.getElementById('m-drawer');
    const toggleBtn = document.getElementById('m-sidebar-toggle');
    const closeBtn = document.getElementById('m-drawer-close');
    const pageFrame = document.getElementById('m-page-frame');
    const siteHeader = document.querySelector('.m-header');
    if (!drawer || !toggleBtn) return;

    const scroller = drawer.querySelector('.Drawer-scroller');
    const sheet = drawer.querySelector('.Drawer-sheet');
    const narrowMql = window.matchMedia('(max-width: 1079px)');
    const COLLAPSE_KEY = 'hk_sidebar_collapsed';

    function syncLayoutMode() {
      const isNarrow = narrowMql.matches;
      if (isNarrow) {
        document.body.classList.remove('sidebar-collapsed');
        drawer.setAttribute('popover', 'manual');
        drawer.setAttribute('role', 'dialog');
        toggleBtn.setAttribute('aria-expanded', drawer.hasAttribute('aria-modal') ? 'true' : 'false');
      } else {
        if (drawer.hasAttribute('aria-modal')) {
          try {
            drawer.hidePopover();
          } catch (_e) {}
          drawer.removeAttribute('aria-modal');
        }
        drawer.removeAttribute('popover');
        drawer.removeAttribute('role');
        if (pageFrame) pageFrame.inert = false;
        if (siteHeader) siteHeader.inert = false;

        let collapsed = false;
        try {
          collapsed = localStorage.getItem(COLLAPSE_KEY) === '1';
        } catch (_e) {}
        document.body.classList.toggle('sidebar-collapsed', collapsed);
        toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      }
    }

    async function openMobileDrawer() {
      try {
        drawer.showPopover();
      } catch (_e) {
        return;
      }
      if (pageFrame) pageFrame.inert = true;
      if (siteHeader) siteHeader.inert = true;
      drawer.setAttribute('aria-modal', 'true');
      toggleBtn.setAttribute('aria-expanded', 'true');

      if (scroller && !CSS.supports('scroll-initial-target', 'nearest')) {
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      if (scroller) {
        scroller.scrollTo({ left: 0, behavior: 'auto' });
      }
    }

    function closeMobileDrawer() {
      if (!drawer.hasAttribute('aria-modal') || !scroller) return;
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    }

    function onDrawerClosed() {
      if (!drawer.hasAttribute('aria-modal')) return;
      try {
        drawer.hidePopover();
      } catch (_e) {}
      if (pageFrame) pageFrame.inert = false;
      if (siteHeader) siteHeader.inert = false;
      drawer.removeAttribute('aria-modal');
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.focus();
    }

    if (sheet && scroller) {
      const visibleThreshold = Math.max(0.01, 1 / Math.max(320, window.innerWidth));
      const observer = new IntersectionObserver(
        (entries) => {
          if (!narrowMql.matches) return;
          const entry = entries.at(-1);
          if (!entry) return;
          if (entry.intersectionRatio < visibleThreshold) onDrawerClosed();
        },
        { root: drawer, threshold: [visibleThreshold, 1] }
      );
      observer.observe(sheet);

      if (!CSS.supports('animation-timeline: scroll()')) {
        scroller.addEventListener('scroll', () => {
          if (!narrowMql.matches || !sheet.offsetWidth) return;
          const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
          drawer.style.setProperty('--drawer-backdrop', String(ratio));
        });
      }
    }

    toggleBtn.addEventListener('click', () => {
      if (narrowMql.matches) {
        if (drawer.hasAttribute('aria-modal')) {
          closeMobileDrawer();
        } else {
          openMobileDrawer();
        }
      } else {
        const nextCollapsed = !document.body.classList.contains('sidebar-collapsed');
        document.body.classList.toggle('sidebar-collapsed', nextCollapsed);
        toggleBtn.setAttribute('aria-expanded', String(!nextCollapsed));
        try {
          localStorage.setItem(COLLAPSE_KEY, nextCollapsed ? '1' : '0');
        } catch (_e) {}
      }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', closeMobileDrawer);
    }

    drawer.addEventListener('click', (event) => {
      if (narrowMql.matches && sheet && !sheet.contains(event.target)) {
        closeMobileDrawer();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && narrowMql.matches && drawer.hasAttribute('aria-modal')) {
        closeMobileDrawer();
      }
    });

    narrowMql.addEventListener('change', syncLayoutMode);
    syncLayoutMode();
  }
})();

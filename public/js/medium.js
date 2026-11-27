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
    initCursorInfiniteScroll();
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
        if (formToSubmit.matches('[data-comment-delete-form]') && typeof formToSubmit.requestSubmit === 'function') {
          formToSubmit.requestSubmit();
        } else {
          formToSubmit.submit();
        }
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
    const responsesCountEl = document.getElementById('story-comment-count');
    const responsesTopCountEl = document.getElementById('story-comment-count-top');
    const responsesEmptyEl = document.getElementById('responses-empty');
    const responsesListEl = document.getElementById('responses-list');

    function syncResponseCount(nextCount) {
      const countNum = Number(nextCount) || 0;
      if (responsesCountEl) responsesCountEl.textContent = String(countNum);
      if (responsesTopCountEl) responsesTopCountEl.textContent = String(countNum);
      if (responsesEmptyEl) {
        responsesEmptyEl.classList.toggle('d-none', countNum > 0);
      }
    }

    if (commentForm) {
      const contentInput = document.getElementById('comment-content');
      const guestNameInput = document.getElementById('guest-name');
      const submitBtn = document.getElementById('comment-submit-btn');
      const errorBox = document.getElementById('comment-form-error');

      if (contentInput) {
        contentInput.addEventListener('input', () => {
          contentInput.removeAttribute('aria-invalid');
          if (errorBox) {
            errorBox.hidden = true;
            errorBox.textContent = '';
          }
        });
      }

      commentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (errorBox) {
          errorBox.hidden = true;
          errorBox.textContent = '';
        }

        const content = contentInput ? contentInput.value.trim() : '';
        if (!content) {
          if (contentInput) contentInput.setAttribute('aria-invalid', 'true');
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
            credentials: 'same-origin',
            body: body.toString(),
          });
          const isJson = res.headers.get('content-type')?.includes('application/json');
          const data = isJson ? await res.json() : {};

          if (!res.ok) {
            if (data.redirect) {
              window.location.href = data.redirect;
              return;
            }
            if (errorBox) {
              errorBox.textContent = data.error || 'Could not post your response.';
              errorBox.hidden = false;
            }
            return;
          }

          if (contentInput) {
            contentInput.value = '';
            contentInput.removeAttribute('aria-invalid');
          }
          syncResponseCount(data.commentCount);

          if (responsesListEl && data.comment) {
            const isLoggedIn = responsesListEl.getAttribute('data-is-logged-in') === 'true';
            const item = buildResponseElement(
              data.comment,
              Boolean(data.isPostAuthor),
              Boolean(data.canDelete),
              isLoggedIn
            );
            responsesListEl.prepend(item);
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

    // Comment & Reply Heart Reaction toggle
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-comment-like-form]');
      if (!form) return;
      e.preventDefault();

      const btn = form.querySelector('button[type="submit"]');
      if (!btn || btn.disabled) return;
      btn.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await res.json() : {};
        if (!res.ok) {
          showToast(data.error || 'Could not update reaction');
          return;
        }
        const countEl = form.querySelector('[data-comment-like-count]');
        if (countEl) countEl.textContent = String(data.likeCount);
        btn.setAttribute('aria-pressed', data.liked ? 'true' : 'false');
        btn.setAttribute('title', data.liked ? 'Remove like' : 'Like this response');
        showToast(data.liked ? 'Liked response' : 'Removed like');
      } catch (_err) {
        showToast('Network error while updating reaction');
      } finally {
        btn.disabled = false;
      }
    });

    // Inline Reply composer toggle & cancel
    function setReplyExpanded(parentId, expanded) {
      document
        .querySelectorAll(`[data-reply-toggle="${CSS.escape(String(parentId))}"]`)
        .forEach((btn) => btn.setAttribute('aria-expanded', String(expanded)));
    }

    document.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-reply-toggle]');
      if (toggleBtn) {
        const parentId = toggleBtn.getAttribute('data-reply-toggle');
        const composer = document.getElementById(`reply-composer-${parentId}`);
        if (!composer) return;

        const replyTo = toggleBtn.getAttribute('data-reply-to');
        const textarea = composer.querySelector('textarea[name="content"]');
        const isFromNestedReply = Boolean(toggleBtn.closest('.m-reply-item'));
        const shouldOpen = composer.hidden || isFromNestedReply;

        composer.hidden = !shouldOpen;
        setReplyExpanded(parentId, shouldOpen);

        if (shouldOpen && textarea) {
          if (replyTo) {
            textarea.placeholder = `Reply to ${replyTo}…`;
          }
          textarea.focus();
        }
        return;
      }

      const cancelBtn = e.target.closest('[data-reply-cancel]');
      if (cancelBtn) {
        const parentId = cancelBtn.getAttribute('data-reply-cancel');
        const composer = document.getElementById(`reply-composer-${parentId}`);
        const errorBox = document.getElementById(`reply-error-${parentId}`);
        if (composer) {
          const textarea = composer.querySelector('textarea[name="content"]');
          if (textarea) textarea.removeAttribute('aria-invalid');
          composer.hidden = true;
        }
        if (errorBox) {
          errorBox.hidden = true;
          errorBox.textContent = '';
        }
        setReplyExpanded(parentId, false);
        const firstToggle = document.querySelector(`[data-reply-toggle="${CSS.escape(String(parentId))}"]`);
        firstToggle?.focus();
      }
    });

    // Clear inline reply validation error as soon as user types
    document.addEventListener('input', (e) => {
      const textarea = e.target.closest('form[data-reply-form] textarea[name="content"]');
      if (!textarea) return;
      textarea.removeAttribute('aria-invalid');
      const form = textarea.closest('form[data-reply-form]');
      const parentId = form ? form.getAttribute('data-parent-id') : null;
      const errorBox = parentId ? document.getElementById(`reply-error-${parentId}`) : null;
      if (errorBox) {
        errorBox.hidden = true;
        errorBox.textContent = '';
      }
    });

    // Inline Reply submission
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-reply-form]');
      if (!form) return;
      e.preventDefault();

      const parentId = form.getAttribute('data-parent-id');
      const textarea = form.querySelector('textarea[name="content"]');
      const guestInput = form.querySelector('input[name="guest_name"]');
      const submitBtn = form.querySelector('[data-reply-submit]');
      const errorBox = document.getElementById(`reply-error-${parentId}`);

      if (errorBox) {
        errorBox.hidden = true;
        errorBox.textContent = '';
      }

      const content = textarea ? textarea.value.trim() : '';
      if (!content) {
        if (textarea) textarea.setAttribute('aria-invalid', 'true');
        if (errorBox) {
          errorBox.textContent = 'Please write a reply before posting.';
          errorBox.hidden = false;
        }
        textarea?.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Posting…';
      }

      try {
        const body = new URLSearchParams();
        body.append('content', content);
        if (guestInput && guestInput.value.trim()) {
          body.append('guest_name', guestInput.value.trim());
        }

        const res = await fetch(form.action, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          credentials: 'same-origin',
          body: body.toString(),
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await res.json() : {};

        if (!res.ok) {
          if (data.redirect) {
            window.location.href = data.redirect;
            return;
          }
          if (errorBox) {
            errorBox.textContent = data.error || 'Could not post your reply.';
            errorBox.hidden = false;
          }
          return;
        }

        if (textarea) {
          textarea.value = '';
          textarea.removeAttribute('aria-invalid');
        }
        const composer = document.getElementById(`reply-composer-${parentId}`);
        if (composer) composer.hidden = true;
        setReplyExpanded(parentId, false);
        syncResponseCount(data.commentCount);

        const repliesList = document.querySelector(`[data-replies-list="${CSS.escape(String(parentId))}"]`);
        if (repliesList && data.reply) {
          const replyItem = buildReplyElement(
            data.reply,
            parentId,
            Boolean(data.isPostAuthor),
            Boolean(data.canDelete)
          );
          repliesList.appendChild(replyItem);
          repliesList.hidden = false;
        }
        showToast('Reply published');
      } catch (_err) {
        if (errorBox) {
          errorBox.textContent = 'Network error. Please try again.';
          errorBox.hidden = false;
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Reply';
        }
      }
    });

    // AJAX Comment / Reply Deletion (triggered after native <dialog> confirmation)
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-comment-delete-form]');
      if (!form) return;
      e.preventDefault();

      const btn = form.querySelector('button[type="submit"]');
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;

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
          showToast(data.error || 'Could not delete response');
          return;
        }

        const item = form.closest('li[data-comment-id]');
        const parentRepliesList = item ? item.closest('ul.m-replies-list') : null;
        if (item) item.remove();
        if (parentRepliesList && parentRepliesList.querySelectorAll('li').length === 0) {
          parentRepliesList.hidden = true;
        }

        syncResponseCount(data.commentCount);
        showToast(data.parentId ? 'Reply deleted' : 'Response deleted');
      } catch (_err) {
        showToast('Network error while deleting response');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    // Real DB-backed Save (Bookmark) toggle for logged-in user
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-save-form]');
      if (!form) return;
      e.preventDefault();

      const btn = form.querySelector('button[type="submit"]');
      if (!btn || btn.disabled) return;
      btn.disabled = true;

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
          showToast(data.error || 'Could not update reading list');
          return;
        }
        const saved = Boolean(data.saved);
        btn.setAttribute('aria-pressed', String(saved));
        btn.setAttribute('title', saved ? 'Remove from your library' : 'Save to your library');
        const labelEl = btn.querySelector('[data-bookmark-label]');
        if (labelEl) labelEl.textContent = saved ? 'Saved' : 'Save';
        const svgEl = btn.querySelector('svg');
        if (svgEl) svgEl.setAttribute('fill', saved ? 'currentColor' : 'none');
        showToast(saved ? 'Story saved to your library' : 'Removed from your library');
      } catch (_err) {
        showToast('Network error while updating library');
      } finally {
        btn.disabled = false;
      }
    });

    // Real DB-backed Remove from Library (/library)
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form[data-library-unsave-form]');
      if (!form) return;
      e.preventDefault();

      const btn = form.querySelector('button[type="submit"]');
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;

      try {
        const body = new URLSearchParams();
        body.append('action', 'remove');
        const res = await fetch(form.action, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          credentials: 'same-origin',
          body: body.toString(),
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await res.json() : {};
        if (!res.ok) {
          if (data.redirect) {
            window.location.href = data.redirect;
            return;
          }
          showToast(data.error || 'Could not remove story');
          return;
        }
        const row = form.closest('[data-library-post-id]');
        if (row) row.remove();
        const remaining = document.querySelectorAll('#library-saved-list [data-library-post-id]').length;
        const emptyEl = document.getElementById('library-empty');
        if (emptyEl) emptyEl.classList.toggle('d-none', remaining > 0);
        showToast('Removed from your library');
      } catch (_err) {
        showToast('Network error while updating library');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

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

  function createReplySvgIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const polyline = document.createElementNS(ns, 'polyline');
    polyline.setAttribute('points', '9 17 4 12 9 7');
    svg.appendChild(polyline);

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M20 18v-2a4 4 0 0 0-4-4H4');
    svg.appendChild(path);
    return svg;
  }

  function buildCommentActionsRow(commentId, threadParentId, authorName, likeCount, hasLiked) {
    const actions = document.createElement('div');
    actions.className = 'm-response-actions';

    const likeForm = document.createElement('form');
    likeForm.action = `/posts/comments/${Number(commentId)}/like`;
    likeForm.method = 'POST';
    likeForm.className = 'd-inline';
    likeForm.setAttribute('data-comment-like-form', '');
    likeForm.setAttribute('data-comment-id', String(Number(commentId)));

    const likeBtn = document.createElement('button');
    likeBtn.type = 'submit';
    likeBtn.className = 'm-meta-stat m-meta-stat-btn';
    likeBtn.setAttribute('aria-pressed', hasLiked ? 'true' : 'false');
    likeBtn.setAttribute('aria-label', `Like response by ${authorName}`);
    likeBtn.setAttribute('title', hasLiked ? 'Remove like' : 'Like this response');

    likeBtn.appendChild(
      createSvgIcon(
        'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
        'm-heart-icon'
      )
    );

    const countSpan = document.createElement('span');
    countSpan.setAttribute('data-comment-like-count', '');
    countSpan.textContent = String(Number(likeCount) || 0);
    likeBtn.appendChild(countSpan);

    const srSpan = document.createElement('span');
    srSpan.className = 'visually-hidden';
    srSpan.textContent = 'likes';
    likeBtn.appendChild(srSpan);

    likeForm.appendChild(likeBtn);
    actions.appendChild(likeForm);

    const replyBtn = document.createElement('button');
    replyBtn.type = 'button';
    replyBtn.className = 'm-response-action-btn';
    replyBtn.setAttribute('data-reply-toggle', String(Number(threadParentId)));
    replyBtn.setAttribute('data-reply-to', authorName);
    replyBtn.setAttribute('aria-expanded', 'false');
    replyBtn.setAttribute('aria-controls', `reply-composer-${Number(threadParentId)}`);
    replyBtn.appendChild(createReplySvgIcon());

    const replyLabel = document.createElement('span');
    replyLabel.textContent = 'Reply';
    replyBtn.appendChild(replyLabel);

    actions.appendChild(replyBtn);
    return actions;
  }

  /**
   * Build a top-level response <li> safely via DOM APIs (textContent prevents XSS).
   */
  function buildResponseElement(comment, isPostAuthor, canDelete = true, isLoggedIn = false) {
    const commentId = Number(comment.id);
    const authorName = comment.author || 'Guest Reader';
    const li = document.createElement('li');
    li.className = 'm-response-item';
    li.id = `comment-${commentId}`;
    li.setAttribute('data-comment-id', String(commentId));

    const header = document.createElement('div');
    header.className = 'm-response-header';

    const left = document.createElement('div');
    left.className = 'd-flex align-items-center gap-2';

    let avatar;
    if (comment.author_avatar) {
      avatar = document.createElement('img');
      avatar.src = `/uploads/${encodeURIComponent(String(comment.author_avatar))}`;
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
    header.appendChild(left);

    if (canDelete) {
      const delForm = document.createElement('form');
      delForm.action = `/posts/comments/${commentId}/delete`;
      delForm.method = 'POST';
      delForm.style.display = 'inline';
      delForm.setAttribute('data-comment-delete-form', '');
      delForm.setAttribute('data-comment-id', String(commentId));

      const delBtn = document.createElement('button');
      delBtn.type = 'submit';
      delBtn.className = 'm-icon-action m-icon-action-danger';
      delBtn.setAttribute('data-confirm-delete', '');
      delBtn.setAttribute('data-confirm-title', 'Delete response?');
      delBtn.setAttribute('data-confirm-message', 'This will permanently remove this response and any replies to it.');
      delBtn.setAttribute('aria-label', `Delete response by ${authorName}`);
      delBtn.textContent = 'Delete';
      delForm.appendChild(delBtn);
      header.appendChild(delForm);
    }

    const body = document.createElement('p');
    body.className = 'm-response-body';
    body.textContent = comment.content;

    const actions = buildCommentActionsRow(commentId, commentId, authorName, comment.like_count || 0, Boolean(comment.has_liked));

    // Inline reply composer for newly created comment
    const composer = document.createElement('div');
    composer.id = `reply-composer-${commentId}`;
    composer.className = 'm-reply-composer';
    composer.hidden = true;

    const errBox = document.createElement('div');
    errBox.id = `reply-error-${commentId}`;
    errBox.className = 'm-alert-error';
    errBox.setAttribute('role', 'alert');
    errBox.hidden = true;
    composer.appendChild(errBox);

    const replyForm = document.createElement('form');
    replyForm.action = `/posts/comments/${commentId}/reply`;
    replyForm.method = 'POST';
    replyForm.setAttribute('data-reply-form', '');
    replyForm.setAttribute('data-parent-id', String(commentId));

    if (!isLoggedIn) {
      const guestField = document.createElement('div');
      guestField.className = 'm-field mb-2';

      const guestLabel = document.createElement('label');
      guestLabel.setAttribute('for', `reply-guest-${commentId}`);
      guestLabel.className = 'm-label';
      guestLabel.textContent = 'Your name (optional)';

      const guestInput = document.createElement('input');
      guestInput.id = `reply-guest-${commentId}`;
      guestInput.type = 'text';
      guestInput.name = 'guest_name';
      guestInput.className = 'm-input';
      guestInput.maxLength = 80;
      guestInput.autocomplete = 'name';
      guestInput.placeholder = 'Guest Reader';

      guestField.appendChild(guestLabel);
      guestField.appendChild(guestInput);
      replyForm.appendChild(guestField);
    }

    const textField = document.createElement('div');
    textField.className = 'm-field mb-2';

    const textLabel = document.createElement('label');
    textLabel.setAttribute('for', `reply-content-${commentId}`);
    textLabel.className = 'visually-hidden';
    textLabel.textContent = `Reply to ${authorName}`;

    const textarea = document.createElement('textarea');
    textarea.id = `reply-content-${commentId}`;
    textarea.name = 'content';
    textarea.className = 'm-textarea m-reply-textarea';
    textarea.rows = 2;
    textarea.maxLength = 2000;
    textarea.setAttribute('aria-describedby', `reply-error-${commentId}`);
    textarea.placeholder = `Reply to ${authorName}…`;
    textarea.required = true;

    textField.appendChild(textLabel);
    textField.appendChild(textarea);
    replyForm.appendChild(textField);

    const btnRow = document.createElement('div');
    btnRow.className = 'd-flex justify-content-end align-items-center gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'm-btn m-btn-subtle m-btn-sm';
    cancelBtn.setAttribute('data-reply-cancel', String(commentId));
    cancelBtn.textContent = 'Cancel';

    const submitReplyBtn = document.createElement('button');
    submitReplyBtn.type = 'submit';
    submitReplyBtn.className = 'm-btn m-btn-primary m-btn-sm';
    submitReplyBtn.setAttribute('data-reply-submit', '');
    submitReplyBtn.textContent = 'Reply';

    btnRow.appendChild(cancelBtn);
    btnRow.appendChild(submitReplyBtn);
    replyForm.appendChild(btnRow);
    composer.appendChild(replyForm);

    const repliesUl = document.createElement('ul');
    repliesUl.className = 'm-replies-list';
    repliesUl.setAttribute('data-replies-list', String(commentId));
    repliesUl.hidden = true;

    li.appendChild(header);
    li.appendChild(body);
    li.appendChild(actions);
    li.appendChild(composer);
    li.appendChild(repliesUl);
    return li;
  }

  /**
   * Build a nested reply <li> safely via DOM APIs (textContent prevents XSS).
   */
  function buildReplyElement(reply, parentId, isPostAuthor, canDelete = true) {
    const replyId = Number(reply.id);
    const rootParentId = Number(parentId);
    const authorName = reply.author || 'Guest Reader';

    const li = document.createElement('li');
    li.className = 'm-reply-item';
    li.id = `comment-${replyId}`;
    li.setAttribute('data-comment-id', String(replyId));
    li.setAttribute('data-parent-id', String(rootParentId));

    const header = document.createElement('div');
    header.className = 'm-response-header';

    const left = document.createElement('div');
    left.className = 'd-flex align-items-center gap-2';

    let avatar;
    if (reply.author_avatar) {
      avatar = document.createElement('img');
      avatar.src = `/uploads/${encodeURIComponent(String(reply.author_avatar))}`;
      avatar.alt = '';
      avatar.className = 'm-author-dot m-author-avatar-img';
    } else {
      avatar = document.createElement('div');
      avatar.className = 'm-author-dot';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = authorName.charAt(0).toUpperCase();
    }
    avatar.style.inlineSize = '26px';
    avatar.style.blockSize = '26px';
    avatar.style.fontSize = '0.7rem';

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
      badge.style.fontSize = '0.68rem';
      badge.style.padding = '0.12rem 0.45rem';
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
    header.appendChild(left);

    if (canDelete) {
      const delForm = document.createElement('form');
      delForm.action = `/posts/comments/${replyId}/delete`;
      delForm.method = 'POST';
      delForm.style.display = 'inline';
      delForm.setAttribute('data-comment-delete-form', '');
      delForm.setAttribute('data-comment-id', String(replyId));

      const delBtn = document.createElement('button');
      delBtn.type = 'submit';
      delBtn.className = 'm-icon-action m-icon-action-danger';
      delBtn.setAttribute('data-confirm-delete', '');
      delBtn.setAttribute('data-confirm-title', 'Delete reply?');
      delBtn.setAttribute('data-confirm-message', 'This will permanently remove this reply.');
      delBtn.setAttribute('aria-label', `Delete reply by ${authorName}`);
      delBtn.textContent = 'Delete';
      delForm.appendChild(delBtn);
      header.appendChild(delForm);
    }

    const body = document.createElement('p');
    body.className = 'm-response-body';
    body.textContent = reply.content;

    const actions = buildCommentActionsRow(replyId, rootParentId, authorName, reply.like_count || 0, Boolean(reply.has_liked));

    li.appendChild(header);
    li.appendChild(body);
    li.appendChild(actions);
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

  /**
   * 9. Home Feed Cursor Pagination with Intersection Observer
   */
  function initCursorInfiniteScroll() {
    const sentinel = document.querySelector('[data-cursor-feed]');
    const listEl = document.getElementById('home-feed-list');
    if (!sentinel || !listEl) return;

    const loaderEl = sentinel.querySelector('[data-feed-loader]');
    const errorEl = sentinel.querySelector('[data-feed-error]');
    const errorTextEl = sentinel.querySelector('[data-feed-error-text]');
    const retryBtn = sentinel.querySelector('[data-feed-retry]');
    const loadMoreBtn = sentinel.querySelector('[data-feed-load-more]');
    const endEl = sentinel.querySelector('[data-feed-end]');

    const endpoint = sentinel.getAttribute('data-endpoint') || '/posts/feed';
    const limit = Number.parseInt(sentinel.getAttribute('data-limit') || '6', 10) || 6;
    let nextCursor = sentinel.getAttribute('data-next-cursor') || '';
    let hasMore = sentinel.getAttribute('data-has-more') === 'true' && Boolean(nextCursor);
    let isLoading = false;
    let hasError = false;
    let observer = null;

    const seenPostIds = new Set();
    listEl.querySelectorAll('[data-post-id]').forEach((el) => {
      const id = el.getAttribute('data-post-id');
      if (id) seenPostIds.add(String(id));
    });

    if (!hasMore) {
      if (endEl) endEl.hidden = false;
      return;
    }

    async function loadNextBatch() {
      if (isLoading || !hasMore || !nextCursor || hasError) return;

      isLoading = true;
      if (errorEl) errorEl.hidden = true;
      if (loadMoreBtn) loadMoreBtn.hidden = true;
      if (loaderEl) loaderEl.hidden = false;

      try {
        const requestUrl = new URL(endpoint, window.location.origin);
        requestUrl.searchParams.set('cursor', nextCursor);
        requestUrl.searchParams.set('limit', String(limit));

        const fetchOptions = {
          headers: { Accept: 'application/json' },
          credentials: 'same-origin',
        };
        if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
          fetchOptions.signal = AbortSignal.timeout(12000);
        }

        const res = await fetch(requestUrl.toString(), fetchOptions);
        const isJson = res.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await res.json() : {};

        if (!res.ok) {
          throw new Error(data.error || 'Could not load more stories.');
        }

        const posts = Array.isArray(data.posts) ? data.posts : [];
        const fragment = document.createDocumentFragment();
        for (const post of posts) {
          const idKey = String(post.id);
          if (seenPostIds.has(idKey)) continue;
          seenPostIds.add(idKey);
          fragment.appendChild(buildFeedArticleElement(post));
        }

        if (fragment.childNodes.length > 0) {
          listEl.appendChild(fragment);
        }

        nextCursor = data.nextCursor ? String(data.nextCursor) : '';
        hasMore = Boolean(data.hasMore && nextCursor);
        sentinel.setAttribute('data-next-cursor', nextCursor);
        sentinel.setAttribute('data-has-more', String(hasMore));
      } catch (err) {
        hasError = true;
        if (errorTextEl) {
          errorTextEl.textContent =
            err && err.name === 'TimeoutError'
              ? 'Loading timed out. Please try again.'
              : 'Couldn\u2019t load more stories.';
        }
        if (errorEl) errorEl.hidden = false;
      } finally {
        isLoading = false;
        if (loaderEl) loaderEl.hidden = true;

        if (!hasMore) {
          if (observer) observer.disconnect();
          if (loadMoreBtn) loadMoreBtn.hidden = true;
          if (endEl) endEl.hidden = false;
        } else if (!hasError) {
          if (observer) {
            const rect = sentinel.getBoundingClientRect();
            if (rect.top <= window.innerHeight + 250) {
              requestAnimationFrame(() => loadNextBatch());
            }
          } else if (loadMoreBtn) {
            loadMoreBtn.hidden = false;
          }
        }
      }
    }

    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        hasError = false;
        loadNextBatch();
      });
    }

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            loadNextBatch();
          }
        },
        { rootMargin: '250px 0px', threshold: 0 }
      );
      observer.observe(sentinel);
    } else if (loadMoreBtn) {
      loadMoreBtn.hidden = false;
      loadMoreBtn.addEventListener('click', () => loadNextBatch());
    }
  }

  function createSvgIcon(pathD, className) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    if (className) svg.setAttribute('class', className);
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', pathD);
    svg.appendChild(path);
    return svg;
  }

  /**
   * Build a feed <article class="m-article-row"> safely via DOM APIs.
   */
  function buildFeedArticleElement(post) {
    const postId = Number(post.id);
    const article = document.createElement('article');
    article.className = 'm-article-row m-article-row-deferred';
    article.setAttribute('data-post-id', String(postId));

    // Author Meta Header
    const authorLine = document.createElement('div');
    authorLine.className = 'm-article-author-line';

    if (post.author_avatar) {
      const avatarImg = document.createElement('img');
      avatarImg.src = `/uploads/${encodeURIComponent(String(post.author_avatar))}`;
      avatarImg.alt = '';
      avatarImg.className = 'm-author-dot m-author-avatar-img';
      avatarImg.loading = 'lazy';
      authorLine.appendChild(avatarImg);
    } else {
      const avatarDot = document.createElement('span');
      avatarDot.className = 'm-author-dot';
      avatarDot.setAttribute('aria-hidden', 'true');
      avatarDot.textContent = post.author_initial || 'U';
      authorLine.appendChild(avatarDot);
    }

    const authorName = document.createElement('span');
    authorName.className = 'fw-medium';
    authorName.textContent = post.author || `Member #${post.user_id}`;
    authorLine.appendChild(authorName);

    if (post.category_name && post.category_id) {
      const inLabel = document.createElement('span');
      inLabel.className = 'm-in-label';
      inLabel.textContent = 'in';
      authorLine.appendChild(inLabel);

      const catLink = document.createElement('a');
      catLink.href = `/posts/category/${Number(post.category_id)}`;
      catLink.className = 'm-category-inline';
      catLink.textContent = post.category_name;
      authorLine.appendChild(catLink);
    }

    const dotSpan = document.createElement('span');
    dotSpan.className = 'm-in-label';
    dotSpan.setAttribute('aria-hidden', 'true');
    dotSpan.textContent = '\u00B7';
    authorLine.appendChild(dotSpan);

    const timeEl = document.createElement('time');
    timeEl.className = 'm-in-label';
    timeEl.setAttribute('datetime', post.iso_date || '');
    timeEl.textContent = post.formatted_date || '';
    authorLine.appendChild(timeEl);

    article.appendChild(authorLine);

    // Body Grid
    const bodyGrid = document.createElement('div');
    bodyGrid.className = 'm-article-body-grid';

    const leftCol = document.createElement('div');

    const titleHeading = document.createElement('h2');
    titleHeading.className = 'm-article-title';
    const titleLink = document.createElement('a');
    titleLink.href = `/posts/${postId}`;
    titleLink.textContent = post.title || '';
    titleHeading.appendChild(titleLink);
    leftCol.appendChild(titleHeading);

    const excerptEl = document.createElement('p');
    excerptEl.className = 'm-article-excerpt';
    excerptEl.textContent = post.excerpt || '';
    leftCol.appendChild(excerptEl);

    const metaRow = document.createElement('div');
    metaRow.className = 'm-article-meta-row';

    const metaLeft = document.createElement('div');
    metaLeft.className = 'm-meta-left';

    if (post.primary_tag && post.primary_tag.id) {
      const tagLink = document.createElement('a');
      tagLink.href = `/posts/tag/${Number(post.primary_tag.id)}`;
      tagLink.className = 'm-pill';
      tagLink.textContent = post.primary_tag.name || '';
      metaLeft.appendChild(tagLink);
    }

    const readTimeSpan = document.createElement('span');
    readTimeSpan.textContent = `${Number(post.read_time) || 1} min read`;
    metaLeft.appendChild(readTimeSpan);

    // Like Form
    const likeForm = document.createElement('form');
    likeForm.action = `/posts/${postId}/like`;
    likeForm.method = 'POST';
    likeForm.className = 'd-inline';
    likeForm.setAttribute('data-like-form', '');
    likeForm.setAttribute('data-post-id', String(postId));

    const isLiked = Boolean(post.has_liked);
    const likeBtn = document.createElement('button');
    likeBtn.type = 'submit';
    likeBtn.className = 'm-meta-stat m-meta-stat-btn';
    likeBtn.setAttribute('aria-pressed', isLiked ? 'true' : 'false');
    likeBtn.setAttribute('aria-label', `Like ${post.title || 'story'}`);
    likeBtn.setAttribute('title', isLiked ? 'Remove like' : 'Like this story');

    likeBtn.appendChild(
      createSvgIcon(
        'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
        'm-heart-icon'
      )
    );

    const likeCountSpan = document.createElement('span');
    likeCountSpan.setAttribute('data-like-count', '');
    likeCountSpan.textContent = String(Number(post.like_count) || 0);
    likeBtn.appendChild(likeCountSpan);

    const likesSr = document.createElement('span');
    likesSr.className = 'visually-hidden';
    likesSr.textContent = 'likes';
    likeBtn.appendChild(likesSr);

    likeForm.appendChild(likeBtn);
    metaLeft.appendChild(likeForm);

    // Responses Link
    const commentLink = document.createElement('a');
    commentLink.href = `/posts/${postId}#responses`;
    commentLink.className = 'm-meta-stat m-meta-stat-link';
    commentLink.setAttribute('title', 'Responses');
    commentLink.appendChild(
      createSvgIcon('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z')
    );

    const commentCountSpan = document.createElement('span');
    commentCountSpan.textContent = String(Number(post.comment_count) || 0);
    commentLink.appendChild(commentCountSpan);

    const responsesSr = document.createElement('span');
    responsesSr.className = 'visually-hidden';
    responsesSr.textContent = 'responses';
    commentLink.appendChild(responsesSr);

    metaLeft.appendChild(commentLink);
    metaRow.appendChild(metaLeft);

    leftCol.appendChild(metaRow);
    bodyGrid.appendChild(leftCol);

    if (post.photo) {
      const thumbLink = document.createElement('a');
      thumbLink.href = `/posts/${postId}`;
      thumbLink.className = 'm-article-thumb-link';
      thumbLink.setAttribute('tabindex', '-1');
      thumbLink.setAttribute('aria-hidden', 'true');

      const thumbImg = document.createElement('img');
      thumbImg.src = `/uploads/${encodeURIComponent(String(post.photo))}`;
      thumbImg.alt = '';
      thumbImg.className = 'm-article-thumb';
      thumbImg.width = 160;
      thumbImg.height = 107;
      thumbImg.loading = 'lazy';

      thumbLink.appendChild(thumbImg);
      bodyGrid.appendChild(thumbLink);
    }

    article.appendChild(bodyGrid);
    return article;
  }
})();

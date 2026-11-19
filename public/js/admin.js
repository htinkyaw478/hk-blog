/**
 * SQL Express Admin Portal - Client-Side Controller
 * Production-grade interactivity: Live search, table filters, confirm modals, tab routing
 */

document.addEventListener('DOMContentLoaded', () => {
  initSidebarToggle();
  initTabRouting();
  initConfirmModal();
  initTableLiveSearch();
  initTableFilters();
  initGlobalCommandSearch();
  initAutoDismissAlerts();
});

/**
 * 1. Sidebar Toggle (Desktop Collapsible + Mobile Drawer & Backdrop)
 */
function initSidebarToggle() {
  const toggleBtn = document.getElementById('sidebarToggleBtn');
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  if (!toggleBtn || !sidebar || !backdrop) return;

  const isMobile = () => window.matchMedia('(max-width: 991.98px)').matches;
  const savedCollapsed = localStorage.getItem('hk_admin_sidebar_collapsed') === '1';

  if (!isMobile() && savedCollapsed) {
    document.body.classList.add('admin-sidebar-collapsed');
    toggleBtn.setAttribute('aria-expanded', 'false');
  }

  toggleBtn.addEventListener('click', () => {
    if (isMobile()) {
      const open = sidebar.classList.toggle('show');
      backdrop.classList.toggle('show', open);
      toggleBtn.setAttribute('aria-expanded', String(open));
    } else {
      const collapsed = document.body.classList.toggle('admin-sidebar-collapsed');
      localStorage.setItem('hk_admin_sidebar_collapsed', collapsed ? '1' : '0');
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }
  });

  backdrop.addEventListener('click', () => {
    sidebar.classList.remove('show');
    backdrop.classList.remove('show');
    toggleBtn.setAttribute('aria-expanded', 'false');
  });
}

/**
 * 2. Tab Navigation & Hash / Query Persistence
 */
function initTabRouting() {
  const tabButtons = document.querySelectorAll('[data-admin-tab]');
  const tabPanes = document.querySelectorAll('.admin-tab-pane');

  function activateTab(tabId) {
    if (!tabId) return;

    tabButtons.forEach((btn) => {
      if (btn.getAttribute('data-admin-tab') === tabId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    tabPanes.forEach((pane) => {
      if (pane.id === `${tabId}Pane`) {
        pane.classList.remove('d-none');
      } else {
        pane.classList.add('d-none');
      }
    });

    // Update active nav-link in sidebar as well
    const sidebarLinks = document.querySelectorAll('.admin-sidebar-nav .admin-nav-link[data-admin-tab]');
    sidebarLinks.forEach((link) => {
      if (link.getAttribute('data-admin-tab') === tabId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  // Click & keyboard handler
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = btn.getAttribute('data-admin-tab');
      activateTab(tabId);
      window.location.hash = tabId;

      // Close mobile sidebar if clicked from sidebar
      const sidebar = document.getElementById('adminSidebar');
      const backdrop = document.getElementById('sidebarBackdrop');
      if (sidebar && backdrop && sidebar.classList.contains('show')) {
        sidebar.classList.remove('show');
        backdrop.classList.remove('show');
      }
    });

    if (btn.getAttribute('role') === 'button') {
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          btn.click();
        }
      });
    }
  });

  // Check URL query param 'tab' first, then URL hash
  const urlParams = new URLSearchParams(window.location.search);
  const queryTab = urlParams.get('tab');
  const hashTab = window.location.hash.replace('#', '');

  const defaultTab = queryTab || hashTab || 'overview';
  activateTab(defaultTab);

  // Listen to hash changes (back/forward button)
  window.addEventListener('hashchange', () => {
    const currentHash = window.location.hash.replace('#', '');
    if (currentHash) {
      activateTab(currentHash);
    }
  });
}

/**
 * 3. Dynamic Universal Confirmation Modal
 * Replaces ugly window.confirm() with a sleek Bootstrap 5 modal
 */
function initConfirmModal() {
  const modalEl = document.getElementById('adminConfirmModal');
  if (!modalEl) return;

  const modal = new bootstrap.Modal(modalEl);
  const confirmForm = document.getElementById('adminConfirmForm');
  const confirmTitle = document.getElementById('adminConfirmTitle');
  const confirmMessage = document.getElementById('adminConfirmMessage');
  const confirmBtn = document.getElementById('adminConfirmSubmitBtn');

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.btn-delete-trigger');
    if (!trigger) return;

    e.preventDefault();
    const action = trigger.getAttribute('data-action');
    const title = trigger.getAttribute('data-title') || 'Confirm Deletion';
    const message = trigger.getAttribute('data-message') || 'Are you sure you want to delete this item? This action cannot be undone.';
    const buttonText = trigger.getAttribute('data-button-text') || 'Delete';

    if (confirmForm && action) {
      confirmForm.setAttribute('action', action);
    }
    if (confirmTitle) confirmTitle.textContent = title;
    if (confirmMessage) confirmMessage.innerHTML = message;
    if (confirmBtn) confirmBtn.textContent = buttonText;

    modal.show();
  });
}

/**
 * 4. Real-time Live Search for Users & Posts Tables
 */
function initTableLiveSearch() {
  // Posts live search
  const postSearch = document.getElementById('postSearchInput');
  const postRows = document.querySelectorAll('#postsTableBody tr[data-post-row]');

  if (postSearch && postRows.length > 0) {
    postSearch.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      let matchCount = 0;

      postRows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        if (text.includes(q)) {
          row.style.display = '';
          matchCount++;
        } else {
          row.style.display = 'none';
        }
      });

      const emptyRow = document.getElementById('postSearchNoResults');
      if (emptyRow) {
        emptyRow.style.display = matchCount === 0 ? '' : 'none';
      }
    });
  }

  // Users live search
  const userSearch = document.getElementById('userSearchInput');
  const userRows = document.querySelectorAll('#usersTableBody tr[data-user-row]');

  if (userSearch && userRows.length > 0) {
    userSearch.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      let matchCount = 0;

      userRows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        if (text.includes(q)) {
          row.style.display = '';
          matchCount++;
        } else {
          row.style.display = 'none';
        }
      });

      const emptyRow = document.getElementById('userSearchNoResults');
      if (emptyRow) {
        emptyRow.style.display = matchCount === 0 ? '' : 'none';
      }
    });
  }
}

/**
 * 5. Role and Category Filters
 */
function initTableFilters() {
  // Filter users by role
  const roleFilter = document.getElementById('userRoleFilter');
  const userRows = document.querySelectorAll('#usersTableBody tr[data-user-row]');

  if (roleFilter && userRows.length > 0) {
    roleFilter.addEventListener('change', (e) => {
      const selected = e.target.value.toLowerCase();
      userRows.forEach((row) => {
        const role = (row.getAttribute('data-user-role') || '').toLowerCase();
        if (!selected || selected === 'all' || role === selected) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }

  // Filter posts by category
  const catFilter = document.getElementById('postCategoryFilter');
  const postRows = document.querySelectorAll('#postsTableBody tr[data-post-row]');

  if (catFilter && postRows.length > 0) {
    catFilter.addEventListener('change', (e) => {
      const selected = e.target.value;
      postRows.forEach((row) => {
        const catId = row.getAttribute('data-category-id') || '';
        if (!selected || selected === 'all' || catId === selected) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  }
}

/**
 * 6. Global Topbar Command Search (Cmd/Ctrl + K)
 */
function initGlobalCommandSearch() {
  const globalInput = document.getElementById('adminGlobalSearch');
  if (!globalInput) return;

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      globalInput.focus();
      globalInput.select();
    }
  });

  globalInput.addEventListener('input', () => {
    const val = globalInput.value;
    const usersPane = document.getElementById('usersPane');
    const isUsersActive = usersPane && !usersPane.classList.contains('d-none');
    const targetTab = isUsersActive ? 'users' : 'posts';

    if (val.trim().length > 0 && !isUsersActive) {
      const postsTabBtn = document.querySelector('.admin-nav-tabs .admin-tab-btn[data-admin-tab="posts"]');
      if (postsTabBtn && !postsTabBtn.classList.contains('active')) {
        postsTabBtn.click();
      }
    }

    const targetInput = document.getElementById(targetTab === 'users' ? 'userSearchInput' : 'postSearchInput');
    if (targetInput) {
      targetInput.value = val;
      targetInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

/**
 * 7. Auto-dismissing Alerts
 */
function initAutoDismissAlerts() {
  const alerts = document.querySelectorAll('.admin-auto-dismiss');
  alerts.forEach((alert) => {
    setTimeout(() => {
      alert.classList.add('fade');
      setTimeout(() => alert.remove(), 400);
    }, 6000);
  });
}

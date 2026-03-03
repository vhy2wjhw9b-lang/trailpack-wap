/* ui.js — 通用交互组件（Toast、Modal、确认弹窗）*/
const UI = (() => {

  /* ===== Toast ===== */
  let toastContainer = null;

  function _ensureToastContainer() {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function toast(message, type = '', duration = 2200) {
    const container = _ensureToastContainer();
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ` ${type}` : '');
    el.textContent = message;
    container.appendChild(el);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => el.classList.add('show'));
    });
    setTimeout(() => {
      el.classList.remove('show');
      el.addEventListener('transitionend', () => el.remove(), { once: true });
    }, duration);
  }

  /* ===== Modal 开关 ===== */
  function openModal(overlayId) {
    const overlay = document.getElementById(overlayId);
    if (!overlay) return;
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    // 点击遮罩关闭
    overlay._closeOnBg = function(e) {
      if (e.target === overlay) closeModal(overlayId);
    };
    overlay.addEventListener('click', overlay._closeOnBg);
  }

  function closeModal(overlayId) {
    const overlay = document.getElementById(overlayId);
    if (!overlay) return;
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    if (overlay._closeOnBg) {
      overlay.removeEventListener('click', overlay._closeOnBg);
      overlay._closeOnBg = null;
    }
  }

  /* ===== 确认弹窗（Promise化）===== */
  let _resolveConfirm = null;

  function confirm(message, confirmText = '确认', dangerConfirm = true) {
    return new Promise(resolve => {
      _resolveConfirm = resolve;
      const textEl = document.getElementById('confirm-text');
      const okBtn  = document.getElementById('btn-confirm-ok');
      if (textEl) textEl.textContent = message;
      if (okBtn) {
        okBtn.textContent = confirmText;
        okBtn.className = 'btn ' + (dangerConfirm ? 'btn-danger' : 'btn-primary') + ' btn-sm';
      }
      openModal('modal-confirm');
    });
  }

  function initConfirmModal() {
    const okBtn     = document.getElementById('btn-confirm-ok');
    const cancelBtn = document.getElementById('btn-confirm-cancel');
    if (okBtn) okBtn.addEventListener('click', () => {
      closeModal('modal-confirm');
      if (_resolveConfirm) { _resolveConfirm(true); _resolveConfirm = null; }
    });
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
      closeModal('modal-confirm');
      if (_resolveConfirm) { _resolveConfirm(false); _resolveConfirm = null; }
    });
    // ESC 键关闭
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(o => {
          closeModal(o.id);
          if (_resolveConfirm && o.id === 'modal-confirm') {
            _resolveConfirm(false);
            _resolveConfirm = null;
          }
        });
      }
    });
  }

  /* ===== 表单验证辅助 ===== */
  function validateRequired(form) {
    let valid = true;
    form.querySelectorAll('[data-required]').forEach(input => {
      const val = input.value.trim();
      const errEl = form.querySelector(`[data-err-for="${input.name || input.id}"]`);
      if (!val) {
        input.style.borderColor = 'var(--color-danger)';
        if (errEl) errEl.textContent = '必填项';
        valid = false;
      } else {
        input.style.borderColor = '';
        if (errEl) errEl.textContent = '';
      }
    });
    return valid;
  }

  function clearFormErrors(form) {
    form.querySelectorAll('input, textarea, select').forEach(el => {
      el.style.borderColor = '';
    });
    form.querySelectorAll('[data-err-for]').forEach(el => {
      el.textContent = '';
    });
  }

  return { toast, openModal, closeModal, confirm, initConfirmModal, validateRequired, clearFormErrors };
})();

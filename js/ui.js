(function () {
  window.TripApp = window.TripApp || {};

  const backdrop = document.getElementById('modal-backdrop');
  const sheet = document.getElementById('modal-sheet');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  const footerEl = document.getElementById('modal-footer');
  const closeBtn = document.getElementById('modal-close');
  const toastContainer = document.getElementById('toast-container');

  let onCloseCallback = null;

  function openModal({ title, bodyHtml, footerHtml, onClose, maxWidth }) {
    titleEl.textContent = title || '';
    bodyEl.innerHTML = bodyHtml || '';
    if (footerHtml) {
      footerEl.innerHTML = footerHtml;
      footerEl.classList.remove('hidden');
    } else {
      footerEl.innerHTML = '';
      footerEl.classList.add('hidden');
    }
    sheet.style.maxWidth = maxWidth || '640px';
    onCloseCallback = typeof onClose === 'function' ? onClose : null;
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
    return { bodyEl, footerEl, close: closeModal };
  }

  function closeModal() {
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    bodyEl.innerHTML = '';
    footerEl.innerHTML = '';
    if (onCloseCallback) {
      const cb = onCloseCallback;
      onCloseCallback = null;
      cb();
    }
  }

  closeBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      closeModal();
    }
  });

  function toast(message, isError) {
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(function () { el.remove(); }, 260);
    }, 2600);
  }

  function confirmDialog({ title, message, confirmText, danger, onConfirm }) {
    const { footerEl, close } = openModal({
      title: title || 'Xác nhận',
      bodyHtml: '<p style="margin:0;color:var(--text-main);">' + window.TripApp.Utils.escapeHtml(message) + '</p>',
      footerHtml:
        '<button type="button" class="btn btn-outline" data-act="cancel">Hủy</button>' +
        '<button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-act="ok">' +
        window.TripApp.Utils.escapeHtml(confirmText || 'Đồng ý') + '</button>'
    });
    footerEl.querySelector('[data-act="cancel"]').addEventListener('click', close);
    footerEl.querySelector('[data-act="ok"]').addEventListener('click', function () {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  window.TripApp.UI = {
    openModal,
    closeModal,
    toast,
    confirmDialog
  };
})();

/**
 * WorkIN - CustomSelect (Dropdown moderno e acessivel para todos os <select>)
 * Substitui visualmente o popup nativo do sistema operacional mantendo o <select>
 * original sincronizado para compatibilidade total com os controllers.
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  let activeInstance = null;
  let portalMenu = null;

  function ensurePortal() {
    if (portalMenu) return portalMenu;
    portalMenu = document.createElement('div');
    portalMenu.className = 'wi-select-menu';
    portalMenu.setAttribute('role', 'listbox');
    portalMenu.hidden = true;
    document.body.appendChild(portalMenu);
    return portalMenu;
  }

  function closeActive({ restoreFocus = false } = {}) {
    if (!activeInstance) return;
    const prev = activeInstance;
    activeInstance = null;
    prev.trigger.setAttribute('aria-expanded', 'false');
    prev.host.classList.remove('wi-select-open');
    if (portalMenu) {
      portalMenu.hidden = true;
      portalMenu.classList.remove('open');
      portalMenu.innerHTML = '';
    }
    if (restoreFocus) prev.trigger.focus();
  }

  function positionMenu(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const maxH = 280;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;

    menu.style.minWidth = `${Math.max(rect.width, 180)}px`;
    menu.style.maxWidth = `${Math.min(window.innerWidth - 24, Math.max(rect.width + 40, 300))}px`;
    menu.style.maxHeight = `${Math.min(maxH, Math.max(140, openUp ? spaceAbove : spaceBelow))}px`;

    let left = rect.left;
    const menuWidth = Math.max(rect.width, 180);
    if (left + menuWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - menuWidth - 12);
    }
    menu.style.left = `${left}px`;

    if (openUp) {
      menu.style.top = 'auto';
      menu.style.bottom = `${window.innerHeight - rect.top + gap}px`;
      menu.classList.add('wi-select-menu--up');
    } else {
      menu.style.bottom = 'auto';
      menu.style.top = `${rect.bottom + gap}px`;
      menu.classList.remove('wi-select-menu--up');
    }
  }

  function enhanceSelect(select) {
    if (!select || select.dataset.wiEnhanced === '1') return;
    select.dataset.wiEnhanced = '1';

    const filterBox = select.closest('.filter-input-box');
    const host = filterBox || document.createElement('div');

    if (!filterBox) {
      host.className = 'wi-select-box';
      if (select.classList.contains('inline-select--sm')) host.classList.add('wi-select-box--sm');
      else if (select.classList.contains('inline-select')) host.classList.add('wi-select-box--inline');
      select.parentNode.insertBefore(host, select);
      host.appendChild(select);
    } else {
      host.classList.add('wi-select-filter-host');
    }

    select.classList.add('wi-native-select-hidden');
    select.tabIndex = -1;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'wi-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (select.getAttribute('aria-label')) {
      trigger.setAttribute('aria-label', select.getAttribute('aria-label'));
    }

    const labelSpan = document.createElement('span');
    labelSpan.className = 'wi-select-value';

    const chevron = document.createElement('i');
    chevron.className = 'fa-solid fa-chevron-down wi-select-chevron';
    chevron.setAttribute('aria-hidden', 'true');

    trigger.appendChild(labelSpan);
    trigger.appendChild(chevron);
    host.appendChild(trigger);

    const instance = { select, host, trigger, labelSpan };

    function syncLabel() {
      const selected = select.options[select.selectedIndex];
      labelSpan.textContent = selected ? selected.textContent.trim() : '';
      const isFiltered = select.selectedIndex > 0 && Boolean(filterBox);
      host.classList.toggle('wi-select-active', isFiltered);
    }

    function openMenu() {
      if (activeInstance === instance) {
        closeActive();
        return;
      }
      closeActive();
      const menu = ensurePortal();
      activeInstance = instance;

      const options = Array.from(select.options);
      menu.innerHTML = '';
      options.forEach((opt, idx) => {
        const isSelected = idx === select.selectedIndex;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = `wi-select-option${isSelected ? ' selected' : ''}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        item.dataset.index = String(idx);
        item.innerHTML = `<span class="wi-option-text"></span><i class="fa-solid fa-check wi-option-check" aria-hidden="true"></i>`;
        item.querySelector('.wi-option-text').textContent = opt.textContent.trim();

        item.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (select.selectedIndex !== idx) {
            select.selectedIndex = idx;
            syncLabel();
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }
          closeActive({ restoreFocus: true });
        });

        menu.appendChild(item);
      });

      menu.hidden = false;
      positionMenu(filterBox || trigger, menu);
      trigger.setAttribute('aria-expanded', 'true');
      host.classList.add('wi-select-open');

      const activeOpt = menu.querySelector('.wi-select-option.selected');
      if (activeOpt && activeOpt.offsetTop > menu.clientHeight - 40) {
        menu.scrollTop = Math.max(0, activeOpt.offsetTop - 40);
      }
    }

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu();
    });

    // Clique na caixa do filtro inteira (incluindo o icone) tambem abre o dropdown
    if (filterBox) {
      filterBox.addEventListener('click', (e) => {
        if (e.target === trigger || trigger.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        openMenu();
      });
    }

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (activeInstance !== instance) {
          openMenu();
        }
        const items = portalMenu ? Array.from(portalMenu.querySelectorAll('.wi-select-option')) : [];
        if (!items.length) return;
        const current = items.findIndex((el) => el === document.activeElement);
        const start = current >= 0 ? current : Math.max(0, select.selectedIndex);
        const next = e.key === 'ArrowDown' ? (start + 1) % items.length : (start - 1 + items.length) % items.length;
        items[next].focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
    });

    // Sincroniza quando JS altera select.value diretamente (ex.: reset de filtros ou query URL)
    const protoDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (protoDesc && protoDesc.set) {
      Object.defineProperty(select, 'value', {
        configurable: true,
        get() {
          return protoDesc.get.call(this);
        },
        set(val) {
          protoDesc.set.call(this, val);
          syncLabel();
        }
      });
    }

    select.addEventListener('change', syncLabel);
    syncLabel();
  }

  function enhanceAll(root = document) {
    root.querySelectorAll('select:not([data-wi-native])').forEach(enhanceSelect);
  }

  document.addEventListener('click', (e) => {
    if (!activeInstance) return;
    if (portalMenu && portalMenu.contains(e.target)) return;
    if (activeInstance.host.contains(e.target)) return;
    closeActive();
  });

  document.addEventListener('keydown', (e) => {
    if (!activeInstance) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeActive({ restoreFocus: true });
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && portalMenu && portalMenu.contains(document.activeElement)) {
      e.preventDefault();
      const items = Array.from(portalMenu.querySelectorAll('.wi-select-option'));
      const cur = items.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? (cur + 1) % items.length : (cur - 1 + items.length) % items.length;
      items[next]?.focus();
    }
  });

  let lastWinW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (!activeInstance || !portalMenu) return;
    if (window.innerWidth !== lastWinW) {
      lastWinW = window.innerWidth;
      const filterBox = activeInstance.select.closest('.filter-input-box');
      positionMenu(filterBox || activeInstance.trigger, portalMenu);
    }
  });
  window.addEventListener(
    'scroll',
    (e) => {
      if (!activeInstance) return;
      if (portalMenu && (e.target === portalMenu || portalMenu.contains(e.target))) return;
      if (e.target === document || e.target === document.documentElement || e.target === window || e.target.contains?.(activeInstance.host)) {
        closeActive();
      }
    },
    true
  );

  function initObserver() {
    enhanceAll(document);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.tagName === 'SELECT') enhanceSelect(node);
          else if (node.querySelectorAll) enhanceAll(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  global.WorkIN.enhanceSelects = enhanceAll;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initObserver);
  else initObserver();
})(window);

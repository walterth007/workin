/**
 * WorkIN - SobreController (Equipe de 4 integrantes, tema e menu mobile via AppChrome)
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  class SobreController {
    constructor(service = global.WorkIN.service, chrome = global.WorkIN.chrome) {
      this.service = service;
      this.chrome = chrome;
    }

    async init() {
      this.chrome.bindChrome();
      await this.renderEquipe();
    }

    async renderEquipe() {
      const grid = document.getElementById('equipeGrid');
      if (!grid) return;

      try {
        const equipe = await this.service.listarEquipe();
        grid.innerHTML = equipe
          .map(
            (m) => `
            <article class="membro-card">
              <div class="membro-head">
                <div class="membro-avatar">${this.chrome.esc(m.iniciais)}</div>
                <div>
                  <h3>${this.chrome.esc(m.nome)}</h3>
                  <span class="membro-role">${this.chrome.esc(m.cargo)}</span>
                </div>
              </div>
              <p>${this.chrome.esc(m.bio)}</p>
            </article>
          `
          )
          .join('');
      } catch (err) {
        grid.innerHTML = `<p style="color:var(--text-muted);">${this.chrome.esc(err.message)}</p>`;
      }
    }
  }

  const controller = new SobreController();
  global.WorkIN.sobreController = controller;
  document.addEventListener('DOMContentLoaded', () => controller.init());
})(window);

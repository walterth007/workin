/**
 * WorkIN - Configuracao Global do Front-end
 * Para conectar ao back-end real (Node.js/Express + Firebase/Firestore):
 *   1. Ajuste API_BASE_URL para a URL da sua API
 *   2. Altere USE_MOCK para false (ativa automaticamente HttpWorkInRepository)
 *   3. Altere DEMO_MODE para false (oculta botoes de contas demo e codigo de teste)
 */
(function (global) {
  'use strict';

  global.WorkIN = global.WorkIN || {};

  global.WorkIN.CONFIG = Object.freeze({
    API_BASE_URL: 'http://localhost:3000/api',
    USE_MOCK: false,
    DEMO_MODE: false
  });
})(window);

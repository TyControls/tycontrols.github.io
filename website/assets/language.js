/* Shared language negotiation. Add translations before extending this registry. */
(function (root) {
  'use strict';
  const supported = Object.freeze(['zh', 'en']);
  const fallback = 'en';
  function normalize(value) {
    if (typeof value !== 'string') return null;
    const code = value.trim().toLowerCase().replaceAll('_', '-').split('-')[0];
    return supported.includes(code) ? code : null;
  }
  function resolve({ requested, saved, languages = [], language } = {}) {
    const explicit = normalize(requested) || normalize(saved);
    if (explicit) return explicit;
    const preferences = Array.isArray(languages) ? languages : [];
    for (const preference of [...preferences, language]) {
      const match = normalize(preference);
      if (match) return match;
    }
    return fallback;
  }
  const api = Object.freeze({ supported, fallback, normalize, resolve });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TyLanguage = api;
})(globalThis);

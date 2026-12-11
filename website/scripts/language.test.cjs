const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('../assets/language.js');

test('Chinese browser locales select the available Chinese translation', () => {
  for (const locale of ['zh-CN','zh-TW','zh-HK','zh-Hant','zh-Hans-CN','ZH_cn']) {
    assert.equal(resolve({languages:[locale,'en-US']}),'zh',locale);
  }
});
test('English browser locales select English', () => {
  for (const locale of ['en','en-US','en-GB']) assert.equal(resolve({languages:[locale,'zh']}),'en');
});
test('Browser preferences are matched in order, skipping unsupported languages', () => {
  assert.equal(resolve({languages:['ja-JP','zh-CN','en-US']}),'zh');
  assert.equal(resolve({languages:['fr-FR','en-GB','zh-CN']}),'en');
});
test('Unsupported or absent browser languages fall back to English', () => {
  assert.equal(resolve({languages:['ja-JP','ko-KR']}),'en');
  assert.equal(resolve(),'en');
  assert.equal(resolve({languages:null}),'en');
});
test('navigator.language is a fallback when the language list is empty', () => {
  assert.equal(resolve({languages:[],language:'zh-CN'}),'zh');
});
test('Saved manual choices override the browser', () => {
  assert.equal(resolve({saved:'zh',languages:['en-US']}),'zh');
  assert.equal(resolve({saved:'en',languages:['zh-CN']}),'en');
});
test('A valid language link overrides the saved choice', () => {
  assert.equal(resolve({requested:'en',saved:'zh',languages:['zh-CN']}),'en');
});
test('Invalid explicit and stored values do not force a language', () => {
  assert.equal(resolve({requested:'javascript:alert(1)',saved:'fr',languages:['zh-CN']}),'zh');
  assert.equal(resolve({requested:'fr',saved:'en',languages:['zh-CN']}),'en');
});

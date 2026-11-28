'use strict';

const API_URL = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json';
const CURRENCIES = [
  { code: 'USD', name: 'Долар США', flag: '🇺🇸' },
  { code: 'EUR', name: 'Євро', flag: '🇪🇺' },
  { code: 'GBP', name: 'Фунт стерлінгів', flag: '🇬🇧' },
  { code: 'PLN', name: 'Польський злотий', flag: '🇵🇱' },
  { code: 'CZK', name: 'Чеська крона', flag: '🇨🇿' },
  { code: 'CHF', name: 'Швейцарський франк', flag: '🇨🇭' },
  { code: 'CAD', name: 'Канадський долар', flag: '🇨🇦' },
  { code: 'AUD', name: 'Австралійський долар', flag: '🇦🇺' },
  { code: 'JPY', name: 'Японська єна', flag: '🇯🇵' },
  { code: 'CNY', name: 'Китайський юань', flag: '🇨🇳' },
  { code: 'UAH', name: 'Українська гривня', flag: '🇺🇦', rate: 1, r030: 0 }
];
const DEFAULT_SELECTED = ['USD', 'EUR', 'GBP', 'PLN'];
const COOKIE_SELECTED = 'nbu_selected';
const COOKIE_FROM = 'nbu_from';
const COOKIE_TO = 'nbu_to';
let rates = new Map([['UAH', 1]]);
let rateDate = '';

const $ = id => document.getElementById(id);
const cookieGet = name => {
  const item = document.cookie.split('; ').find(row => row.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.split('=').slice(1).join('=')) : null;
};
const cookieSet = (name, value) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${60 * 60 * 24 * 365}; path=/; SameSite=Lax`;
};
const getSelected = () => {
  const saved = cookieGet(COOKIE_SELECTED);
  if (!saved) return [...DEFAULT_SELECTED];
  try { return JSON.parse(saved).filter(code => CURRENCIES.some(c => c.code === code && code !== 'UAH')); }
  catch { return [...DEFAULT_SELECTED]; }
};
let selectedCurrencies = getSelected();

function populateCurrencySelects() {
  const options = CURRENCIES.map(currency => `<option value="${currency.code}">${currency.code} — ${currency.name}</option>`).join('');
  $('currency-select').innerHTML = options;
  $('from-currency').innerHTML = options;
  $('to-currency').innerHTML = options;
  $('from-currency').value = cookieGet(COOKIE_FROM) || 'USD';
  $('to-currency').value = cookieGet(COOKIE_TO) || 'UAH';
  $('currency-select').value = 'USD';
}
function renderTags() {
  $('selected-tags').innerHTML = selectedCurrencies.map(code => `<span class="tag">${code}<button type="button" data-remove="${code}" aria-label="Прибрати ${code}">×</button></span>`).join('');
}
function renderRates() {
  const cards = selectedCurrencies.filter(code => rates.has(code)).map(code => {
    const currency = CURRENCIES.find(item => item.code === code);
    const rate = rates.get(code);
    return `<article class="rate-card"><div class="rate-top"><div><div class="currency-code">${currency.code}</div><div class="currency-name">${currency.name}</div></div><span class="flag">${currency.flag}</span></div><div class="rate-value">${rate.toLocaleString('uk-UA', {minimumFractionDigits: 2, maximumFractionDigits: 2})} ₴</div><div class="rate-unit">за 1 ${currency.code}</div></article>`;
  }).join('');
  $('rates-grid').innerHTML = cards || '<div class="state-message">Виберіть валюту, щоб побачити курс.</div>';
  $('rates-error').hidden = true;
}
function persistSelected() { cookieSet(COOKIE_SELECTED, JSON.stringify(selectedCurrencies)); }
function addCurrency() {
  const code = $('currency-select').value;
  if (!selectedCurrencies.includes(code)) selectedCurrencies.push(code);
  persistSelected();
  renderTags();
  renderRates();
}
function removeCurrency(code) {
  selectedCurrencies = selectedCurrencies.filter(item => item !== code);
  persistSelected();
  renderTags();
  renderRates();
}
function convert() {
  const amount = Number($('amount').value);
  const from = $('from-currency').value;
  const to = $('to-currency').value;
  $('input-error').textContent = '';
  if (!Number.isFinite(amount) || amount === 0) {
    $('input-error').textContent = 'Введіть суму більше нуля.';
    return;
  }
  if (!rates.has(from) || !rates.has(to)) {
    $('input-error').textContent = 'Курс однієї з валют ще не завантажено.';
    return;
  }
  const result = amount * rates.get(from) / rates.get(to);
  $('result-value').textContent = `${result.toLocaleString('uk-UA', {maximumFractionDigits: 4})} ${to}`;
  $('result-description').textContent = `${amount.toLocaleString('uk-UA')} ${from} дорівнює`;
  $('conversion-rate').textContent = `1 ${from} = ${(rates.get(from) / rates.get(to)).toLocaleString('uk-UA', {maximumFractionDigits: 6})} ${to}`;
}
async function loadRates() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    rates = new Map([['UAH', 1]]);
    data.forEach(item => rates.set(item.cc, Number(item.rate) / Number(item.rate) * Number(item.rate)));
    rateDate = data[0]?.exchangedate || '';
    $('rate-date').textContent = rateDate ? `· ${rateDate}` : '';
    renderRates();
    convert();
  } catch (error) {
    $('rates-error').hidden = false;
    $('rates-error').textContent = 'Не вдалося отримати дані НБУ. Перевірте підключення та спробуйте оновити сторінку.';
    $('rates-grid').innerHTML = '<div class="state-message">Курси тимчасово недоступні.</div>';
    console.error('NBU API error:', error);
  }
}

populateCurrencySelects();
renderTags();
$('year').textContent = new Date().getFullYear();
$('add-currency').addEventListener('click', addCurrency);
$('reset-currencies').addEventListener('click', () => {
  selectedCurrencies = [];
  renderTags();
  renderRates();
});
$('selected-tags').addEventListener('click', event => {
  const button = event.target.closest('[data-remove]');
  if (button) removeCurrency(button.dataset.remove);
});
$('convert-button').addEventListener('click', convert);
$('amount').addEventListener('input', convert);
['from-currency', 'to-currency'].forEach(id => $(id).addEventListener('change', () => {
  cookieSet(id === 'from-currency' ? COOKIE_FROM : COOKIE_TO, $(id).value);
  convert();
}));
$('swap-currencies').addEventListener('click', () => {
  const from = $('from-currency').value;
  $('from-currency').value = $('to-currency').value;
  $('to-currency').value = from;
  cookieSet(COOKIE_FROM, $('from-currency').value);
  cookieSet(COOKIE_TO, $('to-currency').value);
  convert();
});
loadRates();

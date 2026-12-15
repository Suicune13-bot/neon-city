// Number + time formatting helpers.

const CURRENCY = '₡'; // change this if you want a different credit symbol

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** 1234567 -> "1.23M" */
function formatNumber(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString();
  const tier = Math.min(Math.floor(Math.log10(n) / 3), SUFFIXES.length - 1);
  const scaled = n / Math.pow(1000, tier);
  return scaled.toFixed(scaled < 10 ? 2 : scaled < 100 ? 1 : 0) + SUFFIXES[tier];
}

function formatCredits(n) {
  return CURRENCY + formatNumber(n);
}

/** seconds -> "0.8s", "12s", "3m 20s", "2h 5m" */
function formatTime(sec) {
  if (sec < 10) return sec.toFixed(1) + 's';
  if (sec < 60) return Math.floor(sec) + 's';
  if (sec < 3600) return Math.floor(sec / 60) + 'm ' + Math.floor(sec % 60) + 's';
  return Math.floor(sec / 3600) + 'h ' + Math.floor((sec % 3600) / 60) + 'm';
}

/** plural(1, 'lot') -> "1 lot", plural(3, 'lot') -> "3 lots" */
function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

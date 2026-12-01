const manoloBarangays = [
  ["Agusan Canyon", 8.32277, 124.80991],
  ["Alae", 8.4183, 124.8125],
  ["Dahilayan", 8.2167, 124.85],
  ["Dalirig", 8.3742, 124.9014],
  ["Damilag", 8.3522, 124.8117],
  ["Dicklum", 8.37223, 124.84917],
  ["Guilang-guilang", 8.45626, 125.04132],
  ["Kalugmanan", 8.27657, 124.86074],
  ["Lindaban", 8.28642, 124.84975],
  ["Lingion", 8.39954, 124.88821],
  ["Lunocan", 8.432133, 124.8397476],
  ["Maluko", 8.37582, 124.95559],
  ["Mambatangan", 8.46707, 124.78955],
  ["Mampayag", 8.2621814, 124.8309946],
  ["Mantibugao", 8.45705, 124.82440],
  ["Minsuro", 8.50710, 124.83004],
  ["San Miguel", 8.3892787, 124.8354203],
  ["Sankanan", 8.31661, 124.85913],
  ["Santiago", 8.43494, 124.99695],
  ["Santo Niño", 8.42963, 124.86407],
  ["Tankulan", 8.3697, 124.8644],
  ["Ticala", 8.33644, 124.89289]
].map(([name, lat, lng, note]) => ({ name, lat, lng, note }));

const $ = (id) => document.getElementById(id);
const setText = (id, value) => ($(id).innerText = value);
const iconUrl = (icon, size = '') => `https://openweathermap.org/img/wn/${icon}${size}.png`;
const NO_KEY = 'Weather is hidden until an API key is added.';
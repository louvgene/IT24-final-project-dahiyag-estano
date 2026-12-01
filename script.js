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

const manoloBounds = L.latLngBounds([8.18, 124.76], [8.485, 125.06]);
const map = L.map('map', { center: [8.35, 124.92], zoom: 11, minZoom: 10, maxZoom: 17, zoomSnap: 0.25, maxBounds: manoloBounds, maxBoundsViscosity: 1.0 });
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors | Manolo Fortich Rider Guide'
}).addTo(map);
map.fitBounds(manoloBounds, { padding: [16, 16] });

fetch('https://nominatim.openstreetmap.org/search?q=Manolo+Fortich%2C+Bukidnon%2C+Philippines&format=geojson&polygon_geojson=1&limit=1')
  .then((response) => {
    if (!response.ok) throw new Error(`Boundary service returned status ${response.status}.`);
    return response.json();
  })
  .then((data) => {
    const geometry = data?.features?.[0]?.geometry;
    if (!geometry) throw new Error('No municipal boundary geometry was returned.');
    L.geoJSON(geometry, {
      interactive: false,
      style: { color: '#15803d', weight: 3, opacity: 1, fill: false }
    }).addTo(map);
  })
  .catch((error) => console.warn(`Municipal boundary unavailable: ${error.message}`));

let routeLayer = null;
let navHighlightTimeout = null;
const markersLayer = L.layerGroup().addTo(map);
const routeWaypointsLayer = L.layerGroup().addTo(map);
const originSelect = $('originSelect');
const destSelect = $('destSelect');

manoloBarangays.forEach((b, i) => {
  originSelect.add(new Option(b.name, i));
  destSelect.add(new Option(b.name, i));
  L.circleMarker([b.lat, b.lng], { radius: 6, fillColor: '#15803d', color: '#ffffff', weight: 2, opacity: 1, fillOpacity: 0.9 })
    .addTo(markersLayer)
    .bindPopup(`<strong>Brgy. ${b.name}</strong>`, { closeButton: false });
});
originSelect.value = 20;
destSelect.value = 2;

window.addEventListener('DOMContentLoaded', () => {
  applyTheme(localStorage.getItem('rider_guide_theme') === 'dark' ? 'dark' : 'light');
  const savedKey = localStorage.getItem('owm_api_key');
  if (savedKey) $('apiKey').value = savedKey;
  setText('apiStatus', savedKey ? 'Status: API Key Loaded ✅' : NO_KEY);
});

function applyTheme(theme) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  const button = $('themeToggle');
  document.body.classList.toggle('dark-theme', isDark);
  button.setAttribute('aria-pressed', String(isDark));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = `<span aria-hidden="true">${isDark ? '☀️' : '🌙'}</span>`;
}

function toggleTheme() {
  const theme = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
  applyTheme(theme);
  localStorage.setItem('rider_guide_theme', theme);
}

const getWeatherApiKey = () => $('apiKey').value.trim();

function hideWeatherPanels(message) {
  $('weatherInfo').style.display = 'none';
  $('routeBarangaysCard').style.display = 'none';
  $('routeBarangaysList').innerHTML = '';
  routeWaypointsLayer.clearLayers();
  if (message) setText('apiStatus', message);
}

function saveApiKey() {
  const key = getWeatherApiKey();
  if (key) {
    localStorage.setItem('owm_api_key', key);
    setText('apiStatus', 'Status: API Key Saved ✅');
    $('card-api').classList.remove('api-key-required');
  } else {
    localStorage.removeItem('owm_api_key');
    hideWeatherPanels(NO_KEY);
  }
}

function promptForWeatherApiKey() {
  const card = $('card-api');
  card.classList.remove('api-key-required');
  void card.offsetWidth; // restart the CSS animation
  card.classList.add('api-key-required');
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  setTimeout(() => card.classList.remove('api-key-required'), 2200);
}

const toRad = (deg) => (deg * Math.PI) / 180;

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getClosestRoutePoint(b, routeCoords) {
  let closestIndex = 0, minDistance = Infinity;
  routeCoords.forEach(([lat, lng], i) => {
    const d = getDistanceKm(b.lat, b.lng, lat, lng);
    if (d < minDistance) { minDistance = d; closestIndex = i; }
  });
  return { closestIndex, minDistance };
}

function findBarangaysAlongRoute(routeCoords, originBrgy, destBrgy) {
  return manoloBarangays
    .map((b) => {
      const { closestIndex, minDistance } = getClosestRoutePoint(b, routeCoords);
      const isOrigin = b.name === originBrgy.name;
      const isDest = b.name === destBrgy.name;
      const isRequiredBarangay = b.name === 'Tankulan';
      if (!isOrigin && !isDest && !isRequiredBarangay && minDistance > 1) return null;
      return {
        ...b,
        orderIndex: isOrigin ? -1 : isDest ? Infinity : closestIndex,
        role: isOrigin ? 'Origin' : isDest ? 'Destination' : 'Pass-through'
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}



































































































































































const getRouteSteps = (route) => (Array.isArray(route?.legs) ? route.legs.flatMap((leg) => (Array.isArray(leg.steps) ? leg.steps : [])) : []);
const getRouteRoadNames = (route) => [...new Set(getRouteSteps(route).map((s) => s.name).filter(Boolean))];
const routeUsesMainRoad = (route) => getRouteSteps(route).some((s) => /sayre|highway|\bhwy\b|national|\bah\s*26\b|\bn\s*\d+\b/i.test(`${s.name || ''} ${s.ref || ''}`));
const getEstimatedTravelSeconds = (route) => (Number.isFinite(route?.duration) && route.duration >= 0 ? route.duration : route.distance / (35 / 3.6));
const isValidLatLngPair = (pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]) && Math.abs(pt[0]) <= 180 && Math.abs(pt[1]) <= 90;

function renderRouteSummary(origin, dest, route) {
  $('routeInfo').style.display = 'block';
  if (origin.name === dest.name) {
    setText('routeDist', '0.0 km');
    setText('routeTime', '0 mins (Same barangay)');
    return setText('roadNote', `Pickup and drop-off are both in ${origin.name}.`);
  }
  const roadNames = getRouteRoadNames(route);
  setText('routeDist', `${(route.distance / 1000).toFixed(1)} km`);
  setText('routeTime', `~${Math.max(1, Math.round(getEstimatedTravelSeconds(route) / 60))} mins (road route)`);
  setText('roadNote', [
    routeUsesMainRoad(route) ? 'Route includes a named main road.' : 'This route uses local roads; allow for steep, winding terrain.',
    `Route: ${origin.name} → ${dest.name}. Dashed lines connect each barangay to the nearest drivable road.`,
    `Roads: ${roadNames.length ? roadNames.join(' → ') : 'Some road sections are unnamed.'}`
  ].join('\n'));
}
















function clearRouteLayers() {
  if (routeLayer) map.removeLayer(routeLayer);
  routeLayer = null;
  routeWaypointsLayer.clearLayers();
}





















































































































































































function setSheetState(expanded, hidden = false) {
  const sidebar = $('sidebarPanel');
  const open = !hidden && expanded;
  sidebar.classList.toggle('sheet-hidden', hidden);
  sidebar.classList.toggle('expanded', open);
  if (!open) sidebar.scrollTop = 0;
  document.querySelector('.mobile-sheet-handle').setAttribute('aria-expanded', String(open));
  setText('sheetHint', open ? 'Tap to collapse controls' : 'Tap to expand controls');
}

const toggleSheetExpand = () => setSheetState(!$('sidebarPanel').classList.contains('expanded'), false);

function mobileNav(tab) {
  document.querySelectorAll('.mobile-bottom-nav .nav-item').forEach((el) => el.classList.remove('active'));
  $(`nav-${tab}`)?.classList.add('active');
  if (!document.querySelector('.app-container').classList.contains('mobile-mode')) return;

  if (tab === 'map') {
    setSheetState(false, true);
    highlightMenuSection($('mapWrapper'));
    return setTimeout(() => map.invalidateSize(), 200);
  }

  setSheetState(true, false);
  const visible = (id) => $(id).style.display !== 'none';
  const target = tab === 'route' ? 'card-route'
    : tab === 'weather' ? (visible('routeBarangaysCard') ? 'routeBarangaysCard' : visible('weatherInfo') ? 'weatherInfo' : 'card-api')
    : 'card-api';
  $(target).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  highlightMenuSection($(target));
}

function highlightMenuSection(el) {
  document.querySelectorAll('.menu-highlight').forEach((s) => s.classList.remove('menu-highlight'));
  clearTimeout(navHighlightTimeout);
  el.classList.add('menu-highlight');
  navHighlightTimeout = setTimeout(() => el.classList.remove('menu-highlight'), 1600);
}















































window.addEventListener('resize', () => map.invalidateSize());
window.addEventListener('load', () => {
  map.invalidateSize();
  map.fitBounds(manoloBounds, { padding: [16, 16] });
});
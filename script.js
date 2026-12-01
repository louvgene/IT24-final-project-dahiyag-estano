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
const formatWeatherPstDateTime = (ts, includeDate = false) =>
  new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit', hour12: true, ...(includeDate ? { year: 'numeric', month: 'short', day: 'numeric' } : {}) }).format(new Date(ts * 1000));

async function fetchOwmJson(endpoint, b) {
  const apiKey = getWeatherApiKey();
  if (!apiKey) throw new Error('An OpenWeatherMap API key is required to load weather.');
  const response = await fetch(`https://api.openweathermap.org/data/2.5/${endpoint}?lat=${b.lat}&lon=${b.lng}&units=metric&appid=${apiKey}`);
  if (!response.ok) {
    throw new Error(response.status === 401 ? 'Invalid OpenWeatherMap API key.' : `Weather service returned status ${response.status}.`);
  }
  return response.json();
}

const parseWeather = (d) => ({
  temp: d.main.temp.toFixed(1),
  desc: d.weather[0].description,
  wind: d.wind.speed,
  icon: d.weather[0].icon,
  main: d.weather[0].main
});

async function getBarangayWeatherData(b) {
  const data = await fetchOwmJson('weather', b);
  return { ...parseWeather(data), observedAt: formatWeatherPstDateTime(data.dt) };
}

async function getArrivalWeatherForecast(b, arrivalAt) {
  const noForecast = 'Weather service returned no usable arrival forecast.';
  const data = await fetchOwmJson('forecast', b);
  if (!data?.city || !Number.isFinite(data.city.timezone) || !Array.isArray(data.list)) throw new Error(noForecast);

  const forecasts = data.list.filter((item) => {
    const w = item.weather?.[0];
    return Number.isFinite(item.dt) && Number.isFinite(item.main?.temp) && Number.isFinite(item.wind?.speed) &&
      ['main', 'description', 'icon'].every((k) => typeof w?.[k] === 'string');
  });
  if (!forecasts.length) throw new Error(noForecast);

  const arrivalTs = Math.floor(arrivalAt.getTime() / 1000);
  if (arrivalTs > Math.max(...forecasts.map((f) => f.dt)) + 90 * 60) {
    throw new Error('Estimated arrival is outside the available 5-day weather forecast.');
  }

  const forecast = forecasts.reduce((best, f) => (Math.abs(f.dt - arrivalTs) < Math.abs(best.dt - arrivalTs) ? f : best));
  const tz = data.city.timezone;
  return {
    ...parseWeather(forecast),
    observedAt: formatWeatherPstDateTime(forecast.dt, true),
    arrivalAt: formatWeatherPstDateTime(arrivalTs, true)
  };
}

function getWeatherSeverity(w) {
  if (['Thunderstorm', 'Rain'].includes(w.main) || w.wind > 10) {
    return { level: 'danger', badgeClass: 'wp-danger', label: '🚨 Wet / Slippery Road', advisory: '🚨 Rider Advisory: Wet/Slippery roads! Wear rain gear and reduce speed on curves.' };
  }
  if (['Drizzle', 'Mist', 'Fog'].includes(w.main)) {
    return { level: 'caution', badgeClass: 'wp-caution', label: '⚠️ Low Visibility / Mist', advisory: '⚠️ Rider Advisory: Low visibility/mist. Turn on headlights and keep safe braking distance.' };
  }
  return { level: 'safe', badgeClass: '', label: '✅ Clear Road Conditions', advisory: '✅ Rider Advisory: Good road visibility and safe riding conditions.' };
}

function displayWeatherUI(w, name) {
  const isArrival = Boolean(w.arrivalAt);
  const sev = getWeatherSeverity(w);
  $('weatherInfo').style.display = 'block';
  $('weatherComparison').style.display = 'none';
  setText('weatherTitle', isArrival ? '🌦️ Weather at Estimated Arrival' : '🌦️ Current Destination Weather');
  setText('weatherTemp', `${w.temp}°C`);
  setText('weatherDesc', `${name}: ${w.desc}`);
  setText('weatherTimeLabel', isArrival ? 'Forecast (Philippine Standard Time):' : 'Observed (Philippine Standard Time):');
  setText('weatherObservedAt', w.observedAt);
  $('weatherArrivalRow').style.display = isArrival ? 'flex' : 'none';
  if (isArrival) setText('weatherArrivalAt', w.arrivalAt);
  setText('weatherWind', `${w.wind} m/s`);
  $('weatherIcon').src = iconUrl(w.icon, '@2x');
  $('riderAdvisory').className = `advisory ${sev.level}`;
  setText('riderAdvisory', sev.advisory);
}

async function fetchWeather(b) {
  if (!getWeatherApiKey()) return hideWeatherPanels(NO_KEY);
  $('weatherInfo').style.display = 'block';
  setText('weatherDesc', 'Loading current weather...');
  try {
    displayWeatherUI(await getBarangayWeatherData(b), b.name);
  } catch (error) {
    $('weatherInfo').style.display = 'none';
    setText('apiStatus', `Weather unavailable: ${error.message}`);
  }
}

async function fetchArrivalWeather(b, arrivalAt) {
  $('weatherInfo').style.display = 'block';
  setText('weatherTitle', '🌦️ Weather at Estimated Arrival');
  setText('weatherDesc', 'Loading current weather and arrival forecast...');
  try {
    const [current, forecast] = await Promise.all([getBarangayWeatherData(b), getArrivalWeatherForecast(b, arrivalAt)]);
    displayWeatherUI(forecast, b.name);
    $('weatherComparison').style.display = 'grid';
    $('weatherCurrentSummary').innerHTML = `${current.temp}°C — ${current.desc}<br>Wind ${current.wind} m/s`;
    $('weatherArrivalSummary').innerHTML = `${forecast.temp}°C — ${forecast.desc}<br>Arrival ${forecast.arrivalAt}`;
  } catch (error) {
    $('weatherInfo').style.display = 'none';
    setText('apiStatus', `Arrival forecast unavailable: ${error?.message || 'Unexpected weather service error.'}`);
  }
}

function quickWeather(index) {
  destSelect.value = index;
  fetchWeather(manoloBarangays[index]);
}

async function renderPassedBarangaysWeather(barangays, route = null, routeCoords = null) {
  const listEl = $('routeBarangaysList');
  if (!getWeatherApiKey()) return hideWeatherPanels(NO_KEY);

  $('routeBarangaysCard').style.display = 'block';
  setText('passedCount', barangays.length);
  listEl.innerHTML = '<small>Loading weather along route...</small>';

  try {
    const routeSeconds = route ? getEstimatedTravelSeconds(route) : 0;
    const hasCoords = route && Array.isArray(routeCoords) && routeCoords.length > 1;
    const results = await Promise.all(barangays.map(async (b) => {
      if (!hasCoords) return { b, weather: await getBarangayWeatherData(b), arrivalAt: null };
      const { closestIndex } = getClosestRoutePoint(b, routeCoords);
      const arrivalAt = new Date(Date.now() + routeSeconds * (closestIndex / (routeCoords.length - 1)) * 1000);
      return { b, weather: await getArrivalWeatherForecast(b, arrivalAt), arrivalAt };
    }));

    listEl.innerHTML = '';
    routeWaypointsLayer.clearLayers();

    results.forEach(({ b, weather, arrivalAt }, idx) => {
      const step = idx + 1;
      const sev = getWeatherSeverity(weather);
      const timeText = arrivalAt ? `Estimated at ${weather.arrivalAt} Philippine Standard Time` : `Observed at ${weather.observedAt} Philippine Standard Time`;

      const item = document.createElement('div');
      item.className = `brgy-weather-item status-${sev.level}`;
      item.innerHTML = `
        <div class="brgy-item-header"><span class="brgy-step-title">${step}. Brgy. ${b.name}</span><span class="brgy-role-tag">${b.role}</span></div>
        <div class="brgy-item-weather">
          <div class="brgy-weather-left"><img src="${iconUrl(weather.icon)}" alt="${weather.desc}"><span>${weather.desc} • Wind ${weather.wind} m/s</span></div>
          <span class="brgy-temp-pill">${weather.temp}°C</span>
        </div>
        <small>${timeText}</small>
        <div class="brgy-item-note">${sev.label}</div>`;
      listEl.appendChild(item);

      L.marker([b.lat, b.lng], {
        icon: L.divIcon({ className: '', html: `<div class="route-wp-badge ${sev.badgeClass}">${step}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] })
      })
        .bindPopup(`<strong>Stop #${step}: Brgy. ${b.name} (${b.role})</strong><br>🌡️ <b>${weather.temp}°C</b> — ${weather.desc}<br>🕒 ${timeText}<br>💨 Wind: ${weather.wind} m/s<br><small>${sev.label}</small>`)
        .addTo(routeWaypointsLayer);
    });
  } catch {
    listEl.innerHTML = '<small style="color:#dc2626;">Could not load route weather. Check your API key.</small>';
  }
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

async function calculateRoute() {
  const origin = manoloBarangays[originSelect.value];
  const dest = manoloBarangays[destSelect.value];
  const hasKey = Boolean(getWeatherApiKey());

  hideWeatherPanels(hasKey ? undefined : NO_KEY);
  if (!hasKey) promptForWeatherApiKey();
  clearRouteLayers();

  if (origin.name === dest.name) {
    routeLayer = L.circleMarker([origin.lat, origin.lng], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#166534', fillOpacity: 1 }).addTo(map);
    map.setView([origin.lat, origin.lng], Math.max(map.getZoom(), 14));
    renderRouteSummary(origin, dest, null);
    if (hasKey) {
      await renderPassedBarangaysWeather([{ ...dest, role: 'Origin & Destination' }]);
      await fetchWeather(dest);
    }
    return;
  }

  $('routeInfo').style.display = 'block';
  setText('routeDist', '-- km');
  setText('routeTime', '-- mins');
  setText('roadNote', 'Finding a road route...');

  let route, coords, snappedOrigin, snappedDestination;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?radiuses=1000;1000&overview=full&geometries=geojson&steps=true&alternatives=3`;
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timeout));
    if (!res.ok) throw new Error(`Routing service returned status ${res.status}.`);

    const data = await res.json();
    if (data?.code !== 'Ok' || !Array.isArray(data.routes) || !data.routes.length) {
      throw new Error(data?.message || 'No drivable road route was found between these barangays.');
    }
    if (!Array.isArray(data.waypoints) || data.waypoints.length !== 2) {
      throw new Error('The routing service did not return snapped locations for the selected barangays.');
    }

    const [oLoc, dLoc] = data.waypoints.map((w) => w.location);
    if (!isValidLatLngPair(oLoc) || !isValidLatLngPair(dLoc)) throw new Error('The routing service returned invalid snapped locations.');
    snappedOrigin = [oLoc[1], oLoc[0]];
    snappedDestination = [dLoc[1], dLoc[0]];

    const validRoutes = data.routes.filter((c) =>
      c && Number.isFinite(c.distance) && c.distance > 0 &&
      Array.isArray(c.geometry?.coordinates) && c.geometry.coordinates.length >= 2 &&
      c.geometry.coordinates.every(isValidLatLngPair)
    );
    if (!validRoutes.length) throw new Error('The routing service returned no valid road geometry.');

    const preferred = origin.name === 'Kalugmanan' && dest.name === 'Dahilayan'
      ? validRoutes.find((c) => getRouteRoadNames(c).some((n) => /sankanan.*kalugmanan|kalugmanan.*sankanan/i.test(n)))
      : undefined;
    route = preferred || validRoutes.reduce((fast, c) => (getEstimatedTravelSeconds(c) < getEstimatedTravelSeconds(fast) ? c : fast));
    coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'Routing request timed out. Please try again.' : (error?.message || 'An unexpected routing error occurred.');
    return setText('roadNote', `Road route unavailable: ${message}`);
  }

  const originPoint = [origin.lat, origin.lng];
  const destPoint = [dest.lat, dest.lng];
  const dot = (pt, fillColor, weight, popup) => L.circleMarker(pt, { radius: 8, color: '#ffffff', weight, fillColor, fillOpacity: 1 }).bindPopup(popup);
  const routeGroup = L.featureGroup([
    L.polyline(coords, { color: '#2563eb', weight: 5 }),
    dot(originPoint, '#16a34a', 2, `Pickup: ${origin.name}`),
    dot(destPoint, '#14532d', 2, `Drop-off: ${dest.name}`)
  ]);
  const accessLine = (pts, tip) => routeGroup.addLayer(L.polyline(pts, { color: '#a3e635', weight: 4, dashArray: '6 6' }).bindTooltip(tip));
  if (getDistanceKm(...originPoint, ...snappedOrigin) > 0.01) accessLine([originPoint, snappedOrigin], 'Pickup access to nearest drivable road');
  if (getDistanceKm(...destPoint, ...snappedDestination) > 0.01) accessLine([snappedDestination, destPoint], 'Nearest drivable road to drop-off');

  routeLayer = routeGroup.addTo(map);
  map.fitBounds(routeLayer.getBounds(), { padding: [45, 45] });
  renderRouteSummary(origin, dest, route);

  if (hasKey) {
    const arrivalAt = new Date(Date.now() + getEstimatedTravelSeconds(route) * 1000);
    await Promise.all([
      renderPassedBarangaysWeather(findBarangaysAlongRoute(coords, origin, dest), route, coords),
      fetchArrivalWeather(dest, arrivalAt)
    ]);
  }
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

const mobileLayout = matchMedia('(max-width: 767px)');
function applyLayout() {
  const mobile = mobileLayout.matches;
  document.querySelector('.app-container').classList.toggle('mobile-mode', mobile);
  $('sidebarPanel').classList.toggle('sheet-hidden', mobile);
  $('sidebarPanel').classList.remove('expanded');
  map.invalidateSize();
}

mobileLayout.addEventListener('change', applyLayout);
window.addEventListener('resize', () => map.invalidateSize());
window.addEventListener('load', () => {
   applyLayout();
  map.invalidateSize();
  map.fitBounds(manoloBounds, { padding: [16, 16] });
});
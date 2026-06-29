/* ── Airline Lookup ───────────────────────────────────────── */
const AIRLINES = {
  'AAL':'American Airlines','DAL':'Delta Air Lines','UAL':'United Airlines',
  'SWA':'Southwest Airlines','SKW':'SkyWest Airlines','JBU':'JetBlue Airways',
  'ASA':'Alaska Airlines','FFT':'Frontier Airlines','NKS':'Spirit Airlines',
  'BAW':'British Airways','DLH':'Lufthansa','AFR':'Air France',
  'KLM':'KLM Royal Dutch Airlines','UAE':'Emirates','QFA':'Qantas',
  'SIA':'Singapore Airlines','ANA':'All Nippon Airways','JAL':'Japan Airlines',
  'RYR':'Ryanair','EZY':'easyJet','VIR':'Virgin Atlantic',
  'FDX':'FedEx Express','UPS':'UPS Airlines','GTI':'Atlas Air',
  'ACA':'Air Canada','VOZ':'Virgin Australia','THA':'Thai Airways',
  'CES':'China Eastern','CSN':'China Southern','CCA':'Air China',
  'MAS':'Malaysia Airlines','KAL':'Korean Air','AAR':'Asiana Airlines',
  'SVA':'Saudi Arabian Airlines','ETH':'Ethiopian Airlines','MSR':'EgyptAir',
  'TAM':'LATAM Airlines','GLO':'Gol Transportes','AZU':'Azul Airlines',
  'IBE':'Iberia','VLG':'Vueling Airlines','TCX':'Thomas Cook Airlines',
  'CLX':'Cargolux','ABX':'ABX Air'
};

/* ── Haversine distance (km) ──────────────────────────────── */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2
    + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function getAirline(callsign) {
  if (!callsign) return null;
  return AIRLINES[callsign.trim().substring(0,3).toUpperCase()] || null;
}

/* ── Phase classification ─────────────────────────────────── */
function classifyPhase(altM, vertRate) {
  if (altM === null || altM === undefined) return { label:'Cruising', cls:'phase-cruise' };
  if (altM < 600  && vertRate >  1) return { label:'Taking off',  cls:'phase-takeoff'  };
  if (altM < 600  && vertRate < -1) return { label:'Landing',     cls:'phase-landing'  };
  if (altM < 3000 && vertRate >  1) return { label:'Climbing',    cls:'phase-takeoff'  };
  if (altM < 3000 && vertRate < -1) return { label:'On approach', cls:'phase-approach' };
  return { label:'Cruising', cls:'phase-cruise' };
}

const PHASE_DESCRIPTIONS = {
  'Taking off':  'Below 600 m and climbing — just departed the runway.',
  'Climbing':    'Below 3,000 m and climbing — shortly after takeoff.',
  'Cruising':    'Above 3,000 m — cruising at altitude en route.',
  'On approach': 'Below 3,000 m and descending — approaching destination airport.',
  'Landing':     'Below 600 m and descending — on final approach to landing.',
};

/* ── Status Banner ────────────────────────────────────────── */
function showStatus(msg, type) {
  const el = document.getElementById('status-banner');
  el.textContent = msg;
  el.className = 'status-banner ' + type;
}

function hideStatus() {
  const el = document.getElementById('status-banner');
  el.style.display = 'none';
}

/* ── Radius Slider ────────────────────────────────────────── */
document.getElementById('radius-range').addEventListener('input', function () {
  document.getElementById('radius-val').textContent = this.value + ' km';
});

/* ── Geolocation Scan ─────────────────────────────────────── */
function startScan() {
  if (!navigator.geolocation) {
    showStatus('Geolocation is not supported by your browser. Please enter coordinates manually.', 'error');
    return;
  }
  showStatus('Getting your location…', 'info');
  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      document.getElementById('lat-input').value = lat.toFixed(4);
      document.getElementById('lon-input').value = lon.toFixed(4);
      fetchFlights(lat, lon);
    },
    () => showStatus('Location access denied. Enter coordinates manually and click "Scan with entered coordinates".', 'error')
  );
}

/* ── Manual Scan ──────────────────────────────────────────── */
function manualScan() {
  const lat = parseFloat(document.getElementById('lat-input').value);
  const lon = parseFloat(document.getElementById('lon-input').value);
  if (isNaN(lat) || isNaN(lon)) {
    showStatus('Please enter valid latitude and longitude values.', 'error');
    return;
  }
  fetchFlights(lat, lon);
}

/* ── OpenSky Fetch ────────────────────────────────────────── */
async function fetchFlights(lat, lon) {
  const radiusKm = parseInt(document.getElementById('radius-range').value);
  const deg = radiusKm / 111.0;
  const laMin = lat - deg, laMax = lat + deg;
  const loMin = lon - deg, loMax = lon + deg;

  showStatus('Scanning airspace above you…', 'info');
  document.getElementById('scan-btn').classList.add('loading');
  document.getElementById('results-area').classList.add('hidden');
  document.getElementById('detail-panel').classList.add('hidden');

  try {
    const url = `https://opensky-network.org/api/states/all?lamin=${laMin}&lamax=${laMax}&lomin=${loMin}&lomax=${loMax}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    hideStatus();
    renderFlights(data.states || [], lat, lon, radiusKm);
  } catch (err) {
    showStatus(
      'Could not reach OpenSky Network API. It may be rate-limited (free tier: 1 request / 10 s). Please wait and try again.',
      'error'
    );
    console.error(err);
  } finally {
    document.getElementById('scan-btn').classList.remove('loading');
  }
}

/* ── Render Flight List ───────────────────────────────────── */
function renderFlights(states, userLat, userLon, radiusKm) {
  const list = document.getElementById('flights-list');
  list.innerHTML = '';

  const flights = (states || [])
    .filter(s => s && s[5] !== null && s[6] !== null && s[8] === false)
    .map(s => ({
      callsign:      (s[1] || '').trim(),
      icao24:        s[0],
      lon:           s[5],
      lat:           s[6],
      altM:          s[7] !== null ? Math.round(s[7]) : null,
      altFt:         s[7] !== null ? Math.round(s[7] * 3.28084) : null,
      vel:           s[9] !== null ? Math.round(s[9] * 1.94384) : null,
      vertRate:      s[11] || 0,
      heading:       s[10] !== null ? Math.round(s[10]) : null,
      originCountry: s[2],
      dist:          Math.round(haversine(userLat, userLon, s[6], s[5])),
    }))
    .filter(f => f.dist <= radiusKm)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 25);

  document.getElementById('results-area').classList.remove('hidden');
  document.getElementById('count-badge').textContent = flights.length;
  document.getElementById('results-count').textContent =
    `${flights.length} flight${flights.length !== 1 ? 's' : ''} overhead`;

  if (flights.length === 0) {
    list.innerHTML = `
      <div class="no-flights">
        <i class="ti ti-cloud" aria-hidden="true"></i>
        No flights detected in this area right now.<br>
        Try increasing the search radius or check back in a few minutes.
      </div>`;
    return;
  }

  flights.forEach(f => {
    const phase   = classifyPhase(f.altM, f.vertRate);
    const airline = getAirline(f.callsign);

    const card = document.createElement('div');
    card.className = 'flight-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Flight ${f.callsign || f.icao24}, ${phase.label}`);

    card.innerHTML = `
      <div class="fc-top">
        <div>
          <div class="fc-callsign">
            <i class="ti ti-plane" aria-hidden="true"></i>
            ${f.callsign || f.icao24}
          </div>
          <div class="fc-airline">${airline || f.originCountry || 'Unknown operator'}</div>
        </div>
        <span class="phase-pill ${phase.cls}">${phase.label}</span>
      </div>
      <div class="fc-stats">
        <div class="fc-stat">
          <div class="fc-stat-label">Altitude</div>
          <div class="fc-stat-val">${f.altFt !== null ? f.altFt.toLocaleString() + ' ft' : '—'}</div>
        </div>
        <div class="fc-stat">
          <div class="fc-stat-label">Speed</div>
          <div class="fc-stat-val">${f.vel !== null ? f.vel + ' kts' : '—'}</div>
        </div>
        <div class="fc-stat">
          <div class="fc-stat-label">Distance</div>
          <div class="fc-stat-val">${f.dist} km</div>
        </div>
      </div>`;

    card.addEventListener('click', () => showDetail(f, card, airline, phase));
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') showDetail(f, card, airline, phase); });
    list.appendChild(card);
  });
}

/* ── Show Detail Panel ────────────────────────────────────── */
function showDetail(f, card, airline, phase) {
  document.querySelectorAll('.flight-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');

  const panel = document.getElementById('detail-panel');
  panel.classList.remove('hidden');

  document.getElementById('detail-title').textContent =
    `${f.callsign || f.icao24} — ${airline || f.originCountry || 'General aviation'}`;

  const fpm = f.vertRate ? Math.round(f.vertRate * 196.85) : null;
  const vrStr = fpm ? (f.vertRate > 0 ? '↑ ' : '↓ ') + Math.abs(fpm).toLocaleString() + ' fpm' : '—';

  document.getElementById('detail-grid').innerHTML = `
    <div class="detail-item"><label>ICAO24 hex</label><span>${f.icao24.toUpperCase()}</span></div>
    <div class="detail-item"><label>Heading</label><span>${f.heading !== null ? f.heading + '°' : '—'}</span></div>
    <div class="detail-item"><label>Altitude</label><span>${f.altFt !== null ? f.altFt.toLocaleString() + ' ft' : '—'}</span></div>
    <div class="detail-item"><label>Vertical rate</label><span>${vrStr}</span></div>
    <div class="detail-item"><label>Ground speed</label><span>${f.vel !== null ? f.vel + ' kts' : '—'}</span></div>
    <div class="detail-item"><label>Coordinates</label><span>${f.lat.toFixed(3)}, ${f.lon.toFixed(3)}</span></div>
    <div class="detail-item"><label>Flight phase</label><span class="phase-pill ${phase.cls}">${phase.label}</span></div>
    <div class="detail-item"><label>Distance from you</label><span>${f.dist} km</span></div>
  `;

  let progress = 50;
  if (f.altM !== null) {
    if (f.altM < 300)  progress = f.vertRate > 0 ? 5  : 95;
    else if (f.altM < 1500) progress = f.vertRate > 0 ? 20 : 80;
    else if (f.altM < 4000) progress = f.vertRate > 0 ? 35 : 70;
    else progress = 50;
  }

  document.getElementById('pb-origin').textContent =
    (phase.label === 'Taking off' || phase.label === 'Climbing') ? 'Departed' : 'Origin';
  document.getElementById('pb-dest').textContent =
    (phase.label === 'Landing' || phase.label === 'On approach') ? 'Landing soon' : 'Destination';
  document.getElementById('pb-fill').style.width = progress + '%';
  document.getElementById('pb-pct').textContent = PHASE_DESCRIPTIONS[phase.label] || '';
}

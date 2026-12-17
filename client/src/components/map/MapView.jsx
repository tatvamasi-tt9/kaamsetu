import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { DEFAULT_CENTER, TILE_ATTRIBUTION, TILE_URL } from '../../lib/constants';

const PIN_SVG = (color) => `<svg viewBox="0 0 36 44" xmlns="http://www.w3.org/2000/svg"><path d="M18 43C18 43 33 28.5 33 17.5 33 8.9 26.3 2 18 2S3 8.9 3 17.5C3 28.5 18 43 18 43z" fill="${color}" stroke="#fff" stroke-width="2.5"/><circle cx="18" cy="17.5" r="6" fill="#fff"/></svg>`;
const WRENCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>';

function buildIcon({ type, label }) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tag = label ? `<span class="ks-label">${esc(label)}</span>` : '';
  const html = {
    me: '<div class="ks-me"></div>',
    pickup: `<div class="ks-pin">${PIN_SVG('#0f6b60')}${tag}</div>`,
    destination: `<div class="ks-pin">${PIN_SVG('#d98a0b')}${tag}</div>`,
    worker: `<div class="ks-worker">${WRENCH_SVG}${tag}</div>`,
    near: '<div class="ks-near"></div>',
  }[type] || '';
  return L.divIcon({ className: 'ks-marker', html, iconSize: [0, 0], iconAnchor: [0, 0] });
}

function tween(marker, to, ms = 1100) {
  if (marker._anim) cancelAnimationFrame(marker._anim);
  const from = marker.getLatLng();
  if (from.lat === to.lat && from.lng === to.lng) return;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    marker.setLatLng([from.lat + (to.lat - from.lat) * p, from.lng + (to.lng - from.lng) * p]);
    if (p < 1) marker._anim = requestAnimationFrame(step);
  };
  marker._anim = requestAnimationFrame(step);
}

/**
 * Props
 *  markers  [{id,type:'me'|'pickup'|'destination'|'worker'|'near', lat, lng, label?}]
 *  route    [[lat,lng],…] dashed line (e.g. worker → customer)
 *  fit      [[lat,lng],…] frames these points whenever the set changes
 *  focus    {lat,lng,zoom?,key} re-centres when `key` changes
 *  bottomPadding  px covered by a bottom sheet — the visible centre is shifted up by half
 *  onMoveEnd({lat,lng}) / onMoveStart()  — used by the "drag the pin" location picker
 */
export default function MapView({ markers = [], route, fit, focus, center, zoom = 15, bottomPadding = 0, onMoveEnd, onMoveStart, centerPin, pinLifted, className = '' }) {
  const el = useRef(null);
  const map = useRef(null);
  const markerMap = useRef(new Map());
  const routeLine = useRef(null);
  const latest = useRef({});
  latest.current = { onMoveEnd, onMoveStart, bottomPadding };
  const programmatic = useRef(false);

  const visibleCenterOffset = () => latest.current.bottomPadding / 2;

  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, center: center || DEFAULT_CENTER, zoom, zoomSnap: 0.5, worldCopyJump: true });
    const tileOptions = { attribution: TILE_ATTRIBUTION, maxZoom: 19 };
    if (TILE_URL.includes('{s}')) tileOptions.subdomains = TILE_URL.includes('cartocdn') ? 'abcd' : 'abc';
    L.tileLayer(TILE_URL, tileOptions).addTo(m);
    map.current = m;

    m.on('movestart', () => { if (!programmatic.current) latest.current.onMoveStart?.(); });
    m.on('moveend', () => {
      const fromUser = !programmatic.current;
      programmatic.current = false;
      const size = m.getSize();
      const c = m.containerPointToLatLng([size.x / 2, size.y / 2 - visibleCenterOffset()]);
      latest.current.onMoveEnd?.({ lat: c.lat, lng: c.lng, fromUser });
    });
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    const markersRef = markerMap.current;
    return () => { ro.disconnect(); markersRef.forEach((mk) => cancelAnimationFrame(mk._anim)); markersRef.clear(); m.stop(); m.off(); m.remove(); map.current = null; };
    // The map is created once; everything else is driven by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !focus) return;
    programmatic.current = true;
    const z = focus.zoom ?? m.getZoom();
    const target = m.project([focus.lat, focus.lng], z).add([0, visibleCenterOffset()]);
    m.setView(m.unproject(target, z), z, { animate: focus.animate !== false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set();
    markers.forEach((mk) => {
      seen.add(mk.id);
      const existing = markerMap.current.get(mk.id);
      const sig = `${mk.type}|${mk.label || ''}`;
      if (!existing) {
        const marker = L.marker([mk.lat, mk.lng], { icon: buildIcon(mk), interactive: false, keyboard: false, zIndexOffset: mk.type === 'worker' ? 800 : mk.type === 'near' ? 0 : 500 }).addTo(m);
        marker._sig = sig;
        markerMap.current.set(mk.id, marker);
      } else {
        if (existing._sig !== sig) { existing.setIcon(buildIcon(mk)); existing._sig = sig; }
        tween(existing, { lat: mk.lat, lng: mk.lng }, mk.type === 'worker' ? 1400 : 300);
      }
    });
    markerMap.current.forEach((marker, id) => {
      if (!seen.has(id)) { cancelAnimationFrame(marker._anim); marker.remove(); markerMap.current.delete(id); }
    });
  }, [markers]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (routeLine.current) { routeLine.current.remove(); routeLine.current = null; }
    if (route?.length > 1) routeLine.current = L.polyline(route, { color: '#0f6b60', weight: 4, opacity: 0.85, dashArray: '2 9', lineCap: 'round' }).addTo(m);
  }, [route]);

  const fitKey = fit ? JSON.stringify(fit.map((p) => [Math.round(p[0] * 1e3) / 1e3, Math.round(p[1] * 1e3) / 1e3])) : '';
  useEffect(() => {
    const m = map.current;
    if (!m || !fit?.length) return;
    programmatic.current = true;
    if (fit.length === 1) { m.setView(fit[0], Math.max(m.getZoom(), 15)); return; }
    m.fitBounds(L.latLngBounds(fit), { paddingTopLeft: [48, 90], paddingBottomRight: [48, bottomPadding + 36], maxZoom: 17, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, bottomPadding > 0]);

  return (
    <div className={`relative ${className}`}>
      <div ref={el} className="absolute inset-0" />
      {centerPin && (
        <>
          <div className="ks-centerpin-shadow" style={{ top: `calc(50% - ${bottomPadding / 2}px)` }} />
          <div className={`ks-centerpin ${pinLifted ? 'lift' : ''}`} style={{ top: `calc(50% - ${bottomPadding / 2}px)` }} aria-hidden="true">
            <div dangerouslySetInnerHTML={{ __html: `<div style="width:36px;height:44px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.3))">${PIN_SVG('#0f6b60')}</div>` }} />
          </div>
        </>
      )}
    </div>
  );
}

import type { AfterViewInit, ElementRef, OnDestroy } from '@angular/core';
import { ChangeDetectionStrategy, Component, effect, input, output, viewChild } from '@angular/core';
import * as L from 'leaflet';

import type { LocationDto } from '../../models';
import type { UserLocation } from '../../services/geolocation.service';
import type { MapCoordinates } from '../../utils/coordinates.utils';
import { DEFAULT_MAP_CENTER, formatCoordinates, isValidCoordinates } from '../../utils/coordinates.utils';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const MAX_ACCURACY_CIRCLE_METERS = 2000;

function createPinIcon(fillColor: string): L.DivIcon {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="38" viewBox="0 0 28 38">',
    `<path d="M14 1C6.82 1 1 6.82 1 14c0 9.75 13 23 13 23s13-13.25 13-23C27 6.82 21.18 1 14 1z" fill="${fillColor}" stroke="#ffffff" stroke-width="2"/>`,
    '<circle cx="14" cy="14" r="5" fill="#ffffff"/>',
    '</svg>',
  ].join('');

  return L.divIcon({
    className: 'tp-map-marker',
    html: svg,
    iconSize: [28, 38],
    iconAnchor: [14, 38],
    popupAnchor: [0, -34],
  });
}

function buildLocationPopup(location: LocationDto): HTMLElement {
  const container = document.createElement('div');
  container.className = 'tp-map-popup';

  const title = document.createElement('strong');
  title.className = 'tp-map-popup__title';
  title.textContent = location.name;
  container.appendChild(title);

  if (location.description) {
    const desc = document.createElement('p');
    desc.className = 'tp-map-popup__description';
    desc.textContent = location.description;
    container.appendChild(desc);
  }

  const meta = document.createElement('div');
  meta.className = 'tp-map-popup__meta';
  const coordsText = formatCoordinates({
    latitude: location.latitude,
    longitude: location.longitude,
  });
  meta.textContent = location.addedByName ? `${location.addedByName} · ${coordsText}` : coordsText;
  container.appendChild(meta);

  return container;
}

function buildUserLocationPopup(location: UserLocation): HTMLElement {
  const container = document.createElement('div');
  container.className = 'tp-map-popup';

  const title = document.createElement('strong');
  title.className = 'tp-map-popup__title';
  title.textContent = 'Your current location';
  container.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'tp-map-popup__meta';
  const coordsText = formatCoordinates(location);
  meta.textContent = location.accuracyMeters !== null ? `${coordsText} (±${location.accuracyMeters} m)` : coordsText;
  container.appendChild(meta);

  return container;
}

@Component({
  selector: 'app-trip-map',
  templateUrl: './trip-map.component.html',
  styleUrls: ['./trip-map.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripMapComponent implements AfterViewInit, OnDestroy {
  readonly locations = input<LocationDto[]>([]);
  readonly center = input<MapCoordinates>(DEFAULT_MAP_CENTER);
  readonly zoom = input<number>(13);
  readonly interactive = input<boolean>(true);
  readonly autoFit = input<boolean>(true);
  readonly selectedPoint = input<MapCoordinates | null>(null);
  readonly userLocation = input<UserLocation | null>(null);
  readonly height = input<string>('360px');

  readonly pointSelected = output<MapCoordinates>();
  readonly locationSelected = output<LocationDto>();

  private readonly mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private userLocationLayer: L.LayerGroup | null = null;
  private selectedMarker: L.Marker | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private initResizeTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly locationPinIcon = createPinIcon('#3880ff');
  private readonly selectedPinIcon = createPinIcon('#eb445a');

  constructor() {
    effect(() => {
      const currentLocations = this.locations();
      const shouldAutoFit = this.autoFit();
      if (this.map) {
        this.renderLocationMarkers(currentLocations, shouldAutoFit);
      }
    });

    effect(() => {
      const point = this.selectedPoint();
      if (this.map) {
        this.renderSelectedMarker(point);
      }
    });

    effect(() => {
      const currentUserLocation = this.userLocation();
      if (this.map) {
        this.renderUserLocation(currentUserLocation);
      }
    });
  }

  ngAfterViewInit(): void {
    this.initializeMap();
  }

  ngOnDestroy(): void {
    if (this.initResizeTimer !== null) {
      clearTimeout(this.initResizeTimer);
      this.initResizeTimer = null;
    }

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.map) {
      this.map.remove();
      this.map = null;
      this.markersLayer = null;
      this.userLocationLayer = null;
      this.selectedMarker = null;
    }
  }

  focusCoordinates(coords: MapCoordinates, zoom?: number): void {
    if (!this.map || !isValidCoordinates(coords.latitude, coords.longitude)) {
      return;
    }

    const targetZoom = zoom ?? Math.max(this.map.getZoom(), 15);
    this.map.setView([coords.latitude, coords.longitude], targetZoom, { animate: true });
  }

  invalidateSize(): void {
    this.map?.invalidateSize();
  }

  private initializeMap(): void {
    const element = this.mapContainer().nativeElement;
    const initialCenter = this.center();
    const safeCenter = isValidCoordinates(initialCenter.latitude, initialCenter.longitude)
      ? initialCenter
      : DEFAULT_MAP_CENTER;

    this.map = L.map(element, {
      center: [safeCenter.latitude, safeCenter.longitude],
      zoom: this.zoom(),
      zoomControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);
    this.userLocationLayer = L.layerGroup().addTo(this.map);

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      if (!this.interactive()) {
        return;
      }

      const coords: MapCoordinates = {
        latitude: Number(event.latlng.lat.toFixed(6)),
        longitude: Number(event.latlng.lng.toFixed(6)),
      };
      this.pointSelected.emit(coords);
    });

    this.renderLocationMarkers(this.locations(), this.autoFit());
    this.renderSelectedMarker(this.selectedPoint());
    this.renderUserLocation(this.userLocation());

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
      this.resizeObserver.observe(element);
    }

    this.initResizeTimer = setTimeout(() => {
      this.map?.invalidateSize();
    }, 200);
  }

  private renderLocationMarkers(locations: LocationDto[], shouldAutoFit: boolean): void {
    if (!this.map || !this.markersLayer) {
      return;
    }

    this.markersLayer.clearLayers();
    const validBounds: L.LatLngExpression[] = [];

    for (const location of locations) {
      if (!isValidCoordinates(location.latitude, location.longitude)) {
        continue;
      }

      const marker = L.marker([location.latitude, location.longitude], {
        icon: this.locationPinIcon,
        title: location.name,
      });

      marker.bindPopup(buildLocationPopup(location));
      marker.on('click', () => this.locationSelected.emit(location));
      marker.addTo(this.markersLayer);
      validBounds.push([location.latitude, location.longitude]);
    }

    if (shouldAutoFit && validBounds.length > 0) {
      if (validBounds.length === 1) {
        this.map.setView(validBounds[0], Math.max(this.zoom(), 14));
      } else {
        this.map.fitBounds(L.latLngBounds(validBounds), {
          padding: [36, 36],
          maxZoom: 15,
        });
      }
    }
  }

  private renderSelectedMarker(point: MapCoordinates | null): void {
    if (!this.map) {
      return;
    }

    if (this.selectedMarker) {
      this.selectedMarker.remove();
      this.selectedMarker = null;
    }

    if (!point || !isValidCoordinates(point.latitude, point.longitude)) {
      return;
    }

    this.selectedMarker = L.marker([point.latitude, point.longitude], {
      icon: this.selectedPinIcon,
      title: 'Selected point',
    }).addTo(this.map);

    const popup = document.createElement('div');
    popup.className = 'tp-map-popup';
    const label = document.createElement('strong');
    label.className = 'tp-map-popup__title';
    label.textContent = 'New location pin';
    const coordsEl = document.createElement('div');
    coordsEl.className = 'tp-map-popup__meta';
    coordsEl.textContent = formatCoordinates(point);
    popup.append(label, coordsEl);

    this.selectedMarker.bindPopup(popup).openPopup();
  }

  private renderUserLocation(location: UserLocation | null): void {
    if (!this.map || !this.userLocationLayer) {
      return;
    }

    this.userLocationLayer.clearLayers();

    if (!location || !isValidCoordinates(location.latitude, location.longitude)) {
      return;
    }

    const latLng: L.LatLngExpression = [location.latitude, location.longitude];

    if (location.accuracyMeters !== null && location.accuracyMeters > 0) {
      L.circle(latLng, {
        radius: Math.min(location.accuracyMeters, MAX_ACCURACY_CIRCLE_METERS),
        color: '#2dd36f',
        fillColor: '#2dd36f',
        fillOpacity: 0.14,
        weight: 1.5,
      }).addTo(this.userLocationLayer);
    }

    L.circleMarker(latLng, {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2dd36f',
      fillOpacity: 1,
    })
      .bindPopup(buildUserLocationPopup(location))
      .addTo(this.userLocationLayer);
  }
}

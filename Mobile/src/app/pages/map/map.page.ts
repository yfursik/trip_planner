import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import type { InputCustomEvent } from '@ionic/angular';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  closeOutline,
  locateOutline,
  locationOutline,
  pinOutline,
  refreshOutline,
  trashOutline,
} from 'ionicons/icons';

import { OfflineBannerComponent } from '../../components/offline-banner/offline-banner.component';
import { TripMapComponent } from '../../components/trip-map/trip-map.component';
import type { LocationDto } from '../../models';
import { GeolocationService } from '../../services/geolocation.service';
import { OfflineCacheService } from '../../services/offline-cache.service';
import type { MapCoordinates } from '../../utils/coordinates.utils';
import { calculateDistanceKm, formatCoordinates } from '../../utils/coordinates.utils';

const DEMO_TRIP_ID = 'demo-trip';
const DEMO_USER_ID = 'demo-user';

const INITIAL_DEMO_LOCATIONS: LocationDto[] = [
  {
    id: 'demo-loc-1',
    tripId: DEMO_TRIP_ID,
    name: 'Zlin Castle',
    description: 'Historic chateau and park in the city center',
    latitude: 49.2265,
    longitude: 17.6669,
    addedById: DEMO_USER_ID,
    addedByName: 'Vitalik',
    createdAt: '2026-12-06T10:00:00.000Z',
  },
  {
    id: 'demo-loc-2',
    tripId: DEMO_TRIP_ID,
    name: 'Bata Skyscraper (Building 21)',
    description: 'Famous observation deck and historic elevator office',
    latitude: 49.2233,
    longitude: 17.6584,
    addedById: DEMO_USER_ID,
    addedByName: 'Vitalik',
    createdAt: '2026-12-06T10:05:00.000Z',
  },
];

@Component({
  selector: 'app-map',
  templateUrl: './map.page.html',
  styleUrls: ['./map.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonBackButton,
    IonButton,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardSubtitle,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonListHeader,
    IonSpinner,
    IonTitle,
    IonToolbar,
    OfflineBannerComponent,
    TripMapComponent,
  ],
})
export class MapPage implements OnInit {
  private readonly geolocationService = inject(GeolocationService);
  private readonly offlineCache = inject(OfflineCacheService);

  readonly locations = signal<LocationDto[]>(INITIAL_DEMO_LOCATIONS);
  readonly selectedPoint = signal<MapCoordinates | null>(null);
  readonly placeName = signal('');
  readonly placeDescription = signal('');
  readonly autoFitEnabled = signal(true);
  readonly lastCachedAt = signal<string | null>(null);

  readonly userLocation = this.geolocationService.lastKnownLocation;
  readonly isLocating = this.geolocationService.isLocating;
  readonly gpsError = this.geolocationService.errorMessage;

  readonly canAddLocation = computed(() => this.selectedPoint() !== null && this.placeName().trim().length > 0);

  readonly cacheStatusLabel = computed(() => {
    const savedAt = this.lastCachedAt();
    if (!savedAt) {
      return null;
    }

    const parsed = new Date(savedAt);
    if (Number.isNaN(parsed.getTime())) {
      return 'Cached locally for offline use';
    }

    const time = parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `Cached locally for offline use · ${time}`;
  });

  private readonly tripMap = viewChild<TripMapComponent>('tripMap');
  private nextId = 3;

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      closeOutline,
      locateOutline,
      locationOutline,
      pinOutline,
      refreshOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    void this.loadCachedLocations();
  }

  ionViewDidEnter(): void {
    this.tripMap()?.invalidateSize();
  }

  formatCoords(coords: MapCoordinates): string {
    return formatCoordinates(coords);
  }

  distanceFromUser(location: LocationDto): number | null {
    const current = this.userLocation();
    if (!current) {
      return null;
    }
    return calculateDistanceKm(current, {
      latitude: location.latitude,
      longitude: location.longitude,
    });
  }

  async locateMe(): Promise<void> {
    const result = await this.geolocationService.getCurrentLocation();
    if (result.ok) {
      this.autoFitEnabled.set(false);
      this.tripMap()?.focusCoordinates(result.location, 15);
    }
  }

  selectCurrentGpsPoint(): void {
    const current = this.userLocation();
    if (!current) {
      return;
    }
    this.autoFitEnabled.set(false);
    this.selectedPoint.set({
      latitude: current.latitude,
      longitude: current.longitude,
    });
    this.tripMap()?.focusCoordinates(current, 16);
  }

  dismissGpsError(): void {
    this.geolocationService.clearError();
  }

  onPointSelected(coords: MapCoordinates): void {
    this.autoFitEnabled.set(false);
    this.selectedPoint.set(coords);
  }

  onLocationSelected(location: LocationDto): void {
    this.autoFitEnabled.set(false);
    this.tripMap()?.focusCoordinates({
      latitude: location.latitude,
      longitude: location.longitude,
    });
  }

  onNameInput(event: InputCustomEvent): void {
    const value = event.detail.value;
    this.placeName.set(typeof value === 'string' ? value : '');
  }

  onDescriptionInput(event: InputCustomEvent): void {
    const value = event.detail.value;
    this.placeDescription.set(typeof value === 'string' ? value : '');
  }

  addLocation(): void {
    const point = this.selectedPoint();
    const name = this.placeName().trim();
    if (!point || !name) {
      return;
    }

    const description = this.placeDescription().trim();
    const newLocation: LocationDto = {
      id: `demo-loc-${Date.now()}-${this.nextId++}`,
      tripId: DEMO_TRIP_ID,
      name,
      description: description.length > 0 ? description : null,
      latitude: point.latitude,
      longitude: point.longitude,
      addedById: DEMO_USER_ID,
      addedByName: 'Vitalik',
      createdAt: new Date().toISOString(),
    };

    this.autoFitEnabled.set(false);
    const updated = [...this.locations(), newLocation];
    this.locations.set(updated);
    this.selectedPoint.set(null);
    this.placeName.set('');
    this.placeDescription.set('');
    this.tripMap()?.focusCoordinates(point);
    void this.persistLocations(updated);
  }

  clearSelection(): void {
    this.selectedPoint.set(null);
  }

  focusLocation(location: LocationDto): void {
    this.autoFitEnabled.set(false);
    this.tripMap()?.focusCoordinates({
      latitude: location.latitude,
      longitude: location.longitude,
    });
  }

  removeLocation(event: Event, locationId: string): void {
    event.stopPropagation();
    this.autoFitEnabled.set(false);
    const updated = this.locations().filter((item) => item.id !== locationId);
    this.locations.set(updated);
    void this.persistLocations(updated);
  }

  async resetDemoLocations(): Promise<void> {
    this.autoFitEnabled.set(true);
    this.locations.set([...INITIAL_DEMO_LOCATIONS]);
    this.nextId = INITIAL_DEMO_LOCATIONS.length + 1;
    await this.persistLocations(INITIAL_DEMO_LOCATIONS);
  }

  private async loadCachedLocations(): Promise<void> {
    const cached = await this.offlineCache.getLocations(DEMO_TRIP_ID);
    if (cached) {
      this.locations.set(cached.data);
      this.lastCachedAt.set(cached.updatedAt);
      this.nextId = cached.data.length + 1;
      return;
    }

    await this.persistLocations(INITIAL_DEMO_LOCATIONS);
  }

  private async persistLocations(locations: LocationDto[]): Promise<void> {
    const entry = await this.offlineCache.saveLocations(DEMO_TRIP_ID, locations);
    this.lastCachedAt.set(entry.updatedAt);
  }
}

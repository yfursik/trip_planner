import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  peopleOutline,
  locationOutline,
  calendarOutline,
  walletOutline,
  locateOutline,
  addOutline,
  trashOutline,
  refreshOutline,
} from 'ionicons/icons';

import { OfflineBannerComponent } from '../../components/offline-banner/offline-banner.component';
import { TripBudgetComponent } from '../../components/trip-budget/trip-budget.component';
import { TripDatesComponent } from '../../components/trip-dates/trip-dates.component';
import { TripMapComponent } from '../../components/trip-map/trip-map.component';
import type { TripDto, LocationDto } from '../../models';
import { GeolocationService } from '../../services/geolocation.service';
import { NetworkService } from '../../services/network.service';
import { OfflineCacheService } from '../../services/offline-cache.service';
import { TripApiService } from '../../services/trip-api.service';
import { TripDataService } from '../../services/trip-data.service';
import type { MapCoordinates } from '../../utils/coordinates.utils';
import { formatCoordinates } from '../../utils/coordinates.utils';

@Component({
  selector: 'app-trip-detail',
  templateUrl: './trip-detail.page.html',
  styleUrls: ['./trip-detail.page.scss'],
  imports: [
    FormsModule,
    RouterLink,
    IonButton,
    IonContent,
    IonIcon,
    IonInput,
    IonSpinner,
    TripMapComponent,
    OfflineBannerComponent,
    TripDatesComponent,
    TripBudgetComponent,
  ],
})
export class TripDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(TripApiService);
  private readonly data = inject(TripDataService);
  private readonly cache = inject(OfflineCacheService);
  private readonly gps = inject(GeolocationService);
  private readonly network = inject(NetworkService);

  private readonly tripMap = viewChild<TripMapComponent>('tripMap');
  private readonly tripDates = viewChild(TripDatesComponent);
  private readonly tripBudget = viewChild(TripBudgetComponent);

  tripId = '';
  userId = '';

  readonly trip = signal<TripDto | null>(null);
  readonly locations = signal<LocationDto[]>([]);
  readonly selectedPoint = signal<MapCoordinates | null>(null);

  readonly tab = signal<'places' | 'dates' | 'budget'>('places');
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');
  readonly lastSyncedAt = signal<string | null>(null);
  readonly autoFit = signal(true);

  readonly userLocation = this.gps.lastKnownLocation;
  readonly isLocating = this.gps.isLocating;
  readonly gpsError = this.gps.errorMessage;
  readonly isOnline = this.network.isOnline;

  placeName = '';
  placeDescription = '';

  constructor() {
    addIcons({
      arrowBackOutline,
      peopleOutline,
      locationOutline,
      calendarOutline,
      walletOutline,
      locateOutline,
      addOutline,
      trashOutline,
      refreshOutline,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    this.tripId = this.route.snapshot.paramMap.get('tripId') ?? '';
    this.userId = (await this.cache.getStoredUserId()) ?? '';

    await this.loadTrip();
  }

  async loadTrip(): Promise<void> {
    if (!this.tripId || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    try {
      const tripResult = await this.data.getTrip(this.tripId);
      this.trip.set(tripResult.data);

      const locationsResult = await this.data.getLocations(this.tripId);
      this.locations.set(locationsResult.data);
      this.lastSyncedAt.set(locationsResult.updatedAt);

      if (this.tab() === 'dates') {
        await this.tripDates()?.loadDates();
      }

      if (this.tab() === 'budget') {
        await this.tripBudget()?.loadBudget();
      }
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not load trip data.');
    } finally {
      this.loading.set(false);
    }
  }

  onPointSelected(point: MapCoordinates): void {
    this.autoFit.set(false);
    this.selectedPoint.set(point);
  }

  formatCoords(point: MapCoordinates): string {
    return formatCoordinates(point);
  }

  focusLocation(location: LocationDto): void {
    this.autoFit.set(false);
    this.tripMap()?.focusCoordinates(location);
  }

  async locateMe(): Promise<void> {
    const result = await this.gps.getCurrentLocation();

    if (result.ok) {
      this.autoFit.set(false);
      this.tripMap()?.focusCoordinates(result.location, 15);
    }
  }

  selectCurrentLocation(): void {
    const current = this.userLocation();

    if (current) {
      this.onPointSelected(current);
      this.tripMap()?.focusCoordinates(current, 16);
    }
  }

  async addLocation(): Promise<void> {
    const point = this.selectedPoint();
    const name = this.placeName.trim();

    if (!point || !name || !this.userId || this.busy() || !this.isOnline()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      const location = await this.api.addLocation(this.tripId, {
        userId: this.userId,
        name,
        description: this.placeDescription.trim() || null,
        latitude: point.latitude,
        longitude: point.longitude,
      });

      this.locations.update((items) => [...items, location]);

      const saved = await this.cache.saveLocations(this.tripId, this.locations());
      this.lastSyncedAt.set(saved.updatedAt);

      this.placeName = '';
      this.placeDescription = '';
      this.selectedPoint.set(null);
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not add the place.');
    } finally {
      this.busy.set(false);
    }
  }

  async removeLocation(locationId: string): Promise<void> {
    if (this.busy() || !this.userId || !this.isOnline()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      await this.api.deleteLocation(this.tripId, locationId, this.userId);

      this.locations.update((items) => items.filter((item) => item.id !== locationId));

      const saved = await this.cache.saveLocations(this.tripId, this.locations());
      this.lastSyncedAt.set(saved.updatedAt);
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not remove the place.');
    } finally {
      this.busy.set(false);
    }
  }
}

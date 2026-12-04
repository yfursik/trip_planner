import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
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
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, locationOutline, trashOutline } from 'ionicons/icons';

import { TripMapComponent } from '../../components/trip-map/trip-map.component';
import type { LocationDto } from '../../models';
import type { MapCoordinates } from '../../utils/coordinates.utils';
import { formatCoordinates } from '../../utils/coordinates.utils';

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
    IonTitle,
    IonToolbar,
    TripMapComponent,
  ],
})
export class MapPage {
  readonly locations = signal<LocationDto[]>(INITIAL_DEMO_LOCATIONS);
  readonly selectedPoint = signal<MapCoordinates | null>(null);
  readonly placeName = signal('');
  readonly placeDescription = signal('');
  readonly autoFitEnabled = signal(true);

  readonly canAddLocation = computed(() => this.selectedPoint() !== null && this.placeName().trim().length > 0);

  private readonly tripMap = viewChild<TripMapComponent>('tripMap');
  private nextId = 3;

  constructor() {
    addIcons({ addOutline, locationOutline, trashOutline });
  }

  ionViewDidEnter(): void {
    this.tripMap()?.invalidateSize();
  }

  formatCoords(coords: MapCoordinates): string {
    return formatCoordinates(coords);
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
      id: `demo-loc-${this.nextId++}`,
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
    this.locations.update((items) => [...items, newLocation]);
    this.selectedPoint.set(null);
    this.placeName.set('');
    this.placeDescription.set('');
    this.tripMap()?.focusCoordinates(point);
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
    this.locations.update((items) => items.filter((item) => item.id !== locationId));
  }
}

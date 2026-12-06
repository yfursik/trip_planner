import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonInput, IonTextarea, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  compassOutline,
  addOutline,
  peopleOutline,
  mapOutline,
  copyOutline,
  closeOutline,
  refreshOutline,
  chevronForwardOutline,
} from 'ionicons/icons';

import { OfflineBannerComponent } from '../components/offline-banner/offline-banner.component';
import type { TripSummaryDto } from '../models';
import { NetworkService } from '../services/network.service';
import { OfflineCacheService } from '../services/offline-cache.service';
import { TripApiService } from '../services/trip-api.service';
import { TripDataService } from '../services/trip-data.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [FormsModule, IonButton, IonContent, IonIcon, IonInput, IonTextarea, IonSpinner, OfflineBannerComponent],
})
export class HomePage {
  private readonly api = inject(TripApiService);
  private readonly data = inject(TripDataService);
  private readonly cache = inject(OfflineCacheService);
  private readonly router = inject(Router);
  private readonly network = inject(NetworkService);

  private userId = '';

  readonly trips = signal<TripSummaryDto[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly lastSyncedAt = signal<string | null>(null);
  readonly mode = signal<'create' | 'join' | null>(null);
  readonly isOnline = this.network.isOnline;

  tripName = '';
  description = '';
  inviteCode = '';

  constructor() {
    addIcons({
      compassOutline,
      addOutline,
      peopleOutline,
      mapOutline,
      copyOutline,
      closeOutline,
      refreshOutline,
      chevronForwardOutline,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    this.userId = (await this.cache.getStoredUserId()) ?? '';

    if (!this.userId) {
      await this.router.navigateByUrl('/onboarding', { replaceUrl: true });
      return;
    }

    await this.loadTrips();
  }

  async loadTrips(): Promise<void> {
    if (!this.userId || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    try {
      const result = await this.data.getUserTrips(this.userId);
      this.trips.set(result.data);
      this.lastSyncedAt.set(result.updatedAt);
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not load your trips. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  showForm(mode: 'create' | 'join'): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.mode.set(mode);
  }

  closeForm(): void {
    this.mode.set(null);
    this.tripName = '';
    this.description = '';
    this.inviteCode = '';
  }

  async createTrip(): Promise<void> {
    const name = this.tripName.trim();

    if (!name || this.busy() || !this.userId || !this.isOnline()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      const trip = await this.api.createTrip({
        ownerId: this.userId,
        name,
        description: this.description.trim() || null,
      });

      this.closeForm();
      this.successMessage.set(`Trip created! Invite code: ${trip.inviteCode}`);
      await this.loadTrips();
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not create the trip.');
    } finally {
      this.busy.set(false);
    }
  }

  async joinTrip(): Promise<void> {
    const code = this.inviteCode.trim().toUpperCase();

    if (!code || this.busy() || !this.userId || !this.isOnline()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      const trip = await this.api.joinTrip({
        userId: this.userId,
        inviteCode: code,
      });

      this.closeForm();
      this.successMessage.set(`You joined ${trip.name}!`);
      await this.loadTrips();
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not join the trip. Check your invite code.');
    } finally {
      this.busy.set(false);
    }
  }

  async copyCode(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.successMessage.set('Invite code copied!');
    } catch {
      this.successMessage.set(`Invite code: ${code}`);
    }
  }

  async openTrip(tripId: string): Promise<void> {
    await this.router.navigate(['/trip', tripId]);
  }
}

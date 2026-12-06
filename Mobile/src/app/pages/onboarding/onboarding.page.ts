import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSpinner, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { compassOutline, arrowForwardOutline } from 'ionicons/icons';

import { OfflineCacheService } from '../../services/offline-cache.service';
import { TripApiService } from '../../services/trip-api.service';

@Component({
  selector: 'app-onboarding',
  templateUrl: './onboarding.page.html',
  styleUrls: ['./onboarding.page.scss'],
  imports: [FormsModule, IonButton, IonContent, IonInput, IonSpinner, IonIcon],
})
export class OnboardingPage {
  private readonly api = inject(TripApiService);
  private readonly cache = inject(OfflineCacheService);
  private readonly router = inject(Router);

  displayName = '';

  readonly loading = signal(false);
  readonly checking = signal(true);
  readonly errorMessage = signal('');

  constructor() {
    addIcons({ compassOutline, arrowForwardOutline });
  }

  async ionViewWillEnter(): Promise<void> {
    this.checking.set(true);

    try {
      const userId = await this.cache.getStoredUserId();

      if (userId) {
        await this.router.navigateByUrl('/home', {
          replaceUrl: true,
        });
      }
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not restore your profile.');
    } finally {
      this.checking.set(false);
    }
  }

  async submit(): Promise<void> {
    const name = this.displayName.trim();

    if (!name || name.length > 50 || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    try {
      const user = await this.api.createUser({
        displayName: name,
      });

      await this.cache.setStoredUserId(user.id);

      await this.router.navigateByUrl('/home', {
        replaceUrl: true,
      });
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not create your profile. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }
}

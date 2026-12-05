import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudOfflineOutline } from 'ionicons/icons';

import { NetworkService } from '../../services/network.service';

@Component({
  selector: 'app-offline-banner',
  templateUrl: './offline-banner.component.html',
  styleUrls: ['./offline-banner.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
})
export class OfflineBannerComponent {
  private readonly networkService = inject(NetworkService);

  readonly lastSyncedAt = input<string | null>(null);

  readonly isOnline = this.networkService.isOnline;

  readonly formattedSyncedAt = computed(() => {
    const raw = this.lastSyncedAt();
    if (!raw) {
      return null;
    }

    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });

  constructor() {
    addIcons({ cloudOfflineOutline });
  }
}

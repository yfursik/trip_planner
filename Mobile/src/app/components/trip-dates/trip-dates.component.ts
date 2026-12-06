import { DatePipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, inject, input, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  addOutline,
  checkmarkCircleOutline,
  trophyOutline,
  refreshOutline,
  thumbsUpOutline,
} from 'ionicons/icons';

import type { DateOptionDto } from '../../models';
import { NetworkService } from '../../services/network.service';
import { OfflineCacheService } from '../../services/offline-cache.service';
import { TripApiService } from '../../services/trip-api.service';
import { TripDataService } from '../../services/trip-data.service';

@Component({
  selector: 'app-trip-dates',
  templateUrl: './trip-dates.component.html',
  styleUrls: ['./trip-dates.component.scss'],
  imports: [FormsModule, DatePipe, IonButton, IonIcon, IonSpinner],
})
export class TripDatesComponent implements OnInit {
  private readonly api = inject(TripApiService);
  private readonly data = inject(TripDataService);
  private readonly cache = inject(OfflineCacheService);
  private readonly network = inject(NetworkService);

  readonly tripId = input.required<string>();
  readonly userId = input.required<string>();

  readonly options = signal<DateOptionDto[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');
  readonly cached = signal(false);
  readonly isOnline = this.network.isOnline;

  startDate = '';
  endDate = '';

  readonly ranking = computed(() =>
    [...this.options()].sort(
      (a, b) =>
        b.voteCount - a.voteCount || a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate),
    ),
  );

  readonly winner = computed(() => {
    const first = this.ranking()[0];
    return first && first.voteCount > 0 ? first : null;
  });

  readonly totalVotes = computed(() => this.options().reduce((sum, option) => sum + option.voteCount, 0));

  constructor() {
    addIcons({
      calendarOutline,
      addOutline,
      checkmarkCircleOutline,
      trophyOutline,
      refreshOutline,
      thumbsUpOutline,
    });
  }

  ngOnInit(): void {
    void this.loadDates();
  }

  async loadDates(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');

    try {
      if (this.isOnline()) {
        try {
          const result = await this.api.getVotingResults(this.tripId());
          this.options.set(result.ranking);
          this.cached.set(false);
          await this.cache.saveDateOptions(this.tripId(), result.ranking);
          return;
        } catch (error) {
          console.error(error);
        }
      }

      const result = await this.data.getDateOptions(this.tripId());
      this.options.set(result.data);
      this.cached.set(result.source === 'cache');
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not load travel dates.');
    } finally {
      this.loading.set(false);
    }
  }

  async proposeDate(): Promise<void> {
    if (!this.startDate || !this.endDate || this.busy() || !this.isOnline() || !this.userId()) {
      return;
    }

    if (this.endDate < this.startDate) {
      this.errorMessage.set('End date must not be before start date.');
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      const option = await this.api.proposeDate(this.tripId(), {
        userId: this.userId(),
        startDate: this.startDate,
        endDate: this.endDate,
      });

      this.options.update((items) => [...items, option]);
      await this.cache.saveDateOptions(this.tripId(), this.options());

      this.startDate = '';
      this.endDate = '';

      await this.loadDates();
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not propose dates. Check if they already exist.');
    } finally {
      this.busy.set(false);
    }
  }

  hasVoted(option: DateOptionDto): boolean {
    return option.voterIds.includes(this.userId());
  }

  async toggleVote(option: DateOptionDto): Promise<void> {
    if (this.busy() || !this.isOnline() || !this.userId()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      let updated: DateOptionDto;

      if (this.hasVoted(option)) {
        updated = await this.api.unvote(this.tripId(), option.id, this.userId());
      } else {
        updated = await this.api.vote(this.tripId(), option.id, this.userId());
      }

      this.options.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));

      await this.cache.saveDateOptions(this.tripId(), this.options());
      await this.loadDates();
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not update your vote.');
    } finally {
      this.busy.set(false);
    }
  }
}

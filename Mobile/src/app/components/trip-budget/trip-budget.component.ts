import { DecimalPipe } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonInput, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  walletOutline,
  addOutline,
  receiptOutline,
  refreshOutline,
  arrowForwardOutline,
  checkmarkCircleOutline,
} from 'ionicons/icons';

import type { ExpenseDto, MemberDto, SettlementDto } from '../../models';
import { NetworkService } from '../../services/network.service';
import { OfflineCacheService } from '../../services/offline-cache.service';
import { TripApiService } from '../../services/trip-api.service';
import { TripDataService } from '../../services/trip-data.service';

@Component({
  selector: 'app-trip-budget',
  templateUrl: './trip-budget.component.html',
  styleUrls: ['./trip-budget.component.scss'],
  imports: [FormsModule, DecimalPipe, IonButton, IonIcon, IonInput, IonSpinner],
})
export class TripBudgetComponent implements OnInit {
  private readonly api = inject(TripApiService);
  private readonly data = inject(TripDataService);
  private readonly cache = inject(OfflineCacheService);
  private readonly network = inject(NetworkService);

  readonly tripId = input.required<string>();
  readonly userId = input.required<string>();
  readonly members = input.required<MemberDto[]>();

  readonly expenses = signal<ExpenseDto[]>([]);
  readonly settlement = signal<SettlementDto | null>(null);
  readonly excludedMembers = signal<string[]>([]);

  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');
  readonly cached = signal(false);
  readonly isOnline = this.network.isOnline;

  description = '';
  amount: number | null = null;

  readonly selectedParticipants = computed(() =>
    this.members()
      .filter((member) => !this.excludedMembers().includes(member.userId))
      .map((member) => member.userId),
  );

  readonly total = computed(() => this.expenses().reduce((sum, expense) => sum + expense.amount, 0));

  constructor() {
    addIcons({
      walletOutline,
      addOutline,
      receiptOutline,
      refreshOutline,
      arrowForwardOutline,
      checkmarkCircleOutline,
    });
  }

  ngOnInit(): void {
    void this.loadBudget();
  }

  async loadBudget(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.settlement.set(null);

    try {
      const expensesResult = await this.data.getExpenses(this.tripId());

      this.expenses.set(expensesResult.data);
      this.cached.set(expensesResult.source === 'cache');

      const settlementResult = await this.data.getSettlement(this.tripId());

      this.settlement.set(settlementResult.data);
      this.cached.set(expensesResult.source === 'cache' || settlementResult.source === 'cache');
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not load all budget data.');
    } finally {
      this.loading.set(false);
    }
  }

  isSelected(userId: string): boolean {
    return !this.excludedMembers().includes(userId);
  }

  toggleParticipant(userId: string): void {
    if (this.isSelected(userId)) {
      this.excludedMembers.update((items) => [...items, userId]);
    } else {
      this.excludedMembers.update((items) => items.filter((id) => id !== userId));
    }
  }

  memberName(userId: string): string {
    return this.members().find((member) => member.userId === userId)?.displayName ?? 'Unknown';
  }

  validAmount(): boolean {
    const amount = Number(this.amount);

    return Number.isFinite(amount) && amount >= 0.01 && amount <= 1000000;
  }

  async addExpense(): Promise<void> {
    const description = this.description.trim();
    const amount = Number(this.amount);

    if (
      !description ||
      !this.validAmount() ||
      !this.selectedParticipants().length ||
      !this.userId() ||
      this.busy() ||
      this.loading() ||
      !this.isOnline()
    ) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');

    try {
      const expense = await this.api.addExpense(this.tripId(), {
        payerId: this.userId(),
        description,
        amount,
        participantIds: this.selectedParticipants(),
      });

      this.expenses.update((items) => [expense, ...items]);

      this.description = '';
      this.amount = null;
      this.excludedMembers.set([]);

      await this.cache.saveExpenses(this.tripId(), this.expenses());
      await this.loadBudget();
    } catch (error) {
      console.error(error);
      this.errorMessage.set('Could not save or refresh the expense.');
    } finally {
      this.busy.set(false);
    }
  }
}

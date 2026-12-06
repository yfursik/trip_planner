import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  CreateUserRequest,
  UserDto,
  CreateTripRequest,
  JoinTripRequest,
  TripDto,
  CreateLocationRequest,
  LocationDto,
  ProposeDateRequest,
  DateOptionDto,
  VotingResultDto,
  CreateExpenseRequest,
  ExpenseDto,
} from '../models';

@Injectable({
  providedIn: 'root',
})
export class TripApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = environment.apiBaseUrl.replace(/\/+$/, '');

  createUser(request: CreateUserRequest): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(`${this.apiBaseUrl}/users`, request).pipe(timeout(8000)));
  }

  createTrip(request: CreateTripRequest): Promise<TripDto> {
    return firstValueFrom(this.http.post<TripDto>(`${this.apiBaseUrl}/trips`, request).pipe(timeout(8000)));
  }

  joinTrip(request: JoinTripRequest): Promise<TripDto> {
    return firstValueFrom(this.http.post<TripDto>(`${this.apiBaseUrl}/trips/join`, request).pipe(timeout(8000)));
  }

  addLocation(tripId: string, request: CreateLocationRequest): Promise<LocationDto> {
    return firstValueFrom(
      this.http.post<LocationDto>(`${this.apiBaseUrl}/trips/${tripId}/locations`, request).pipe(timeout(8000)),
    );
  }

  deleteLocation(tripId: string, locationId: string, userId: string): Promise<void> {
    return firstValueFrom(
      this.http
        .delete<void>(`${this.apiBaseUrl}/trips/${tripId}/locations/${locationId}`, {
          params: { userId },
        })
        .pipe(timeout(8000)),
    );
  }

  proposeDate(tripId: string, request: ProposeDateRequest): Promise<DateOptionDto> {
    return firstValueFrom(
      this.http.post<DateOptionDto>(`${this.apiBaseUrl}/trips/${tripId}/dates`, request).pipe(timeout(8000)),
    );
  }

  vote(tripId: string, optionId: string, userId: string): Promise<DateOptionDto> {
    return firstValueFrom(
      this.http
        .post<DateOptionDto>(`${this.apiBaseUrl}/trips/${tripId}/dates/${optionId}/votes`, { userId })
        .pipe(timeout(8000)),
    );
  }

  unvote(tripId: string, optionId: string, userId: string): Promise<DateOptionDto> {
    return firstValueFrom(
      this.http
        .delete<DateOptionDto>(`${this.apiBaseUrl}/trips/${tripId}/dates/${optionId}/votes`, { params: { userId } })
        .pipe(timeout(8000)),
    );
  }

  getVotingResults(tripId: string): Promise<VotingResultDto> {
    return firstValueFrom(
      this.http.get<VotingResultDto>(`${this.apiBaseUrl}/trips/${tripId}/dates/results`).pipe(timeout(8000)),
    );
  }

  addExpense(tripId: string, request: CreateExpenseRequest): Promise<ExpenseDto> {
    return firstValueFrom(
      this.http.post<ExpenseDto>(`${this.apiBaseUrl}/trips/${tripId}/expenses`, request).pipe(timeout(8000)),
    );
  }
}

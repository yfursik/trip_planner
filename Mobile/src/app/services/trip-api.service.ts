import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../environments/environment';
import type { CreateUserRequest, UserDto, CreateTripRequest, JoinTripRequest, TripDto } from '../models';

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
}

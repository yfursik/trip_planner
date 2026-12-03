export interface CreateLocationRequest {
  userId: string;
  name: string;
  description?: string | null;
  latitude: number;
  longitude: number;
}

export interface LocationDto {
  id: string;
  tripId: string;
  name: string;
  description?: string | null;
  latitude: number;
  longitude: number;
  addedById: string;
  addedByName: string;
  createdAt: string;
}

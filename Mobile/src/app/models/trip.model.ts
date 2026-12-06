export interface CreateTripRequest {
  ownerId: string;
  name: string;
  description?: string | null;
}

export interface JoinTripRequest {
  inviteCode: string;
  userId: string;
}

export interface MemberDto {
  userId: string;
  displayName: string;
  joinedAt: string;
}

export interface TripDto {
  id: string;
  name: string;
  description?: string | null;
  inviteCode: string;
  ownerId: string;
  createdAt: string;
  members: MemberDto[];
}

export interface TripSummaryDto {
  id: string;
  name: string;
  inviteCode: string;
  memberCount: number;
}

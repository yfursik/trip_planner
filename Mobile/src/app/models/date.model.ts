export interface ProposeDateRequest {
  userId: string;
  startDate: string;
  endDate: string;
}

export interface VoteRequest {
  userId: string;
}

export interface DateOptionDto {
  id: string;
  startDate: string;
  endDate: string;
  proposedById: string;
  voteCount: number;
  voterIds: string[];
}

export interface VotingResultDto {
  ranking: DateOptionDto[];
  winner: DateOptionDto | null;
  totalVotes: number;
}

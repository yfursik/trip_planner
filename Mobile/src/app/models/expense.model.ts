export interface CreateExpenseRequest {
  payerId: string;
  description: string;
  amount: number;
  participantIds?: string[] | null;
}

export interface ExpenseShareDto {
  userId: string;
  amount: number;
}

export interface ExpenseDto {
  id: string;
  payerId: string;
  payerName: string;
  description: string;
  amount: number;
  createdAt: string;
  shares: ExpenseShareDto[];
}

export interface BalanceDto {
  userId: string;
  displayName: string;
  paid: number;
  owed: number;
  net: number;
}

export interface TransferDto {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amount: number;
}

export interface SettlementDto {
  total: number;
  balances: BalanceDto[];
  transfers: TransferDto[];
}

export type LoanKind = 'installment' | 'credit_card' | 'personal' | 'personal_deferred';

export type LoanMethod = 'reducing' | 'reducing_equal_principal' | 'flat';

export type InterestCompounding = 'simple' | 'compound';

export interface DeferredPaymentEntry {
  id: string;
  date: string; // 'YYYY-MM-DD'
  amount: number; // VND
  note?: string;
}

export interface Loan {
  id: string;
  kind: LoanKind;
  name: string;
  lender: string;
  principal: number; // Trả góp: tổng vay ban đầu; Thẻ tín dụng & Mượn người ngoài: dư nợ ban đầu
  annualRate: number; // Lãi suất %/năm
  termMonths: number; // Số tháng vay (với trả góp cố định) hoặc kỳ hạn dự kiến (với gộp lãi)
  paidInstallments: number; // Số kỳ đã trả trước khi theo dõi theo tháng
  method: LoanMethod;
  dueDay?: number; // Ngày đóng hàng tháng (1..31), ví dụ ngày 10 hoặc ngày 21
  paidMonths: string[]; // Danh sách 'YYYY-MM' đã bấm xác nhận đã trả
  paidDates?: Record<string, string>; // Ngày thực tế đã trả theo từng tháng: { '2026-12': '2026-12-10' }
  // Trường riêng cho Trả thẻ tín dụng & Mượn người ngoài trả hàng tháng:
  minPaymentPct?: number; // Tỷ lệ trả tối thiểu hàng tháng (vd: 5% cho thẻ tín dụng)
  minPaymentFloor?: number; // Mức sàn tối thiểu (vd: 500_000 đ)
  plannedMonthlyPayment?: number; // Số tiền dự kiến trả mỗi tháng
  customMonthlyPayments?: Record<string, number>; // Số tiền thực tế/dự kiến nhập riêng cho từng tháng 'YYYY-MM'
  // Trường riêng cho Mượn người thân gộp lãi, trả theo đợt (không trừ lương tháng):
  startMonth?: string; // 'YYYY-MM' tháng bắt đầu tính lãi gộp
  compounding?: InterestCompounding; // 'simple' = cộng dồn lãi trên gốc; 'compound' = lãi nhập gốc hàng tháng
  deferredPayments?: DeferredPaymentEntry[]; // Các đợt trả lãi / trả gốc (1-2 lần hoặc nhiều hơn)
  note?: string;
}

export type IncomeCategory = 'side_job' | 'tet_bonus' | 'other_bonus';

export interface ExtraIncomeItem {
  id: string;
  title: string;
  category: IncomeCategory;
  amount: number; // VND
  month: string; // YYYY-MM
  recurringMonthly?: boolean;
  note?: string;
}

export interface FinanceState {
  version: number;
  baseMonthlySalary: number;
  salaryOverrides: Record<string, number>;
  loans: Loan[];
  extraIncomes: ExtraIncomeItem[];
  updatedAt: string;
}

export interface InstallmentDetail {
  installmentNumber: number;
  payment: number;
  principalPart: number;
  interestPart: number;
  remainingBalanceAfter: number;
  minPaymentDue?: number;
}

export interface LoanSnapshot {
  loan: Loan;
  remainingMonths: number;
  remainingPrincipal: number;
  totalRemainingInterest: number;
  totalPaidSoFar: number;
  currentMonthPayment: number;
  currentMonthPrincipal: number;
  currentMonthInterest: number;
  currentMonthMinPayment?: number;
  isPaidInTargetMonth: boolean;
  paidDateInTargetMonth?: string;
  isPaidOff: boolean;
}

export interface DeferredLoanSnapshot {
  loan: Loan;
  startMonth: string;
  monthsElapsed: number;
  plannedHoldMonths: number;
  remainingPrincipal: number;
  accruedInterest: number;
  monthlyInterestEstimate: number;
  totalPayoffNeeded: number;
  totalPaidSoFar: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  isPaidOff: boolean;
}

export interface MonthCashflow {
  month: string; // YYYY-MM
  label: string; // T12/26
  baseSalary: number;
  sideJobIncome: number;
  bonusIncome: number;
  totalIncome: number;
  totalLoanPayment: number;
  totalLoanPrincipal: number;
  totalLoanInterest: number;
  netBalance: number; // > 0 = dư, < 0 = thiếu
  remainingDebtAfterMonth: number;
  activeLoanCount: number;
}

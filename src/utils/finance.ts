import type {
  DeferredLoanSnapshot,
  FinanceState,
  InstallmentDetail,
  Loan,
  LoanMethod,
  LoanSnapshot,
  MonthCashflow,
} from '../types/finance';

export const LOAN_METHOD_LABELS: Record<LoanMethod, string> = {
  reducing: 'Dư nợ giảm dần (Trả góp đều)',
  reducing_equal_principal: 'Dư nợ giảm dần (Gốc đều)',
  flat: 'Lãi phẳng cố định',
};

export const INCOME_CATEGORY_LABELS = {
  side_job: 'Việc làm thêm',
  tet_bonus: 'Thưởng Tết',
  other_bonus: 'Thưởng ngoài / Khác',
} as const;

export function getCurrentMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getDefaultDateForMonth(monthKey: string, dueDay?: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const maxDayInMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(maxDayInMonth, Math.max(1, dueDay ?? new Date().getDate()));
  return `${yStr}-${mStr}-${String(safeDay).padStart(2, '0')}`;
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function addMonths(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1 + delta;
  const d = new Date(year, monthIndex, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthDiff(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `T${Number(m)}/${y.slice(2)}`;
}

export function formatMonthFull(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `Tháng ${Number(m)}/${y}`;
}

export function formatVND(amount: number): string {
  const rounded = Math.round(amount);
  return `${new Intl.NumberFormat('vi-VN').format(rounded)} đ`;
}

export function formatCompactVND(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${val} tỷ`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '');
    return `${sign}${val} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${Math.round(abs)} đ`;
}

export function isFlexibleDebt(loan: Loan): boolean {
  return loan.kind === 'credit_card' || loan.kind === 'personal';
}

export function isDeferredLoan(loan: Loan): boolean {
  return loan.kind === 'personal_deferred';
}

export function getDeferredLoanSnapshot(
  loan: Loan,
  targetMonth: string = getCurrentMonthKey()
): DeferredLoanSnapshot {
  const startMonth = loan.startMonth || targetMonth;
  const plannedHoldMonths = Math.max(1, Math.round(loan.termMonths || 12));
  const diff = monthDiff(startMonth, targetMonth);
  const monthlyRate = Math.max(0, loan.annualRate) / 100 / 12;
  const compounding = loan.compounding === 'compound' ? 'compound' : 'simple';
  const payments = [...(loan.deferredPayments ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  let remainingPrincipal = Math.max(0, loan.principal);
  let accruedInterest = 0;
  let totalPaidSoFar = 0;
  let totalInterestPaid = 0;
  let totalPrincipalPaid = 0;

  const applyPayment = (rawAmount: number) => {
    const amount = Math.max(0, rawAmount);
    if (amount <= 0) return;
    const interestPaid = Math.min(accruedInterest, amount);
    accruedInterest = Math.max(0, accruedInterest - interestPaid);
    const principalPaid = Math.min(remainingPrincipal, amount - interestPaid);
    remainingPrincipal = Math.max(0, remainingPrincipal - principalPaid);
    totalPaidSoFar += amount;
    totalInterestPaid += interestPaid;
    totalPrincipalPaid += principalPaid;
  };

  if (diff < 0) {
    for (const p of payments) {
      applyPayment(p.amount);
    }
    const nextInterestBase =
      compounding === 'compound' ? remainingPrincipal + accruedInterest : remainingPrincipal;
    return {
      loan,
      startMonth,
      monthsElapsed: 0,
      plannedHoldMonths,
      remainingPrincipal,
      accruedInterest,
      monthlyInterestEstimate: nextInterestBase * monthlyRate,
      totalPayoffNeeded: remainingPrincipal + accruedInterest,
      totalPaidSoFar,
      totalInterestPaid,
      totalPrincipalPaid,
      isPaidOff: remainingPrincipal + accruedInterest <= 0.5,
    };
  }

  for (const p of payments) {
    if (p.date.slice(0, 7) < startMonth) {
      applyPayment(p.amount);
    }
  }

  for (let k = 0; k <= diff; k++) {
    const m = addMonths(startMonth, k);
    if (k > 0 && (remainingPrincipal > 0.5 || accruedInterest > 0.5)) {
      const interestBase =
        compounding === 'compound' ? remainingPrincipal + accruedInterest : remainingPrincipal;
      accruedInterest += interestBase * monthlyRate;
    }

    const monthPayments = payments.filter((p) => p.date.slice(0, 7) === m);
    for (const p of monthPayments) {
      applyPayment(p.amount);
    }
  }

  // Also apply any recorded payments dated after targetMonth so recorded "Đã trả" entries always reduce debt immediately
  for (const p of payments) {
    if (p.date.slice(0, 7) > targetMonth) {
      applyPayment(p.amount);
    }
  }

  const nextInterestBase =
    compounding === 'compound' ? remainingPrincipal + accruedInterest : remainingPrincipal;
  const monthlyInterestEstimate = nextInterestBase * monthlyRate;
  const totalPayoffNeeded = remainingPrincipal + accruedInterest;

  return {
    loan,
    startMonth,
    monthsElapsed: diff,
    plannedHoldMonths,
    remainingPrincipal,
    accruedInterest,
    monthlyInterestEstimate,
    totalPayoffNeeded,
    totalPaidSoFar,
    totalInterestPaid,
    totalPrincipalPaid,
    isPaidOff: totalPayoffNeeded <= 0.5,
  };
}

export function getDeferredAggregateTotals(
  loans: Loan[],
  targetMonth: string = getCurrentMonthKey()
) {
  const deferredLoans = loans.filter(isDeferredLoan);
  let totalOriginalPrincipal = 0;
  let totalRemainingPrincipal = 0;
  let totalAccruedInterest = 0;
  let totalPayoffNeeded = 0;
  let totalPaidSoFar = 0;
  let activeCount = 0;

  for (const loan of deferredLoans) {
    const snap = getDeferredLoanSnapshot(loan, targetMonth);
    totalOriginalPrincipal += loan.principal;
    totalRemainingPrincipal += snap.remainingPrincipal;
    totalAccruedInterest += snap.accruedInterest;
    totalPayoffNeeded += snap.totalPayoffNeeded;
    totalPaidSoFar += snap.totalPaidSoFar;
    if (!snap.isPaidOff) {
      activeCount += 1;
    }
  }

  return {
    deferredCount: deferredLoans.length,
    activeCount,
    totalOriginalPrincipal,
    totalRemainingPrincipal,
    totalAccruedInterest,
    totalPayoffNeeded,
    totalPaidSoFar,
  };
}

export function calculateInstallment(loan: Loan, installmentNumber: number): InstallmentDetail {
  const principal = Math.max(0, loan.principal);
  const n = Math.max(1, Math.round(loan.termMonths));
  const monthlyRate = Math.max(0, loan.annualRate) / 100 / 12;

  if (installmentNumber < 1) {
    return {
      installmentNumber,
      payment: 0,
      principalPart: 0,
      interestPart: 0,
      remainingBalanceAfter: principal,
    };
  }

  if (installmentNumber > n || principal === 0) {
    return {
      installmentNumber,
      payment: 0,
      principalPart: 0,
      interestPart: 0,
      remainingBalanceAfter: 0,
    };
  }

  if (loan.method === 'flat') {
    const principalPart = principal / n;
    const interestPart = principal * monthlyRate;
    const payment = principalPart + interestPart;
    const remainingBalanceAfter = Math.max(0, principal - principalPart * installmentNumber);
    return {
      installmentNumber,
      payment,
      principalPart,
      interestPart,
      remainingBalanceAfter,
    };
  }

  if (loan.method === 'reducing_equal_principal') {
    const principalPart = principal / n;
    const balanceBefore = Math.max(0, principal - principalPart * (installmentNumber - 1));
    const interestPart = balanceBefore * monthlyRate;
    const payment = principalPart + interestPart;
    const remainingBalanceAfter = Math.max(0, balanceBefore - principalPart);
    return {
      installmentNumber,
      payment,
      principalPart,
      interestPart,
      remainingBalanceAfter,
    };
  }

  // 'reducing' (annuity / EMI)
  if (monthlyRate === 0) {
    const payment = principal / n;
    const remainingBalanceAfter = Math.max(0, principal - payment * installmentNumber);
    return {
      installmentNumber,
      payment,
      principalPart: payment,
      interestPart: 0,
      remainingBalanceAfter,
    };
  }

  const factor = Math.pow(1 + monthlyRate, n);
  const emi = (principal * monthlyRate * factor) / (factor - 1);

  let balance = principal;
  let principalPart = 0;
  let interestPart = 0;

  for (let i = 1; i <= installmentNumber; i++) {
    interestPart = balance * monthlyRate;
    principalPart = Math.min(balance, emi - interestPart);
    balance = Math.max(0, balance - principalPart);
  }

  return {
    installmentNumber,
    payment: principalPart + interestPart,
    principalPart,
    interestPart,
    remainingBalanceAfter: balance,
  };
}

export interface FlexibleDebtMonthRow {
  month: string;
  installmentNumber: number;
  startingBalance: number;
  interestPart: number;
  minPaymentDue: number;
  payment: number;
  principalPart: number;
  remainingBalanceAfter: number;
  isPaid: boolean;
  paidDate?: string;
}

export type CreditCardMonthRow = FlexibleDebtMonthRow;

export function getCreditCardMinPayment(
  balance: number,
  interestPart: number,
  minPct = 5,
  minFloor = 500_000
): number {
  if (balance <= 0) return 0;
  const fullPayoff = balance + interestPart;
  const calculated = Math.max(minFloor, balance * (minPct / 100));
  return Math.min(fullPayoff, Math.round(calculated));
}

export function simulateFlexibleSchedule(
  loan: Loan,
  anchorMonth: string,
  maxMonths = 60
): FlexibleDebtMonthRow[] {
  const monthlyRate = Math.max(0, loan.annualRate) / 100 / 12;
  const isCard = loan.kind === 'credit_card';
  const minPct = loan.minPaymentPct ?? 5;
  const minFloor = loan.minPaymentFloor ?? 500_000;
  const paidSet = new Set(loan.paidMonths ?? []);
  const paidDates = loan.paidDates ?? {};
  const customMap = loan.customMonthlyPayments ?? {};

  const earliestPaid = [...paidSet].sort()[0];
  const startMonth =
    earliestPaid && monthDiff(earliestPaid, anchorMonth) > 0 ? earliestPaid : anchorMonth;
  const totalSpan = Math.max(maxMonths, monthDiff(startMonth, anchorMonth) + maxMonths);

  let balance = Math.max(0, loan.principal);
  const rows: FlexibleDebtMonthRow[] = [];

  for (let i = 0; i < totalSpan; i++) {
    if (balance <= 0.5) break;
    const month = addMonths(startMonth, i);
    const interestPart = balance * monthlyRate;
    const minPaymentDue = isCard
      ? getCreditCardMinPayment(balance, interestPart, minPct, minFloor)
      : 0;
    const fullPayoff = balance + interestPart;
    const defaultPlanned =
      loan.plannedMonthlyPayment && loan.plannedMonthlyPayment > 0
        ? loan.plannedMonthlyPayment
        : isCard
        ? minPaymentDue
        : fullPayoff;
    const rawPlanned = customMap[month] ?? defaultPlanned;
    const payment = Math.min(fullPayoff, Math.max(0, rawPlanned));
    const principalPart = payment - interestPart;
    const remainingBalanceAfter = Math.max(0, balance - principalPart);

    rows.push({
      month,
      installmentNumber: i + 1,
      startingBalance: balance,
      interestPart,
      minPaymentDue,
      payment,
      principalPart,
      remainingBalanceAfter,
      isPaid: paidSet.has(month),
      paidDate: paidDates[month],
    });

    balance = remainingBalanceAfter;
  }

  return rows;
}

export const simulateCreditCardSchedule = simulateFlexibleSchedule;

function getInstallmentIndexForMonth(
  loan: Loan,
  targetMonth: string,
  currentMonth: string
): number {
  const paidMonths = loan.paidMonths ?? [];
  const basePaid = Math.min(loan.termMonths, Math.max(0, Math.round(loan.paidInstallments)));

  if (paidMonths.includes(targetMonth)) {
    const paidUpToTarget = paidMonths.filter((m) => m <= targetMonth).length;
    return basePaid + paidUpToTarget;
  }

  const paidBeforeTarget = paidMonths.filter((m) => m < targetMonth).length;
  const diff = monthDiff(currentMonth, targetMonth);
  let unpaidPriorInWindow = 0;
  if (diff > 0) {
    for (let i = 0; i < diff; i++) {
      const m = addMonths(currentMonth, i);
      if (!paidMonths.includes(m)) {
        unpaidPriorInWindow += 1;
      }
    }
  } else if (diff < 0) {
    return -1;
  }

  return basePaid + paidBeforeTarget + unpaidPriorInWindow + 1;
}

export function getLoanSnapshot(
  loan: Loan,
  targetMonth: string = getCurrentMonthKey(),
  currentMonth: string = targetMonth
): LoanSnapshot {
  const paidSet = new Set(loan.paidMonths ?? []);
  const isPaidInTargetMonth = paidSet.has(targetMonth);
  const paidDateInTargetMonth = loan.paidDates?.[targetMonth];

  if (isFlexibleDebt(loan)) {
    const schedule = simulateFlexibleSchedule(loan, currentMonth, 120);
    const unpaidRows = schedule.filter((r) => !r.isPaid && monthDiff(currentMonth, r.month) >= 0);
    const lastPaidBeforeOrAtCurrent = [...schedule].reverse().find((r) => r.isPaid);
    const remainingPrincipal = lastPaidBeforeOrAtCurrent
      ? lastPaidBeforeOrAtCurrent.remainingBalanceAfter
      : unpaidRows[0]?.startingBalance ?? (schedule.length === 0 ? 0 : loan.principal);

    const targetRow = schedule.find((r) => r.month === targetMonth);
    const remainingMonths = unpaidRows.length;
    const totalRemainingInterest = unpaidRows.reduce((sum, r) => sum + r.interestPart, 0);
    const totalPaidSoFar = schedule
      .filter((r) => r.isPaid)
      .reduce((sum, r) => sum + r.payment, 0);

    return {
      loan,
      remainingMonths,
      remainingPrincipal,
      totalRemainingInterest,
      totalPaidSoFar,
      currentMonthPayment: targetRow?.payment ?? 0,
      currentMonthPrincipal: targetRow?.principalPart ?? 0,
      currentMonthInterest: targetRow?.interestPart ?? 0,
      currentMonthMinPayment: targetRow?.minPaymentDue ?? 0,
      isPaidInTargetMonth,
      paidDateInTargetMonth,
      isPaidOff: remainingPrincipal <= 0.5,
    };
  }

  // Installment loan
  const paidMonthsCount = (loan.paidMonths ?? []).length;
  const totalCompleted = Math.min(
    loan.termMonths,
    Math.max(0, Math.round(loan.paidInstallments)) + paidMonthsCount
  );
  const remainingMonths = Math.max(0, loan.termMonths - totalCompleted);

  const balanceDetail =
    totalCompleted === 0
      ? { remainingBalanceAfter: loan.principal }
      : calculateInstallment(loan, totalCompleted);

  let totalPaidSoFar = 0;
  for (let i = 1; i <= totalCompleted; i++) {
    totalPaidSoFar += calculateInstallment(loan, i).payment;
  }

  let totalRemainingInterest = 0;
  for (let i = totalCompleted + 1; i <= loan.termMonths; i++) {
    totalRemainingInterest += calculateInstallment(loan, i).interestPart;
  }

  const targetInstallment = getInstallmentIndexForMonth(loan, targetMonth, currentMonth);
  const isActiveInTarget = targetInstallment >= 1 && targetInstallment <= loan.termMonths;
  const currentDetail = isActiveInTarget
    ? calculateInstallment(loan, targetInstallment)
    : { payment: 0, principalPart: 0, interestPart: 0 };

  return {
    loan,
    remainingMonths,
    remainingPrincipal: balanceDetail.remainingBalanceAfter,
    totalRemainingInterest,
    totalPaidSoFar,
    currentMonthPayment: currentDetail.payment,
    currentMonthPrincipal: currentDetail.principalPart,
    currentMonthInterest: currentDetail.interestPart,
    isPaidInTargetMonth,
    paidDateInTargetMonth,
    isPaidOff: remainingMonths === 0,
  };
}

export function getMonthCashflow(
  state: FinanceState,
  targetMonth: string,
  currentMonth: string
): MonthCashflow {
  const baseSalary = state.salaryOverrides[targetMonth] ?? state.baseMonthlySalary;

  let sideJobIncome = 0;
  let bonusIncome = 0;

  for (const item of state.extraIncomes) {
    if (item.category === 'side_job') {
      const applies =
        item.month === targetMonth ||
        (Boolean(item.recurringMonthly) && monthDiff(item.month, targetMonth) >= 0);
      if (applies) {
        sideJobIncome += item.amount;
      }
    } else if (item.month === targetMonth) {
      bonusIncome += item.amount;
    }
  }

  const totalIncome = baseSalary + sideJobIncome + bonusIncome;

  let totalLoanPayment = 0;
  let totalLoanPrincipal = 0;
  let totalLoanInterest = 0;
  let remainingDebtAfterMonth = 0;
  let activeLoanCount = 0;

  for (const loan of state.loans) {
    if (isDeferredLoan(loan)) {
      continue;
    }
    if (isFlexibleDebt(loan)) {
      const schedule = simulateFlexibleSchedule(loan, currentMonth, 60);
      const row = schedule.find((r) => r.month === targetMonth);
      if (row) {
        totalLoanPayment += row.payment;
        totalLoanPrincipal += Math.max(0, row.principalPart);
        totalLoanInterest += row.interestPart;
        remainingDebtAfterMonth += row.remainingBalanceAfter;
        activeLoanCount += 1;
      }
      continue;
    }

    const installmentIdx = getInstallmentIndexForMonth(loan, targetMonth, currentMonth);
    if (installmentIdx >= 1 && installmentIdx <= loan.termMonths) {
      const detail = calculateInstallment(loan, installmentIdx);
      totalLoanPayment += detail.payment;
      totalLoanPrincipal += detail.principalPart;
      totalLoanInterest += detail.interestPart;
      remainingDebtAfterMonth += detail.remainingBalanceAfter;
      activeLoanCount += 1;
    } else if (installmentIdx < 1 && monthDiff(currentMonth, targetMonth) < 0) {
      remainingDebtAfterMonth += loan.principal;
    }
  }

  return {
    month: targetMonth,
    label: formatMonthLabel(targetMonth),
    baseSalary,
    sideJobIncome,
    bonusIncome,
    totalIncome,
    totalLoanPayment,
    totalLoanPrincipal,
    totalLoanInterest,
    netBalance: totalIncome - totalLoanPayment,
    remainingDebtAfterMonth,
    activeLoanCount,
  };
}

export function getTwelveMonthCashflows(
  state: FinanceState,
  anchorMonth: string
): MonthCashflow[] {
  const rows: MonthCashflow[] = [];
  for (let i = 0; i < 12; i++) {
    const m = addMonths(anchorMonth, i);
    rows.push(getMonthCashflow(state, m, anchorMonth));
  }
  return rows;
}

export function getAggregateLoanTotals(
  loans: Loan[],
  targetMonth: string = getCurrentMonthKey(),
  currentMonth: string = targetMonth
) {
  let totalOriginalPrincipal = 0;
  let totalRemainingPrincipal = 0;
  let totalCurrentMonthPayment = 0;
  let totalCurrentMonthUnpaid = 0;
  let totalCurrentMonthInterest = 0;
  let totalRemainingInterest = 0;
  let totalPaidSoFar = 0;
  let maxRemainingMonths = 0;
  let activeLoans = 0;
  let dueCountInTargetMonth = 0;
  let paidCountInTargetMonth = 0;

  for (const loan of loans) {
    if (isDeferredLoan(loan)) {
      continue;
    }
    const snap = getLoanSnapshot(loan, targetMonth, currentMonth);
    totalOriginalPrincipal += loan.principal;
    totalRemainingPrincipal += snap.remainingPrincipal;
    totalCurrentMonthPayment += snap.currentMonthPayment;
    totalCurrentMonthInterest += snap.currentMonthInterest;
    totalRemainingInterest += snap.totalRemainingInterest;
    totalPaidSoFar += snap.totalPaidSoFar;
    if (snap.currentMonthPayment > 0) {
      dueCountInTargetMonth += 1;
      if (snap.isPaidInTargetMonth) {
        paidCountInTargetMonth += 1;
      } else {
        totalCurrentMonthUnpaid += snap.currentMonthPayment;
      }
    }
    if (snap.remainingMonths > maxRemainingMonths) {
      maxRemainingMonths = snap.remainingMonths;
    }
    if (!snap.isPaidOff) {
      activeLoans += 1;
    }
  }

  return {
    totalOriginalPrincipal,
    totalRemainingPrincipal,
    totalCurrentMonthPayment,
    totalCurrentMonthUnpaid,
    totalCurrentMonthInterest,
    totalRemainingInterest,
    totalPaidSoFar,
    maxRemainingMonths,
    activeLoans,
    dueCountInTargetMonth,
    paidCountInTargetMonth,
  };
}

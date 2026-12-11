import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonths,
  calculateInstallment,
  formatDateVN,
  getAggregateLoanTotals,
  getDefaultDateForMonth,
  getDeferredAggregateTotals,
  getDeferredLoanSnapshot,
  getLoanSnapshot,
  getMonthCashflow,
  getTwelveMonthCashflows,
  monthDiff,
  simulateFlexibleSchedule,
} from './finance';
import type { FinanceState, Loan } from '../types/finance';

test('monthDiff and addMonths handle year boundaries accurately', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(monthDiff('2026-11', '2027-02'), 3);
});

test('getDefaultDateForMonth clamps dueDay to valid days in month and formats VN date', () => {
  assert.equal(getDefaultDateForMonth('2026-12', 10), '2026-12-10');
  assert.equal(getDefaultDateForMonth('2027-02', 31), '2027-02-28');
  assert.equal(formatDateVN('2026-12-21'), '21/12/2026');
});

test('flat loan calculates fixed monthly principal and interest', () => {
  const flatLoan: Loan = {
    id: 'l1',
    kind: 'installment',
    name: 'Vay mua xe',
    lender: 'Ngân hàng A',
    principal: 12_000_000,
    annualRate: 12,
    termMonths: 12,
    paidInstallments: 2,
    paidMonths: [],
    method: 'flat',
  };

  const inst3 = calculateInstallment(flatLoan, 3);
  assert.equal(Math.round(inst3.principalPart), 1_000_000);
  assert.equal(Math.round(inst3.interestPart), 120_000);
  assert.equal(Math.round(inst3.payment), 1_120_000);
  assert.equal(Math.round(inst3.remainingBalanceAfter), 9_000_000);

  const snap = getLoanSnapshot(flatLoan, '2026-12', '2026-12');
  assert.equal(snap.remainingMonths, 10);
  assert.equal(Math.round(snap.remainingPrincipal), 10_000_000);
  assert.equal(Math.round(snap.currentMonthPayment), 1_120_000);
  assert.equal(snap.isPaidInTargetMonth, false);
});

test('marking paidMonths with paidDates preserves exact paid date and reduces remaining balance', () => {
  const loan: Loan = {
    id: 'l-paid',
    kind: 'installment',
    name: 'Vay mua xe',
    lender: 'VIB',
    principal: 12_000_000,
    annualRate: 12,
    termMonths: 12,
    paidInstallments: 2,
    dueDay: 10,
    paidMonths: ['2026-12'],
    paidDates: { '2026-12': '2026-12-10' },
    method: 'flat',
  };

  const snapDec = getLoanSnapshot(loan, '2026-12', '2026-12');
  assert.equal(snapDec.isPaidInTargetMonth, true);
  assert.equal(snapDec.paidDateInTargetMonth, '2026-12-10');
  assert.equal(snapDec.remainingMonths, 9);
  assert.equal(Math.round(snapDec.remainingPrincipal), 9_000_000);

  const snapJan = getLoanSnapshot(loan, '2027-01', '2026-12');
  assert.equal(snapJan.isPaidInTargetMonth, false);
});

test('personal loan from friends/family supports 0% interest and flexible monthly payments', () => {
  const personalLoan: Loan = {
    id: 'p-1',
    kind: 'personal',
    name: 'Mượn tiền sửa xe',
    lender: 'Anh Minh',
    principal: 10_000_000,
    annualRate: 0,
    termMonths: 0,
    paidInstallments: 0,
    dueDay: 21,
    paidMonths: ['2026-12'],
    paidDates: { '2026-12': '2026-12-21' },
    method: 'reducing',
    plannedMonthlyPayment: 2_000_000,
    customMonthlyPayments: { '2026-12': 3_000_000 },
  };

  const snapDec = getLoanSnapshot(personalLoan, '2026-12', '2026-12');
  assert.equal(snapDec.currentMonthInterest, 0);
  assert.equal(snapDec.currentMonthPayment, 3_000_000);
  assert.equal(snapDec.remainingPrincipal, 7_000_000);
  assert.equal(snapDec.paidDateInTargetMonth, '2026-12-21');
  // 7M remaining at 2M/month -> 4 months (2M, 2M, 2M, 1M)
  assert.equal(snapDec.remainingMonths, 4);
});

test('credit card revolving debt reduces interest each month and reflects custom higher/min payments', () => {
  const card: Loan = {
    id: 'cc-1',
    kind: 'credit_card',
    name: 'Thẻ tín dụng VPBank',
    lender: 'VPBank',
    principal: 20_000_000,
    annualRate: 24,
    termMonths: 0,
    paidInstallments: 0,
    paidMonths: [],
    method: 'reducing',
    minPaymentPct: 5,
    minPaymentFloor: 500_000,
    plannedMonthlyPayment: 3_000_000,
    customMonthlyPayments: {
      '2026-12': 1_000_000,
      '2027-01': 8_000_000,
    },
  };

  const schedule = simulateFlexibleSchedule(card, '2026-12', 24);
  assert.equal(Math.round(schedule[0].interestPart), 400_000);
  assert.equal(Math.round(schedule[0].payment), 1_000_000);
  assert.equal(Math.round(schedule[0].remainingBalanceAfter), 19_400_000);
  assert.equal(Math.round(schedule[1].interestPart), 388_000);
  assert.equal(Math.round(schedule[1].payment), 8_000_000);
  assert.equal(Math.round(schedule[1].remainingBalanceAfter), 11_788_000);
  assert.ok(schedule[2].interestPart < 240_000);
});

test('cashflow combines salary, recurring side job, Tet bonus and computes surplus/shortfall', () => {
  const state: FinanceState = {
    version: 3,
    baseMonthlySalary: 15_000_000,
    salaryOverrides: { '2027-01': 16_000_000 },
    loans: [
      {
        id: 'l1',
        kind: 'installment',
        name: 'Trả góp',
        lender: 'Bank',
        principal: 20_000_000,
        annualRate: 12,
        termMonths: 10,
        paidInstallments: 0,
        paidMonths: [],
        method: 'flat',
      },
    ],
    extraIncomes: [
      {
        id: 'e1',
        title: 'Làm thêm cuối tuần',
        category: 'side_job',
        amount: 3_000_000,
        month: '2026-12',
        recurringMonthly: true,
      },
      {
        id: 'e2',
        title: 'Thưởng Tết',
        category: 'tet_bonus',
        amount: 12_000_000,
        month: '2027-01',
      },
    ],
    updatedAt: '2026-12-10T00:00:00.000Z',
  };

  const dec = getMonthCashflow(state, '2026-12', '2026-12');
  assert.equal(dec.totalIncome, 18_000_000);
  assert.equal(Math.round(dec.totalLoanPayment), 2_200_000);
  assert.equal(Math.round(dec.netBalance), 15_800_000);

  const jan = getMonthCashflow(state, '2027-01', '2026-12');
  assert.equal(jan.baseSalary, 16_000_000);
  assert.equal(jan.sideJobIncome, 3_000_000);
  assert.equal(jan.bonusIncome, 12_000_000);
  assert.equal(jan.totalIncome, 31_000_000);

  const timeline = getTwelveMonthCashflows(state, '2026-12');
  assert.equal(timeline.length, 12);
  assert.equal(timeline[10].totalLoanPayment, 0);

  const totals = getAggregateLoanTotals(state.loans, '2026-12', '2026-12');
  assert.equal(totals.totalOriginalPrincipal, 20_000_000);
  assert.equal(totals.maxRemainingMonths, 10);
  assert.equal(totals.dueCountInTargetMonth, 1);
  assert.equal(totals.paidCountInTargetMonth, 0);
  assert.equal(Math.round(totals.totalCurrentMonthUnpaid), 2_200_000);

  const paidLoans: Loan[] = [
    { ...state.loans[0], paidMonths: ['2026-12'], paidDates: { '2026-12': '2026-12-10' } },
  ];
  const paidTotals = getAggregateLoanTotals(paidLoans, '2026-12', '2026-12');
  assert.equal(paidTotals.dueCountInTargetMonth, 1);
  assert.equal(paidTotals.paidCountInTargetMonth, 1);
  assert.equal(paidTotals.totalCurrentMonthUnpaid, 0);
});

test('personal_deferred accrues monthly interest, supports paying interest after 20 months & rolling 12 more months, and does not deduct from monthly salary', () => {
  const deferredLoan: Loan = {
    id: 'def-1',
    kind: 'personal_deferred',
    name: 'Mượn vốn làm ăn',
    lender: 'Chú Tư',
    principal: 50_000_000,
    annualRate: 9, // 0.75%/month = 375_000/month
    termMonths: 20,
    paidInstallments: 0,
    paidMonths: [],
    startMonth: '2025-04',
    compounding: 'simple',
    deferredPayments: [],
    method: 'reducing',
  };

  // At 2026-12 (20 months elapsed): accrued interest = 20 * 375_000 = 7_500_000
  const beforePay = getDeferredLoanSnapshot(deferredLoan, '2026-12');
  assert.equal(beforePay.monthsElapsed, 20);
  assert.equal(Math.round(beforePay.accruedInterest), 7_500_000);
  assert.equal(Math.round(beforePay.remainingPrincipal), 50_000_000);
  assert.equal(Math.round(beforePay.totalPayoffNeeded), 57_500_000);

  // Pay interest at month 20, then hold principal 12 more months until 2027-12
  const afterInterestPay: Loan = {
    ...deferredLoan,
    termMonths: 32,
    deferredPayments: [
      { id: 'p1', date: '2026-12-20', amount: 7_500_000, note: 'Trả lãi 20 tháng' },
    ],
  };

  const atDec2026 = getDeferredLoanSnapshot(afterInterestPay, '2026-12');
  assert.equal(Math.round(atDec2026.accruedInterest), 0);
  assert.equal(Math.round(atDec2026.remainingPrincipal), 50_000_000);
  assert.equal(Math.round(atDec2026.totalPaidSoFar), 7_500_000);

  // 12 months later (2027-12): 12 * 375_000 = 4_500_000 new interest accrued on 50M
  const atDec2027 = getDeferredLoanSnapshot(afterInterestPay, '2027-12');
  assert.equal(atDec2027.monthsElapsed, 32);
  assert.equal(Math.round(atDec2027.accruedInterest), 4_500_000);
  assert.equal(Math.round(atDec2027.remainingPrincipal), 50_000_000);

  // Second partial payment reduces interest + part of principal
  const afterTwoPays: Loan = {
    ...afterInterestPay,
    deferredPayments: [
      ...afterInterestPay.deferredPayments!,
      { id: 'p2', date: '2027-12-20', amount: 24_500_000, note: 'Trả lãi + 20tr gốc' },
    ],
  };
  const afterP2 = getDeferredLoanSnapshot(afterTwoPays, '2027-12');
  assert.equal(Math.round(afterP2.accruedInterest), 0);
  assert.equal(Math.round(afterP2.remainingPrincipal), 30_000_000);

  // Must NOT be deducted from monthly salary cashflow or monthly aggregates
  const state: FinanceState = {
    version: 3,
    baseMonthlySalary: 20_000_000,
    salaryOverrides: {},
    loans: [deferredLoan],
    extraIncomes: [],
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
  const cashflow = getMonthCashflow(state, '2026-12', '2026-12');
  assert.equal(cashflow.totalLoanPayment, 0);
  assert.equal(cashflow.netBalance, 20_000_000);

  const monthlyAgg = getAggregateLoanTotals(state.loans, '2026-12', '2026-12');
  assert.equal(monthlyAgg.totalRemainingPrincipal, 0);
  assert.equal(monthlyAgg.totalCurrentMonthPayment, 0);

  const deferredAgg = getDeferredAggregateTotals(state.loans, '2026-12');
  assert.equal(deferredAgg.deferredCount, 1);
  assert.equal(Math.round(deferredAgg.totalAccruedInterest), 7_500_000);

  // Payment recorded with a date after targetMonth still shows in Đã trả & deducts accrued interest immediately
  const futureDatePaid: Loan = {
    ...deferredLoan,
    deferredPayments: [
      { id: 'pf1', date: '2027-07-20', amount: 7_500_000, note: 'Trả lãi 20 tháng' },
    ],
  };
  const snapWithFutureDate = getDeferredLoanSnapshot(futureDatePaid, '2026-12');
  assert.equal(Math.round(snapWithFutureDate.totalPaidSoFar), 7_500_000);
  assert.equal(Math.round(snapWithFutureDate.accruedInterest), 0);
  assert.equal(Math.round(snapWithFutureDate.totalPayoffNeeded), 50_000_000);

  // Paying half of principal + all interest recalculates next month's interest on the remaining half
  const halfPaid: Loan = {
    ...deferredLoan,
    deferredPayments: [
      { id: 'ph1', date: '2026-12-20', amount: 32_500_000, note: 'Trả lãi + nửa gốc' },
    ],
  };
  const halfSnap = getDeferredLoanSnapshot(halfPaid, '2026-12');
  assert.equal(Math.round(halfSnap.remainingPrincipal), 25_000_000);
  assert.equal(Math.round(halfSnap.accruedInterest), 0);
  assert.equal(Math.round(halfSnap.monthlyInterestEstimate), 187_500);
  const nextMonthHalfSnap = getDeferredLoanSnapshot(halfPaid, '2027-01');
  assert.equal(Math.round(nextMonthHalfSnap.accruedInterest), 187_500);
});

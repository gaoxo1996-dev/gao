import type { FinanceState, Loan, LoanKind } from '../types/finance';
import { addMonths, getCurrentMonthKey } from './finance';

export const STORAGE_KEY = 'so_no_luong_state_v1';

export function createSeedState(anchorMonth: string = getCurrentMonthKey()): FinanceState {
  const nextMonth = addMonths(anchorMonth, 1);
  return {
    version: 3,
    baseMonthlySalary: 18_000_000,
    salaryOverrides: {},
    loans: [
      {
        id: 'loan-seed-1',
        kind: 'installment',
        name: 'Vay mua xe máy',
        lender: 'Ngân hàng VIB',
        principal: 45_000_000,
        annualRate: 10.5,
        termMonths: 24,
        paidInstallments: 6,
        dueDay: 10,
        paidMonths: [],
        paidDates: {},
        method: 'reducing',
        note: 'Đóng tiền ngày 10 hàng tháng',
      },
      {
        id: 'loan-seed-cc-1',
        kind: 'credit_card',
        name: 'Thẻ tín dụng VPBank',
        lender: 'VPBank',
        principal: 18_000_000,
        annualRate: 28,
        termMonths: 0,
        paidInstallments: 0,
        dueDay: 21,
        paidMonths: [],
        paidDates: {},
        method: 'reducing',
        minPaymentPct: 5,
        minPaymentFloor: 500_000,
        plannedMonthlyPayment: 2_500_000,
        customMonthlyPayments: {},
        note: 'Hạn thanh toán ngày 21, trả linh hoạt',
      },
      {
        id: 'loan-seed-personal-1',
        kind: 'personal',
        name: 'Mượn tiền xoay vốn',
        lender: 'Anh Minh (Gia đình)',
        principal: 10_000_000,
        annualRate: 0,
        termMonths: 0,
        paidInstallments: 0,
        dueDay: 25,
        paidMonths: [],
        paidDates: {},
        method: 'reducing',
        plannedMonthlyPayment: 2_000_000,
        customMonthlyPayments: {},
        note: 'Không lãi, gửi lại dần cuối tháng',
      },
      {
        id: 'loan-seed-deferred-1',
        kind: 'personal_deferred',
        name: 'Mượn vốn làm ăn (Gộp lãi)',
        lender: 'Chú Tư (Gia đình)',
        principal: 50_000_000,
        annualRate: 8,
        termMonths: 20,
        paidInstallments: 0,
        paidMonths: [],
        startMonth: addMonths(anchorMonth, -20),
        compounding: 'simple',
        deferredPayments: [],
        method: 'reducing',
        note: 'Gộp lãi hàng tháng, trả theo đợt, không trừ vào lương tháng',
      },
    ],
    extraIncomes: [
      {
        id: 'inc-seed-1',
        title: 'Thiết kế / Làm thêm cuối tuần',
        category: 'side_job',
        amount: 3_500_000,
        month: anchorMonth,
        recurringMonthly: true,
        note: 'Thu nhập ngoài giờ đều đặn',
      },
      {
        id: 'inc-seed-2',
        title: 'Thưởng Tết dự kiến',
        category: 'tet_bonus',
        amount: 15_000_000,
        month: nextMonth,
        note: 'Thưởng cuối năm',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyState(): FinanceState {
  return {
    version: 3,
    baseMonthlySalary: 0,
    salaryOverrides: {},
    loans: [],
    extraIncomes: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeKind(kind: unknown): LoanKind {
  if (kind === 'credit_card') return 'credit_card';
  if (kind === 'personal') return 'personal';
  if (kind === 'personal_deferred') return 'personal_deferred';
  return 'installment';
}

function normalizeLoan(raw: Partial<Loan> & { id: string; name: string }): Loan {
  const kind = normalizeKind(raw.kind);
  return {
    id: raw.id,
    kind,
    name: raw.name,
    lender: raw.lender ?? '',
    principal: Math.max(0, Number(raw.principal) || 0),
    annualRate: Math.max(0, Number(raw.annualRate) || 0),
    termMonths: Math.max(0, Math.round(Number(raw.termMonths) || 0)),
    paidInstallments: Math.max(0, Math.round(Number(raw.paidInstallments) || 0)),
    dueDay: raw.dueDay ? Math.min(31, Math.max(1, Math.round(raw.dueDay))) : undefined,
    paidMonths: Array.isArray(raw.paidMonths) ? raw.paidMonths : [],
    paidDates: raw.paidDates ?? {},
    method: raw.method ?? 'reducing',
    minPaymentPct: raw.minPaymentPct ?? 5,
    minPaymentFloor: raw.minPaymentFloor ?? 500_000,
    plannedMonthlyPayment: raw.plannedMonthlyPayment ?? 2_000_000,
    customMonthlyPayments: raw.customMonthlyPayments ?? {},
    startMonth: raw.startMonth,
    compounding: raw.compounding === 'compound' ? 'compound' : 'simple',
    deferredPayments: Array.isArray(raw.deferredPayments) ? raw.deferredPayments : [],
    note: raw.note,
  };
}

export function isValidFinanceState(data: unknown): data is FinanceState {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (typeof obj.baseMonthlySalary !== 'number' || !Number.isFinite(obj.baseMonthlySalary)) {
    return false;
  }
  if (!Array.isArray(obj.loans) || !Array.isArray(obj.extraIncomes)) {
    return false;
  }
  return true;
}

export function loadLocalFinanceState(): FinanceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveLocalFinanceState(seed);
      return seed;
    }
    const parsed: unknown = JSON.parse(raw);
    if (isValidFinanceState(parsed)) {
      return {
        version: parsed.version ?? 3,
        baseMonthlySalary: Math.max(0, parsed.baseMonthlySalary),
        salaryOverrides: parsed.salaryOverrides ?? {},
        loans: parsed.loans.map((l) => normalizeLoan(l)),
        extraIncomes: parsed.extraIncomes,
        updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      };
    }
  } catch {
    // Fallback to seed if storage is corrupted
  }
  const seed = createSeedState();
  saveLocalFinanceState(seed);
  return seed;
}

export function saveLocalFinanceState(state: FinanceState): FinanceState {
  const stamped: FinanceState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
  } catch {
    // Ignore quota errors in restricted modes
  }
  return stamped;
}

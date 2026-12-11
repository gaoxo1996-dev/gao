import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  HardDrive,
  LayoutDashboard,
  Landmark,
  Plus,
  Wallet,
} from 'lucide-react';
import { BackupSection } from './components/BackupSection';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DeferredLoansSection } from './components/DeferredLoansSection';
import { FinanceCharts } from './components/FinanceCharts';
import { IncomeSection } from './components/IncomeSection';
import { LoanFormModal } from './components/LoanFormModal';
import { LoansSection } from './components/LoansSection';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import type {
  DeferredPaymentEntry,
  ExtraIncomeItem,
  FinanceState,
  Loan,
  LoanKind,
} from './types/finance';
import {
  addMonths,
  formatCompactVND,
  formatMonthFull,
  formatVND,
  getAggregateLoanTotals,
  getCurrentMonthKey,
  getDeferredAggregateTotals,
  getDeferredLoanSnapshot,
  getMonthCashflow,
  isDeferredLoan,
} from './utils/finance';
import {
  createEmptyState,
  createSeedState,
  loadLocalFinanceState,
  saveLocalFinanceState,
} from './utils/storage';

type TabKey = 'overview' | 'loans' | 'income' | 'backup';

const NAV_ITEMS: { key: TabKey; label: string; mobileLabel: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'overview', label: 'Tổng quan', mobileLabel: 'Tổng quan', icon: LayoutDashboard },
  { key: 'loans', label: 'Khoản vay', mobileLabel: 'Khoản vay', icon: Landmark },
  { key: 'income', label: 'Lương & Thưởng', mobileLabel: 'Thu nhập', icon: Wallet },
  { key: 'backup', label: 'Sao lưu', mobileLabel: 'Sao lưu', icon: HardDrive },
];

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadLocalFinanceState());
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const currentMonth = useMemo(() => getCurrentMonthKey(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [loanModalDefaultKind, setLoanModalDefaultKind] = useState<LoanKind>('installment');
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [loanToDelete, setLoanToDelete] = useState<Loan | null>(null);
  const [incomeToDelete, setIncomeToDelete] = useState<ExtraIncomeItem | null>(null);

  const commitState = (updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => {
      const next = updater(prev);
      return saveLocalFinanceState(next);
    });
  };

  const handleSaveLoan = (loan: Loan) => {
    commitState((prev) => {
      const exists = prev.loans.some((l) => l.id === loan.id);
      return {
        ...prev,
        loans: exists
          ? prev.loans.map((l) => (l.id === loan.id ? loan : l))
          : [loan, ...prev.loans],
      };
    });
  };

  const handleConfirmDeleteLoan = () => {
    if (!loanToDelete) return;
    const id = loanToDelete.id;
    setLoanToDelete(null);
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
    }));
  };

  const handleMarkMonthPaid = (loanId: string, month: string, paidDate: string) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        const paidMonths = l.paidMonths ?? [];
        const nextDates = { ...(l.paidDates ?? {}), [month]: paidDate };
        if (paidMonths.includes(month)) {
          return { ...l, paidDates: nextDates };
        }
        return {
          ...l,
          paidMonths: [...paidMonths, month].sort(),
          paidDates: nextDates,
        };
      }),
    }));
  };

  const handleUpdatePaidDate = (loanId: string, month: string, paidDate: string) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        return {
          ...l,
          paidDates: { ...(l.paidDates ?? {}), [month]: paidDate },
        };
      }),
    }));
  };

  const handleUpdateFlexiblePayment = (
    loanId: string,
    month: string,
    amount: number | undefined
  ) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => {
        if (l.id !== loanId) return l;
        const nextCustom = { ...(l.customMonthlyPayments ?? {}) };
        if (amount === undefined) {
          delete nextCustom[month];
        } else {
          nextCustom[month] = amount;
        }
        return {
          ...l,
          customMonthlyPayments: nextCustom,
        };
      }),
    }));
  };

  const handleAddDeferredPayment = (
    loanId: string,
    entry: DeferredPaymentEntry,
    extendMonths?: number
  ) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              deferredPayments: [...(l.deferredPayments ?? []), entry],
              termMonths: extendMonths
                ? Math.max(1, (l.termMonths || 0) + extendMonths)
                : l.termMonths,
            }
          : l
      ),
    }));
  };

  const handleDeleteDeferredPayment = (loanId: string, paymentId: string) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              deferredPayments: (l.deferredPayments ?? []).filter((p) => p.id !== paymentId),
            }
          : l
      ),
    }));
  };

  const handleExtendDeferredTerm = (loanId: string, extraMonths: number) => {
    commitState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId
          ? { ...l, termMonths: Math.max(1, (l.termMonths || 0) + extraMonths) }
          : l
      ),
    }));
  };

  const handleChangeBaseSalary = (amount: number) => {
    commitState((prev) => ({
      ...prev,
      baseMonthlySalary: amount,
    }));
  };

  const handleChangeMonthSalaryOverride = (month: string, amount: number | undefined) => {
    commitState((prev) => {
      const nextOverrides = { ...prev.salaryOverrides };
      if (amount === undefined) {
        delete nextOverrides[month];
      } else {
        nextOverrides[month] = amount;
      }
      return {
        ...prev,
        salaryOverrides: nextOverrides,
      };
    });
  };

  const handleAddExtraIncome = (item: ExtraIncomeItem) => {
    commitState((prev) => ({
      ...prev,
      extraIncomes: [item, ...prev.extraIncomes],
    }));
  };

  const handleConfirmDeleteIncome = () => {
    if (!incomeToDelete) return;
    const id = incomeToDelete.id;
    setIncomeToDelete(null);
    commitState((prev) => ({
      ...prev,
      extraIncomes: prev.extraIncomes.filter((i) => i.id !== id),
    }));
  };

  const selectedCashflow = useMemo(
    () => getMonthCashflow(state, selectedMonth, currentMonth),
    [state, selectedMonth, currentMonth]
  );

  const loanTotals = useMemo(
    () => getAggregateLoanTotals(state.loans, selectedMonth, currentMonth),
    [state.loans, selectedMonth, currentMonth]
  );

  const deferredLoans = useMemo(
    () => state.loans.filter(isDeferredLoan),
    [state.loans]
  );

  const deferredTotals = useMemo(
    () => getDeferredAggregateTotals(deferredLoans, selectedMonth),
    [deferredLoans, selectedMonth]
  );

  const deferredSnapshots = useMemo(
    () => deferredLoans.map((l) => getDeferredLoanSnapshot(l, selectedMonth)),
    [deferredLoans, selectedMonth]
  );

  const debtRatioPct =
    selectedCashflow.totalIncome > 0
      ? Math.round((selectedCashflow.totalLoanPayment / selectedCashflow.totalIncome) * 100)
      : selectedCashflow.totalLoanPayment > 0
      ? 100
      : 0;

  return (
    <div className="min-h-screen bg-[#F3F6F2] pb-20 text-[#182820] md:pb-12">
      {/* Top Bar: 3-Zone Contract on Desktop, Compact Bar on Mobile */}
      <header className="sticky top-0 z-30 border-b border-[#DCE4DA] bg-[#FAFBF9]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Single Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-extrabold tracking-tight text-[#1A3528] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#245943]"
          >
            Sổ Nợ &amp; Lương
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav aria-label="Điều hướng chính" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#1E543D] font-semibold'
                      : 'text-[#55685E] hover:text-[#182820]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#245943]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingLoan(null);
                setLoanModalDefaultKind('installment');
                setLoanModalOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#245943] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B4735] whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm khoản vay</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-5 sm:px-6 sm:pt-7">
        {/* Workspace Toolbar: Month Selector & Install / Save Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#182820] sm:text-2xl">
              {activeTab === 'overview'
                ? 'Tổng quan tài chính & Trả nợ'
                : activeTab === 'loans'
                ? 'Quản lý các khoản đã vay'
                : activeTab === 'income'
                ? 'Tiền lương, Làm thêm & Thưởng'
                : 'Lưu cục bộ & Xuất / Nhập file'}
            </h1>
            <p className="mt-0.5 text-xs text-[#55685E]">
              Tự động lưu trên máy · Cập nhật lúc{' '}
              <span className="font-num">
                {new Date(state.updatedAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            {activeTab !== 'backup' && (
              <div className="flex items-center gap-2">
                {selectedMonth !== currentMonth && (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(currentMonth)}
                    className="min-h-[38px] rounded-xl border border-[#C6DEC9] bg-[#EAF4EE] px-3 py-1.5 text-xs font-semibold text-[#1E543D] hover:bg-[#DCECE2] whitespace-nowrap"
                  >
                    Tháng này
                  </button>
                )}
                <div className="inline-flex items-center rounded-xl border border-[#DCE4DA] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => addMonths(m, -1))}
                    aria-label="Tháng trước"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6156] hover:bg-[#F1F5F0]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="font-num min-w-[110px] px-2 text-center text-xs font-semibold text-[#182820] whitespace-nowrap">
                    {formatMonthFull(selectedMonth)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => addMonths(m, 1))}
                    aria-label="Tháng sau"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4D6156] hover:bg-[#F1F5F0]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <>
            {/* 4-Column KPI Summary Strip — Distinct Soft Nature Tones */}
            <section
              aria-label="Tóm tắt số liệu tháng"
              className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
            >
              {/* Card 1: Total Loan & Remaining Principal — Misty River Stone */}
              <div className="rounded-2xl border border-[#D3E2EB] bg-[#EFF5F8] p-3.5 sm:p-5">
                <p className="text-[11px] font-semibold text-[#355B70] sm:text-xs">
                  Dư nợ gốc còn lại
                </p>
                <p className="font-num mt-1 text-base font-bold text-[#182820] sm:mt-1.5 sm:text-2xl">
                  {formatVND(loanTotals.totalRemainingPrincipal)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#4C6878] sm:mt-2 sm:text-xs">
                  Tổng vay:{' '}
                  <span className="font-num font-semibold text-[#284759]">
                    {formatVND(loanTotals.totalOriginalPrincipal)}
                  </span>
                </p>
              </div>

              {/* Card 2: Monthly Loan Obligation — Soft Blossom Clay */}
              <div className="rounded-2xl border border-[#EED5CF] bg-[#FCF3F1] p-3.5 sm:p-5">
                <p className="text-[11px] font-semibold text-[#94483A] sm:text-xs">
                  Phải trả ({formatMonthFull(selectedMonth)})
                </p>
                <p className="font-num mt-1 text-base font-bold text-[#182820] sm:mt-1.5 sm:text-2xl">
                  {formatVND(selectedCashflow.totalLoanPayment)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#7D5048] sm:mt-2 sm:text-xs">
                  {loanTotals.dueCountInTargetMonth > 0 &&
                  loanTotals.totalCurrentMonthUnpaid === 0 ? (
                    <>
                      Lãi:{' '}
                      <span className="font-num font-semibold text-[#B84637]">
                        {formatVND(selectedCashflow.totalLoanInterest)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold text-[#225E44]">Đã đóng đủ tháng này</span>
                    </>
                  ) : loanTotals.paidCountInTargetMonth > 0 ? (
                    <>
                      Còn đóng:{' '}
                      <span className="font-num font-semibold text-[#182820]">
                        {formatVND(loanTotals.totalCurrentMonthUnpaid)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      Lãi:{' '}
                      <span className="font-num font-semibold text-[#B84637]">
                        {formatVND(selectedCashflow.totalLoanInterest)}
                      </span>
                    </>
                  ) : (
                    <>
                      Gốc:{' '}
                      <span className="font-num font-semibold text-[#5E3E37]">
                        {formatVND(selectedCashflow.totalLoanPrincipal)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      Lãi:{' '}
                      <span className="font-num font-semibold text-[#B84637]">
                        {formatVND(selectedCashflow.totalLoanInterest)}
                      </span>
                    </>
                  )}
                </p>
              </div>

              {/* Card 3: Monthly Income — Morning Meadow Sage */}
              <div className="rounded-2xl border border-[#CCE2D4] bg-[#EFF7F2] p-3.5 sm:p-5">
                <p className="text-[11px] font-semibold text-[#266146] sm:text-xs">
                  Thu nhập ({formatMonthFull(selectedMonth)})
                </p>
                <p className="font-num mt-1 text-base font-bold text-[#1D5A3E] sm:mt-1.5 sm:text-2xl">
                  {formatVND(selectedCashflow.totalIncome)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#456B57] sm:mt-2 sm:text-xs">
                  Lương:{' '}
                  <span className="font-num font-semibold text-[#244E3A]">
                    {formatVND(selectedCashflow.baseSalary)}
                  </span>
                  <span aria-hidden="true"> · </span>
                  Thêm:{' '}
                  <span className="font-num font-semibold text-[#244E3A]">
                    {formatVND(selectedCashflow.sideJobIncome + selectedCashflow.bonusIncome)}
                  </span>
                </p>
              </div>

              {/* Card 4: Surplus (Eucalyptus Mint) or Shortfall (Autumn Terracotta) */}
              <div
                className={`rounded-2xl border p-3.5 sm:p-5 ${
                  selectedCashflow.netBalance >= 0
                    ? 'border-[#B4DAC2] bg-[#E2F2E8]'
                    : 'border-[#E8C0B8] bg-[#FCEBE7]'
                }`}
              >
                <p
                  className={`text-[11px] font-semibold sm:text-xs ${
                    selectedCashflow.netBalance >= 0 ? 'text-[#1E593D]' : 'text-[#9B3426]'
                  }`}
                >
                  {selectedCashflow.netBalance >= 0
                    ? 'Dư sau khi trả nợ'
                    : 'Thiếu hụt khi trả nợ'}
                </p>
                <p
                  className={`font-num mt-1 text-base font-bold sm:mt-1.5 sm:text-2xl ${
                    selectedCashflow.netBalance >= 0 ? 'text-[#14472F]' : 'text-[#9B3426]'
                  }`}
                >
                  {selectedCashflow.netBalance >= 0 ? '+' : ''}
                  {formatVND(selectedCashflow.netBalance)}
                </p>
                <p
                  className={`mt-1.5 text-[11px] sm:mt-2 sm:text-xs ${
                    selectedCashflow.netBalance >= 0 ? 'text-[#285E44]' : 'text-[#8D3B30]'
                  }`}
                >
                  Nợ chiếm{' '}
                  <span className="font-num font-semibold">{debtRatioPct}%</span> thu nhập
                </p>
              </div>
            </section>

            {/* Separate Non-Monthly-Deducted Debt Summary — Sunlit Oat & Honey Linen */}
            <section
              aria-label="Nợ mục riêng không trừ vào lương tháng"
              className="rounded-2xl border border-[#E6D6AE] bg-[#FBF6E8] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h2 className="text-sm font-bold text-[#3D2E10]">
                    Nợ mục riêng (Không tính vào trả nợ tháng)
                  </h2>
                  <span className="text-xs font-medium text-[#856222]">
                    Chưa cần trả hàng tháng · {deferredTotals.deferredCount} khoản
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('deferred-loans-section');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      setActiveTab('loans');
                    }
                  }}
                  className="text-xs font-semibold text-[#7A5618] underline decoration-[#C7A45E] underline-offset-2 hover:text-[#573B0D]"
                >
                  Xem &amp; xử lý đợt trả
                </button>
              </div>

              {deferredSnapshots.length === 0 ? (
                <p className="mt-2 text-xs text-[#6B5733]">
                  Chưa có khoản vay người thân gộp lãi nào. Bạn có thể thêm ở mục bên dưới mà không bị trừ vào lương tháng.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#EFE3C4] bg-white/95 p-3">
                    <p className="text-[11px] font-medium text-[#7B653B]">Số tháng đã vay</p>
                    <p className="font-num mt-0.5 text-sm font-bold text-[#182820]">
                      {deferredSnapshots
                        .map((s) => `${s.monthsElapsed}/${s.plannedHoldMonths} th`)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE3C4] bg-white/95 p-3">
                    <p className="text-[11px] font-medium text-[#7B653B]">Đã trả các đợt</p>
                    <p className="font-num mt-0.5 text-sm font-bold text-[#225E44]">
                      {formatVND(deferredTotals.totalPaidSoFar)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE3C4] bg-white/95 p-3">
                    <p className="text-[11px] font-medium text-[#7B653B]">Gốc &amp; Lãi gộp</p>
                    <p className="font-num mt-0.5 text-xs font-semibold text-[#2E3D34]">
                      Gốc {formatCompactVND(deferredTotals.totalRemainingPrincipal)} · Lãi{' '}
                      <span className="text-[#B84637]">
                        {formatCompactVND(deferredTotals.totalAccruedInterest)}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE3C4] bg-white/95 p-3">
                    <p className="text-[11px] font-medium text-[#7B653B]">Tổng còn phải trả</p>
                    <p className="font-num mt-0.5 text-sm font-bold text-[#182820]">
                      {formatVND(deferredTotals.totalPayoffNeeded)}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Circular Donut Charts */}
            <FinanceCharts
              cashflow={selectedCashflow}
              selectedMonth={selectedMonth}
              monthlyRemainingPrincipal={loanTotals.totalRemainingPrincipal}
              monthlyPaidSoFar={loanTotals.totalPaidSoFar}
              deferredPayoffTotal={deferredTotals.totalPayoffNeeded}
              deferredPaidSoFar={deferredTotals.totalPaidSoFar}
            />

            {/* Quick Salary Adjust — Soft Meadow Sage Strip */}
            <div className="rounded-2xl border border-[#CFE3D6] bg-[#F5FAF6] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#1A3528]">
                    Cập nhật nhanh lương hàng tháng
                  </h2>
                  <p className="mt-0.5 text-xs text-[#4C6859]">
                    Nhập lương cứng để xem ngay số tiền dư hoặc thiếu sau khi trả nợ.
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                  <div className="w-full sm:w-52">
                    <label htmlFor="quick-salary-input" className="sr-only">
                      Lương cứng hàng tháng
                    </label>
                    <input
                      id="quick-salary-input"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={500000}
                      value={state.baseMonthlySalary}
                      onChange={(e) =>
                        handleChangeBaseSalary(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="font-num min-h-[44px] w-full rounded-xl border border-[#C6DEC9] bg-white px-3.5 py-2 text-sm font-semibold text-[#182820] focus:border-[#245943] focus:outline-none"
                    />
                  </div>
                  <span className="font-num text-xs font-semibold text-[#1E5A3F] whitespace-nowrap">
                    {formatVND(state.baseMonthlySalary)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('income')}
                    className="min-h-[44px] rounded-xl border border-[#C6DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#1F4E3A] transition-colors hover:bg-[#EAF4EE] whitespace-nowrap"
                  >
                    Thêm làm thêm / Thưởng Tết
                  </button>
                </div>
              </div>
            </div>

            <LoansSection
              loans={state.loans.filter((l) => !isDeferredLoan(l))}
              selectedMonth={selectedMonth}
              currentMonth={currentMonth}
              onAddLoan={() => {
                setEditingLoan(null);
                setLoanModalDefaultKind('installment');
                setLoanModalOpen(true);
              }}
              onEditLoan={(loan) => {
                setEditingLoan(loan);
                setLoanModalOpen(true);
              }}
              onDeleteLoan={setLoanToDelete}
              onMarkMonthPaid={handleMarkMonthPaid}
              onUpdatePaidDate={handleUpdatePaidDate}
              onUpdateFlexiblePayment={handleUpdateFlexiblePayment}
            />

            <DeferredLoansSection
              loans={state.loans.filter(isDeferredLoan)}
              selectedMonth={selectedMonth}
              onAddDeferredLoan={() => {
                setEditingLoan(null);
                setLoanModalDefaultKind('personal_deferred');
                setLoanModalOpen(true);
              }}
              onEditLoan={(loan) => {
                setEditingLoan(loan);
                setLoanModalOpen(true);
              }}
              onDeleteLoan={setLoanToDelete}
              onAddDeferredPayment={handleAddDeferredPayment}
              onDeleteDeferredPayment={handleDeleteDeferredPayment}
              onExtendDeferredTerm={handleExtendDeferredTerm}
            />
          </>
        )}

        {/* LOANS TAB */}
        {activeTab === 'loans' && (
          <>
            <LoansSection
              loans={state.loans.filter((l) => !isDeferredLoan(l))}
              selectedMonth={selectedMonth}
              currentMonth={currentMonth}
              onAddLoan={() => {
                setEditingLoan(null);
                setLoanModalDefaultKind('installment');
                setLoanModalOpen(true);
              }}
              onEditLoan={(loan) => {
                setEditingLoan(loan);
                setLoanModalOpen(true);
              }}
              onDeleteLoan={setLoanToDelete}
              onMarkMonthPaid={handleMarkMonthPaid}
              onUpdatePaidDate={handleUpdatePaidDate}
              onUpdateFlexiblePayment={handleUpdateFlexiblePayment}
            />

            <DeferredLoansSection
              loans={state.loans.filter(isDeferredLoan)}
              selectedMonth={selectedMonth}
              onAddDeferredLoan={() => {
                setEditingLoan(null);
                setLoanModalDefaultKind('personal_deferred');
                setLoanModalOpen(true);
              }}
              onEditLoan={(loan) => {
                setEditingLoan(loan);
                setLoanModalOpen(true);
              }}
              onDeleteLoan={setLoanToDelete}
              onAddDeferredPayment={handleAddDeferredPayment}
              onDeleteDeferredPayment={handleDeleteDeferredPayment}
              onExtendDeferredTerm={handleExtendDeferredTerm}
            />
          </>
        )}

        {/* INCOME TAB */}
        {activeTab === 'income' && (
          <IncomeSection
            selectedMonth={selectedMonth}
            baseMonthlySalary={state.baseMonthlySalary}
            salaryOverride={state.salaryOverrides[selectedMonth]}
            extraIncomes={state.extraIncomes}
            onChangeBaseSalary={handleChangeBaseSalary}
            onChangeMonthSalaryOverride={handleChangeMonthSalaryOverride}
            onAddExtraIncome={handleAddExtraIncome}
            onDeleteExtraIncome={setIncomeToDelete}
          />
        )}

        {/* BACKUP TAB */}
        {activeTab === 'backup' && (
          <BackupSection
            state={state}
            onReplaceState={(next) => setState(saveLocalFinanceState(next))}
            onResetEmpty={() => setState(saveLocalFinanceState(createEmptyState()))}
            onResetSeed={() => setState(saveLocalFinanceState(createSeedState(currentMonth)))}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (<= 60px) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#DCE4DA] bg-[#FAFBF9]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-[60px] grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#245943] font-semibold' : 'text-[#62756B]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />

      <LoanFormModal
        open={loanModalOpen}
        editingLoan={editingLoan}
        defaultKind={loanModalDefaultKind}
        selectedMonth={selectedMonth}
        onClose={() => {
          setLoanModalOpen(false);
          setEditingLoan(null);
        }}
        onSave={handleSaveLoan}
      />

      <ConfirmDialog
        open={Boolean(loanToDelete)}
        title={`Xóa khoản vay '${loanToDelete?.name ?? ''}'?`}
        description="Khoản vay này sẽ bị xóa khỏi sổ nợ trên máy. Bạn có thể xuất file sao lưu JSON trước nếu cần."
        confirmLabel="Xóa khoản vay"
        onConfirm={handleConfirmDeleteLoan}
        onCancel={() => setLoanToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(incomeToDelete)}
        title={`Xóa khoản thu '${incomeToDelete?.title ?? ''}'?`}
        description="Khoản thu nhập hoặc thưởng này sẽ bị xóa khỏi danh sách trên máy."
        confirmLabel="Xóa khoản thu"
        onConfirm={handleConfirmDeleteIncome}
        onCancel={() => setIncomeToDelete(null)}
      />
    </div>
  );
}

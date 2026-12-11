import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Edit3,
  Landmark,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type { Loan } from '../types/finance';
import {
  calculateInstallment,
  formatCompactVND,
  formatDateVN,
  formatMonthFull,
  formatVND,
  getAggregateLoanTotals,
  getDefaultDateForMonth,
  getLoanSnapshot,
  isDeferredLoan,
  isFlexibleDebt,
  LOAN_METHOD_LABELS,
  simulateFlexibleSchedule,
} from '../utils/finance';

interface LoansSectionProps {
  loans: Loan[];
  selectedMonth: string;
  currentMonth: string;
  onAddLoan: () => void;
  onEditLoan: (loan: Loan) => void;
  onDeleteLoan: (loan: Loan) => void;
  onMarkMonthPaid: (loanId: string, month: string, paidDate: string) => void;
  onUpdatePaidDate: (loanId: string, month: string, paidDate: string) => void;
  onUpdateFlexiblePayment: (loanId: string, month: string, amount: number | undefined) => void;
}

type FilterKind = 'all' | 'installment' | 'credit_card' | 'personal';

export const LoansSection: React.FC<LoansSectionProps> = ({
  loans,
  selectedMonth,
  currentMonth,
  onAddLoan,
  onEditLoan,
  onDeleteLoan,
  onMarkMonthPaid,
  onUpdatePaidDate,
  onUpdateFlexiblePayment,
}) => {
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null);
  const [filterKind, setFilterKind] = useState<FilterKind>('all');
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});

  const monthlyLoans = loans.filter((l) => !isDeferredLoan(l));
  const totals = getAggregateLoanTotals(monthlyLoans, selectedMonth, currentMonth);
  const filteredLoans = monthlyLoans.filter((l) =>
    filterKind === 'all' ? true : (l.kind ?? 'installment') === filterKind
  );
  const selectedMonthLabel = formatMonthFull(selectedMonth);

  const getDraftKey = (loanId: string) => `${loanId}__${selectedMonth}`;

  const getSelectedDateValue = (loan: Loan): string => {
    if (loan.paidDates?.[selectedMonth]) {
      return loan.paidDates[selectedMonth];
    }
    const key = getDraftKey(loan.id);
    return draftDates[key] ?? getDefaultDateForMonth(selectedMonth, loan.dueDay);
  };

  return (
    <section
      aria-labelledby="loans-section-heading"
      className="overflow-hidden rounded-2xl border border-[#D4E1E8] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFE9EF] bg-[#F3F8FA] p-5 sm:p-6">
        <div>
          <h2 id="loans-section-heading" className="text-lg font-bold text-[#182820]">
            Khoản vay, Thẻ tín dụng &amp; Mượn ngoài
          </h2>
          <p className="mt-0.5 text-xs text-[#4C6573]">
            Tổng nợ gốc:{' '}
            <span className="font-num font-semibold text-[#2B4654]">
              {formatVND(totals.totalOriginalPrincipal)}
            </span>
            <span aria-hidden="true"> · </span>
            Còn nợ:{' '}
            <span className="font-num font-semibold text-[#182820]">
              {formatVND(totals.totalRemainingPrincipal)}
            </span>
            <span aria-hidden="true"> · </span>
            {totals.dueCountInTargetMonth > 0 && totals.totalCurrentMonthUnpaid === 0 ? (
              <span className="font-semibold text-[#225E44]">
                Đã đóng đủ {selectedMonthLabel}
              </span>
            ) : (
              <>
                Cần đóng {selectedMonthLabel}:{' '}
                <span className="font-num font-semibold text-[#9B3B2D]">
                  {formatVND(totals.totalCurrentMonthUnpaid)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#DCE7EE] bg-white/80 p-1">
            {(
              [
                { key: 'all', label: 'Tất cả' },
                { key: 'installment', label: 'Trả góp' },
                { key: 'credit_card', label: 'Thẻ tín dụng' },
                { key: 'personal', label: 'Bạn bè / Gia đình' },
              ] as { key: FilterKind; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterKind(tab.key)}
                className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterKind === tab.key
                    ? tab.key === 'credit_card'
                      ? 'bg-[#E2F0F7] text-[#1D5D75] font-semibold'
                      : tab.key === 'personal'
                      ? 'bg-[#F3E9DF] text-[#7D4F32] font-semibold'
                      : 'bg-[#E5F2EA] text-[#1D543C] font-semibold'
                    : 'text-[#55685E] hover:text-[#182820]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onAddLoan}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#245943] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1B4735] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm khoản mới</span>
          </button>
        </div>
      </div>

      {filteredLoans.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#2E4036]">
            {loans.length === 0
              ? 'Chưa có khoản vay, thẻ tín dụng hay khoản mượn nào được lưu.'
              : 'Không có mục nào thuộc nhóm đang lọc.'}
          </p>
          <p className="mt-1 text-xs text-[#55685E]">
            Thêm khoản vay ngân hàng, thẻ tín dụng hoặc mượn bạn bè/gia đình để theo dõi ngày đóng và dư nợ còn lại.
          </p>
          <button
            type="button"
            onClick={onAddLoan}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C6DEC9] bg-[#F1F8F3] px-4 py-2 text-sm font-semibold text-[#1E543D] hover:bg-[#E4F2EA]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nhập khoản nợ đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4 bg-[#F9FBF9] p-4 sm:p-5">
          {filteredLoans.map((loan) => {
            const isCreditCard = loan.kind === 'credit_card';
            const isPersonal = loan.kind === 'personal';
            const flexible = isFlexibleDebt(loan);
            const snap = getLoanSnapshot(loan, selectedMonth, currentMonth);
            const isExpanded = expandedScheduleId === loan.id;
            const totalCompleted = (loan.paidInstallments ?? 0) + (loan.paidMonths?.length ?? 0);
            const progressPct = flexible
              ? loan.principal > 0
                ? Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(((loan.principal - snap.remainingPrincipal) / loan.principal) * 100)
                    )
                  )
                : 100
              : Math.min(100, Math.round((totalCompleted / Math.max(1, loan.termMonths)) * 100));

            const flexSchedule = flexible ? simulateFlexibleSchedule(loan, currentMonth, 60) : [];
            const flexMonthRow = flexSchedule.find((r) => r.month === selectedMonth);
            const customValue = loan.customMonthlyPayments?.[selectedMonth];
            const displayPayment = customValue ?? Math.round(snap.currentMonthPayment);
            const fullPayoff = flexMonthRow
              ? Math.round(flexMonthRow.startingBalance + flexMonthRow.interestPart)
              : Math.round(snap.remainingPrincipal + snap.currentMonthInterest);
            const minPayment = flexMonthRow
              ? flexMonthRow.minPaymentDue
              : snap.currentMonthMinPayment ?? 500_000;

            const dateValue = getSelectedDateValue(loan);
            const paidDateDisplay = formatDateVN(snap.paidDateInTargetMonth);

            // Distinct soft nature theme per debt category
            const theme = isCreditCard
              ? {
                  cardBorder: 'border-[#CFE2EC]',
                  headerBg: 'bg-[#F2F8FB]',
                  headerBorder: 'border-[#E0EEF5]',
                  iconWrap: 'bg-[#DFEEF6] text-[#216982]',
                  progressTrack: 'bg-[#E4F0F5]',
                  progressFill: 'bg-[#2B8A9E]',
                  buttonBg: 'bg-[#216982] hover:bg-[#195368]',
                  subPanel: 'border-[#DCEAF2] bg-[#F7FBFD]',
                  accentText: 'text-[#216982]',
                }
              : isPersonal
              ? {
                  cardBorder: 'border-[#E5D7C9]',
                  headerBg: 'bg-[#FAF5EF]',
                  headerBorder: 'border-[#EFE4D8]',
                  iconWrap: 'bg-[#F1E4D7] text-[#8B5A3C]',
                  progressTrack: 'bg-[#F1E7DC]',
                  progressFill: 'bg-[#B37A4C]',
                  buttonBg: 'bg-[#8B5A3C] hover:bg-[#71472E]',
                  subPanel: 'border-[#EBE0D4] bg-[#FCF9F5]',
                  accentText: 'text-[#8B5A3C]',
                }
              : {
                  cardBorder: 'border-[#CFE1D6]',
                  headerBg: 'bg-[#F3F9F5]',
                  headerBorder: 'border-[#E1EEE6]',
                  iconWrap: 'bg-[#E1F1E7] text-[#245943]',
                  progressTrack: 'bg-[#E4F0E8]',
                  progressFill: 'bg-[#2E7D5B]',
                  buttonBg: 'bg-[#245943] hover:bg-[#1B4735]',
                  subPanel: 'border-[#DCEAE1] bg-[#F7FBF8]',
                  accentText: 'text-[#245943]',
                };

            return (
              <article
                key={loan.id}
                className={`overflow-hidden rounded-2xl border bg-white ${theme.cardBorder}`}
              >
                <div
                  className={`flex flex-wrap items-start justify-between gap-4 border-b px-4 py-4 sm:px-5 ${theme.headerBg} ${theme.headerBorder}`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${theme.iconWrap}`}
                    >
                      {isCreditCard ? (
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                      ) : isPersonal ? (
                        <Users className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Landmark className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h3 className="text-base font-bold text-[#182820]">{loan.name}</h3>
                        {loan.lender && (
                          <span className="text-xs font-medium text-[#55685E]">
                            · {loan.lender}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#55685E]">
                        <span className={`font-semibold ${theme.accentText}`}>
                          {isCreditCard
                            ? 'Thẻ tín dụng'
                            : isPersonal
                            ? 'Mượn bạn bè / Gia đình'
                            : LOAN_METHOD_LABELS[loan.method]}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-num">{loan.annualRate}%/năm</span>
                        {loan.dueDay && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-num font-medium text-[#2E4237]">
                              Đóng ngày {loan.dueDay}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            snap.isPaidOff
                              ? 'font-semibold text-[#225E44]'
                              : 'font-semibold text-[#2E4237]'
                          }
                        >
                          {snap.isPaidOff
                            ? 'Đã trả hết dư nợ'
                            : flexible
                            ? `Dự kiến hết sau ${snap.remainingMonths} tháng`
                            : `Còn ${snap.remainingMonths} / ${loan.termMonths} tháng`}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditLoan(loan)}
                      aria-label={`Sửa '${loan.name}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DA] bg-white text-[#4A5E53] transition-colors hover:bg-[#F3F6F2] hover:text-[#182820]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLoan(loan)}
                      aria-label={`Xóa '${loan.name}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DA] bg-white text-[#64786D] transition-colors hover:border-[#EBC4BC] hover:bg-[#FDF2F0] hover:text-[#B84637]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {/* 4 Numeric Metrics */}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <span className="text-xs text-[#55685E]">
                        {isCreditCard
                          ? 'Dư nợ ban đầu'
                          : isPersonal
                          ? 'Tổng tiền mượn'
                          : 'Tổng số tiền vay'}
                      </span>
                      <p className="font-num mt-0.5 text-sm font-semibold text-[#182820]">
                        {formatVND(loan.principal)}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[#55685E]">
                        {flexible
                          ? `Trả trong ${selectedMonthLabel}`
                          : `Phải trả ${selectedMonthLabel}`}
                      </span>
                      <p className="font-num mt-0.5 text-sm font-bold text-[#182820]">
                        {formatVND(snap.currentMonthPayment)}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[#55685E]">Lãi {selectedMonthLabel}</span>
                      <p className="font-num mt-0.5 text-sm font-semibold text-[#B84637]">
                        {formatVND(snap.currentMonthInterest)}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[#55685E]">Dư nợ còn lại</span>
                      <p className="font-num mt-0.5 text-sm font-semibold text-[#182820]">
                        {formatVND(snap.remainingPrincipal)}
                      </p>
                    </div>
                  </div>

                  {/* Flexible Payment Controls for Credit Card & Personal Loan */}
                  {flexible && !snap.isPaidOff && (
                    <div className={`mt-4 rounded-xl border p-3.5 ${theme.subPanel}`}>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="min-w-[200px] flex-1">
                          <div className="flex items-baseline justify-between gap-2 sm:max-w-xs">
                            <label
                              htmlFor={`flex-pay-${loan.id}`}
                              className="block text-xs font-semibold text-[#2E4237]"
                            >
                              {isCreditCard
                                ? `Số tiền bạn trả cho thẻ trong ${selectedMonthLabel}`
                                : `Số tiền bạn gửi trả trong ${selectedMonthLabel}`}
                            </label>
                            <span className={`font-num text-xs font-semibold shrink-0 ${theme.accentText}`}>
                              {formatVND(displayPayment)}
                            </span>
                          </div>
                          <input
                            id={`flex-pay-${loan.id}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={100000}
                            disabled={snap.isPaidInTargetMonth}
                            value={displayPayment}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              onUpdateFlexiblePayment(loan.id, selectedMonth, val);
                            }}
                            className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-sm font-semibold text-[#182820] focus:border-[#245943] focus:outline-none disabled:bg-[#F3F6F2] disabled:text-[#687A70] sm:max-w-xs"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isCreditCard && (
                            <button
                              type="button"
                              disabled={snap.isPaidInTargetMonth}
                              onClick={() =>
                                onUpdateFlexiblePayment(loan.id, selectedMonth, minPayment)
                              }
                              className="min-h-[40px] rounded-xl border border-[#CDE0EB] bg-white px-3 py-1.5 text-xs font-medium text-[#21596E] hover:bg-[#EAF4F9] disabled:opacity-45 whitespace-nowrap"
                            >
                              Tối thiểu ({formatCompactVND(minPayment)})
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={snap.isPaidInTargetMonth}
                            onClick={() =>
                              onUpdateFlexiblePayment(
                                loan.id,
                                selectedMonth,
                                loan.plannedMonthlyPayment ?? minPayment
                              )
                            }
                            className="min-h-[40px] rounded-xl border border-[#DCE4DA] bg-white px-3 py-1.5 text-xs font-medium text-[#34493E] hover:bg-[#F1F5F0] disabled:opacity-45 whitespace-nowrap"
                          >
                            Mức dự kiến
                          </button>
                          <button
                            type="button"
                            disabled={snap.isPaidInTargetMonth}
                            onClick={() =>
                              onUpdateFlexiblePayment(loan.id, selectedMonth, fullPayoff)
                            }
                            className="min-h-[40px] rounded-xl border border-[#DCE4DA] bg-white px-3 py-1.5 text-xs font-medium text-[#34493E] hover:bg-[#F1F5F0] disabled:opacity-45 whitespace-nowrap"
                          >
                            Trả hết ({formatCompactVND(fullPayoff)})
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-[#55685E]">
                      <span>
                        {flexible ? (
                          <>
                            Đã trả được{' '}
                            <strong className="font-num text-[#24382E]">{progressPct}%</strong> dư nợ
                          </>
                        ) : (
                          <>
                            Tiến độ: đã trả{' '}
                            <strong className="font-num text-[#24382E]">
                              {totalCompleted}/{loan.termMonths}
                            </strong>{' '}
                            kỳ
                          </>
                        )}
                      </span>
                      <span className="font-num font-semibold text-[#24382E]">{progressPct}%</span>
                    </div>
                    <div className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${theme.progressTrack}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${theme.progressFill}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Payment Date Picker + Large Monthly Lock Button + Schedule Toggle */}
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <div className="w-full sm:w-auto">
                      <label
                        htmlFor={`paid-date-${loan.id}`}
                        className="flex items-center gap-1.5 text-xs font-semibold text-[#4A5E53]"
                      >
                        <Calendar className="h-3.5 w-3.5 text-[#5F7469]" aria-hidden="true" />
                        <span>Ngày đã trả ({selectedMonthLabel})</span>
                      </label>
                      <input
                        id={`paid-date-${loan.id}`}
                        type="date"
                        value={dateValue}
                        onChange={(e) => {
                          const nextDate = e.target.value;
                          if (snap.isPaidInTargetMonth) {
                            onUpdatePaidDate(loan.id, selectedMonth, nextDate);
                          } else {
                            setDraftDates((prev) => ({
                              ...prev,
                              [getDraftKey(loan.id)]: nextDate,
                            }));
                          }
                        }}
                        className="font-num mt-1 min-h-[46px] w-full rounded-xl border border-[#D4DFD7] bg-white px-3 py-2 text-xs font-medium text-[#182820] focus:border-[#245943] focus:outline-none sm:w-40"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={snap.isPaidInTargetMonth || snap.isPaidOff}
                      onClick={() => onMarkMonthPaid(loan.id, selectedMonth, dateValue)}
                      className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                        snap.isPaidInTargetMonth || snap.isPaidOff
                          ? 'cursor-not-allowed border border-[#DCE4DA] bg-[#EFF4EF] text-[#5B7065]'
                          : `${theme.buttonBg} text-white`
                      }`}
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {snap.isPaidInTargetMonth
                          ? paidDateDisplay
                            ? `Đã trả xong ${selectedMonthLabel} (${paidDateDisplay})`
                            : `Đã trả xong ${selectedMonthLabel}`
                          : snap.isPaidOff
                          ? 'Đã tất toán hết'
                          : `Đã trả ${selectedMonthLabel} (${formatCompactVND(snap.currentMonthPayment)})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedScheduleId(isExpanded ? null : loan.id)}
                      className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-[#D4DFD7] bg-white px-4 py-2 text-xs font-semibold text-[#34493E] hover:bg-[#F3F6F2] whitespace-nowrap"
                    >
                      <span>Lịch trả</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Expandable Schedule Table */}
                  {isExpanded && (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCE4DA]">
                      {flexible ? (
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#DCE4DA] bg-[#F4F7F3] text-[#4A5E53]">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">Tháng</th>
                              {isCreditCard && (
                                <th className="px-3 py-2.5 text-right font-semibold">Tối thiểu</th>
                              )}
                              <th className="px-3 py-2.5 text-right font-semibold">Tiền trả</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Lãi giảm dần</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Dư nợ cuối kỳ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAF0E8]">
                            {flexSchedule.map((row) => {
                              const isSelected = row.month === selectedMonth;
                              return (
                                <tr
                                  key={row.month}
                                  className={
                                    isSelected
                                      ? 'bg-[#EAF4EE]/70 font-medium text-[#182820]'
                                      : row.isPaid
                                      ? 'text-[#899B91]'
                                      : 'text-[#34493E]'
                                  }
                                >
                                  <td className="font-num px-3 py-2 whitespace-nowrap">
                                    {formatMonthFull(row.month)}{' '}
                                    {row.isPaid
                                      ? `(Đã trả${row.paidDate ? ` ${formatDateVN(row.paidDate)}` : ''})`
                                      : isSelected
                                      ? '(Đang xem)'
                                      : ''}
                                  </td>
                                  {isCreditCard && (
                                    <td className="font-num px-3 py-2 text-right whitespace-nowrap text-[#5F7469]">
                                      {formatVND(row.minPaymentDue)}
                                    </td>
                                  )}
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap font-semibold">
                                    {formatVND(row.payment)}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap text-[#B84637]">
                                    {formatVND(row.interestPart)}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap">
                                    {formatVND(row.remainingBalanceAfter)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#DCE4DA] bg-[#F4F7F3] text-[#4A5E53]">
                            <tr>
                              <th className="px-3 py-2.5 font-semibold">Kỳ</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Tiền trả</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Gốc</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Lãi</th>
                              <th className="px-3 py-2.5 text-right font-semibold">Dư nợ sau kỳ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAF0E8]">
                            {Array.from({ length: loan.termMonths }, (_, idx) => {
                              const k = idx + 1;
                              const row = calculateInstallment(loan, k);
                              const isPaid = k <= totalCompleted;
                              const isCurrent = k === totalCompleted + 1;
                              return (
                                <tr
                                  key={k}
                                  className={
                                    isCurrent
                                      ? 'bg-[#EAF4EE]/70 font-medium text-[#182820]'
                                      : isPaid
                                      ? 'text-[#899B91]'
                                      : 'text-[#34493E]'
                                  }
                                >
                                  <td className="font-num px-3 py-2 whitespace-nowrap">
                                    Kỳ {k} {isPaid ? '(Đã trả)' : isCurrent ? '(Kỳ tiếp theo)' : ''}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap">
                                    {formatVND(row.payment)}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap">
                                    {formatVND(row.principalPart)}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap text-[#B84637]">
                                    {formatVND(row.interestPart)}
                                  </td>
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap">
                                    {formatVND(row.remainingBalanceAfter)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

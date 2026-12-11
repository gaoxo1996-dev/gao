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
      className="rounded-2xl border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
        <div>
          <h2 id="loans-section-heading" className="text-lg font-bold text-slate-900">
            Khoản vay, Thẻ tín dụng &amp; Mượn ngoài
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tổng nợ gốc:{' '}
            <span className="font-num font-semibold text-slate-700">
              {formatVND(totals.totalOriginalPrincipal)}
            </span>
            <span aria-hidden="true"> · </span>
            Còn nợ:{' '}
            <span className="font-num font-semibold text-slate-900">
              {formatVND(totals.totalRemainingPrincipal)}
            </span>
            <span aria-hidden="true"> · </span>
            {totals.dueCountInTargetMonth > 0 && totals.totalCurrentMonthUnpaid === 0 ? (
              <span className="font-semibold text-emerald-700">
                Đã đóng đủ {selectedMonthLabel}
              </span>
            ) : (
              <>
                Cần đóng {selectedMonthLabel}:{' '}
                <span className="font-num font-semibold text-slate-900">
                  {formatVND(totals.totalCurrentMonthUnpaid)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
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
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onAddLoan}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm khoản mới</span>
          </button>
        </div>
      </div>

      {filteredLoans.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            {loans.length === 0
              ? 'Chưa có khoản vay, thẻ tín dụng hay khoản mượn nào được lưu.'
              : 'Không có mục nào thuộc nhóm đang lọc.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Thêm khoản vay ngân hàng, thẻ tín dụng hoặc mượn bạn bè/gia đình để theo dõi ngày đóng và dư nợ còn lại.
          </p>
          <button
            type="button"
            onClick={onAddLoan}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nhập khoản nợ đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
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

            return (
              <article key={loan.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {isCreditCard ? (
                        <CreditCard className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                      ) : isPersonal ? (
                        <Users className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      ) : (
                        <Landmark className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                      )}
                      <h3 className="text-base font-bold text-slate-900">{loan.name}</h3>
                      {loan.lender && (
                        <span className="text-xs font-medium text-slate-500">· {loan.lender}</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      <span>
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
                          <span className="font-num font-medium text-slate-700">
                            Đóng ngày {loan.dueDay}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          snap.isPaidOff
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-slate-700'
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditLoan(loan)}
                      aria-label={`Sửa '${loan.name}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLoan(loan)}
                      aria-label={`Xóa '${loan.name}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* 4 Numeric Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <span className="text-xs text-slate-500">
                      {isCreditCard
                        ? 'Dư nợ ban đầu'
                        : isPersonal
                        ? 'Tổng tiền mượn'
                        : 'Tổng số tiền vay'}
                    </span>
                    <p className="font-num mt-0.5 text-sm font-semibold text-slate-900">
                      {formatVND(loan.principal)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">
                      {flexible
                        ? `Trả trong ${selectedMonthLabel}`
                        : `Phải trả ${selectedMonthLabel}`}
                    </span>
                    <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                      {formatVND(snap.currentMonthPayment)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Lãi {selectedMonthLabel}</span>
                    <p className="font-num mt-0.5 text-sm font-semibold text-red-600">
                      {formatVND(snap.currentMonthInterest)}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Dư nợ còn lại</span>
                    <p className="font-num mt-0.5 text-sm font-semibold text-slate-900">
                      {formatVND(snap.remainingPrincipal)}
                    </p>
                  </div>
                </div>

                {/* Flexible Payment Controls for Credit Card & Personal Loan */}
                {flexible && !snap.isPaidOff && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="min-w-[200px] flex-1">
                        <div className="flex items-baseline justify-between gap-2 sm:max-w-xs">
                          <label
                            htmlFor={`flex-pay-${loan.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            {isCreditCard
                              ? `Số tiền bạn trả cho thẻ trong ${selectedMonthLabel}`
                              : `Số tiền bạn gửi trả trong ${selectedMonthLabel}`}
                          </label>
                          <span className="font-num text-xs font-semibold text-emerald-700 shrink-0">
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
                          className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:max-w-xs"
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
                            className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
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
                          className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
                        >
                          Mức dự kiến
                        </button>
                        <button
                          type="button"
                          disabled={snap.isPaidInTargetMonth}
                          onClick={() =>
                            onUpdateFlexiblePayment(loan.id, selectedMonth, fullPayoff)
                          }
                          className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 whitespace-nowrap"
                        >
                          Trả hết ({formatCompactVND(fullPayoff)})
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {flexible ? (
                        <>
                          Đã trả được{' '}
                          <strong className="font-num text-slate-700">{progressPct}%</strong> dư nợ
                        </>
                      ) : (
                        <>
                          Tiến độ: đã trả{' '}
                          <strong className="font-num text-slate-700">
                            {totalCompleted}/{loan.termMonths}
                          </strong>{' '}
                          kỳ
                        </>
                      )}
                    </span>
                    <span className="font-num font-medium text-slate-700">{progressPct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Payment Date Picker + Large Monthly Lock Button + Schedule Toggle */}
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="w-full sm:w-auto">
                    <label
                      htmlFor={`paid-date-${loan.id}`}
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-600"
                    >
                      <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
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
                      className="font-num mt-1 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none sm:w-40"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={snap.isPaidInTargetMonth || snap.isPaidOff}
                    onClick={() => onMarkMonthPaid(loan.id, selectedMonth, dateValue)}
                    className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                      snap.isPaidInTargetMonth || snap.isPaidOff
                        ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500'
                        : 'bg-emerald-700 text-white hover:bg-emerald-800'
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
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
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
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                    {flexible ? (
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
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
                        <tbody className="divide-y divide-slate-100">
                          {flexSchedule.map((row) => {
                            const isSelected = row.month === selectedMonth;
                            return (
                              <tr
                                key={row.month}
                                className={
                                  isSelected
                                    ? 'bg-emerald-50/70 font-medium text-slate-900'
                                    : row.isPaid
                                    ? 'text-slate-400'
                                    : 'text-slate-700'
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
                                  <td className="font-num px-3 py-2 text-right whitespace-nowrap text-slate-500">
                                    {formatVND(row.minPaymentDue)}
                                  </td>
                                )}
                                <td className="font-num px-3 py-2 text-right whitespace-nowrap font-semibold">
                                  {formatVND(row.payment)}
                                </td>
                                <td className="font-num px-3 py-2 text-right whitespace-nowrap text-red-600">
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
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold">Kỳ</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Tiền trả</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Gốc</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Lãi</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Dư nợ sau kỳ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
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
                                    ? 'bg-emerald-50/60 font-medium'
                                    : isPaid
                                    ? 'text-slate-400'
                                    : 'text-slate-700'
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
                                <td className="font-num px-3 py-2 text-right whitespace-nowrap text-red-600">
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
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

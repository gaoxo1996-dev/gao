import React, { useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Edit3,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import type { DeferredPaymentEntry, Loan } from '../types/finance';
import {
  formatCompactVND,
  formatDateVN,
  formatMonthFull,
  formatVND,
  getDefaultDateForMonth,
  getDeferredAggregateTotals,
  getDeferredLoanSnapshot,
} from '../utils/finance';

interface DeferredLoansSectionProps {
  loans: Loan[];
  selectedMonth: string;
  onAddDeferredLoan: () => void;
  onEditLoan: (loan: Loan) => void;
  onDeleteLoan: (loan: Loan) => void;
  onAddDeferredPayment: (
    loanId: string,
    entry: DeferredPaymentEntry,
    extendMonths?: number
  ) => void;
  onDeleteDeferredPayment: (loanId: string, paymentId: string) => void;
  onExtendDeferredTerm: (loanId: string, extraMonths: number) => void;
}

export const DeferredLoansSection: React.FC<DeferredLoansSectionProps> = ({
  loans,
  selectedMonth,
  onAddDeferredLoan,
  onEditLoan,
  onDeleteLoan,
  onAddDeferredPayment,
  onDeleteDeferredPayment,
  onExtendDeferredTerm,
}) => {
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [extendAfterPay, setExtendAfterPay] = useState<Record<string, boolean>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const amountInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const totals = getDeferredAggregateTotals(loans, selectedMonth);
  const selectedMonthLabel = formatMonthFull(selectedMonth);

  const handleRecordPayment = (e: React.FormEvent, loan: Loan) => {
    e.preventDefault();
    const rawAmount = Number((draftAmounts[loan.id] ?? '').replace(/[^\d]/g, '')) || 0;
    if (rawAmount <= 0) {
      setFormErrors((prev) => ({
        ...prev,
        [loan.id]: 'Vui lòng nhập số tiền trả lớn hơn 0.',
      }));
      return;
    }

    const date = draftDates[loan.id] || getDefaultDateForMonth(selectedMonth);
    const shouldExtend = Boolean(extendAfterPay[loan.id]);
    const note = (draftNotes[loan.id] ?? '').trim();

    onAddDeferredPayment(
      loan.id,
      {
        id: `defpay-${Date.now()}`,
        date,
        amount: rawAmount,
        note: note || (shouldExtend ? 'Trả 1 phần & gia hạn +12 tháng' : undefined),
      },
      shouldExtend ? 12 : undefined
    );

    setDraftAmounts((prev) => ({ ...prev, [loan.id]: '' }));
    setDraftNotes((prev) => ({ ...prev, [loan.id]: '' }));
    setExtendAfterPay((prev) => ({ ...prev, [loan.id]: false }));
    setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
  };

  return (
    <section
      id="deferred-loans-section"
      aria-labelledby="deferred-loans-heading"
      className="rounded-2xl border border-amber-200/80 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-100 bg-amber-50/40 p-5 sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="deferred-loans-heading" className="text-lg font-bold text-slate-900">
              Vay người thân — Gộp lãi, trả theo đợt
            </h2>
            <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
              Mục riêng · Không trừ vào lương tháng
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Gốc đang giữ:{' '}
            <span className="font-num font-semibold text-slate-900">
              {formatVND(totals.totalRemainingPrincipal)}
            </span>
            <span aria-hidden="true"> · </span>
            Đã trả:{' '}
            <span className="font-num font-semibold text-emerald-700">
              {formatVND(totals.totalPaidSoFar)}
            </span>
            <span aria-hidden="true"> · </span>
            Còn phải trả:{' '}
            <span className="font-num font-semibold text-slate-900">
              {formatVND(totals.totalPayoffNeeded)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onAddDeferredLoan}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Thêm khoản gộp lãi</span>
        </button>
      </div>

      {loans.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            Chưa có khoản vay người thân dạng gộp lãi, trả theo đợt nào.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dùng mục riêng này cho các khoản mượn người thân tính lãi theo năm/gộp lãi tháng, trả 1–2 lần hoặc gia hạn giữ tiếp mà không trừ vào lương hàng tháng.
          </p>
          <button
            type="button"
            onClick={onAddDeferredLoan}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm khoản gộp lãi đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {loans.map((loan) => {
            const snap = getDeferredLoanSnapshot(loan, selectedMonth);
            const dateVal = draftDates[loan.id] ?? getDefaultDateForMonth(selectedMonth);
            const amountVal = draftAmounts[loan.id] ?? '';
            const amountNum = Number(amountVal.replace(/[^\d]/g, '')) || 0;
            const noteVal = draftNotes[loan.id] ?? '';
            const isExtendChecked = Boolean(extendAfterPay[loan.id]);
            const err = formErrors[loan.id];
            const paymentsSorted = [...(loan.deferredPayments ?? [])].sort((a, b) =>
              b.date.localeCompare(a.date)
            );
            const reachedTerm = !snap.isPaidOff && snap.monthsElapsed >= snap.plannedHoldMonths;
            const halfPlusInterest = Math.round(
              snap.accruedInterest + snap.remainingPrincipal / 2
            );

            return (
              <article key={loan.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Users className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      <h3 className="text-base font-bold text-slate-900">{loan.name}</h3>
                      {loan.lender && (
                        <span className="text-xs font-medium text-slate-500">· {loan.lender}</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      <span>
                        {loan.compounding === 'compound'
                          ? 'Lãi nhập gốc hàng tháng'
                          : 'Gộp lãi theo tháng (trên gốc)'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-num">{loan.annualRate}%/năm</span>
                      <span aria-hidden="true"> · </span>
                      <span>Từ {formatMonthFull(snap.startMonth)}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          snap.isPaidOff
                            ? 'font-semibold text-emerald-700'
                            : reachedTerm
                            ? 'font-semibold text-amber-700'
                            : 'font-semibold text-slate-700'
                        }
                      >
                        {snap.isPaidOff
                          ? 'Đã tất toán hết'
                          : reachedTerm
                          ? `Đến hạn ${snap.monthsElapsed} / ${snap.plannedHoldMonths} tháng`
                          : `Đã giữ ${snap.monthsElapsed} / ${snap.plannedHoldMonths} tháng`}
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

                {/* 4 Key Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <span className="text-xs text-slate-500">Tiền gốc đang giữ</span>
                    <p className="font-num mt-0.5 text-sm font-semibold text-slate-900">
                      {formatVND(snap.remainingPrincipal)}
                    </p>
                    {snap.remainingPrincipal < loan.principal && (
                      <p className="font-num text-[11px] text-slate-400">
                        Gốc đầu: {formatVND(loan.principal)}
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">
                      Lãi còn chưa trả ({selectedMonthLabel})
                    </span>
                    <p
                      className={`font-num mt-0.5 text-sm font-semibold ${
                        snap.accruedInterest > 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatVND(snap.accruedInterest)}
                    </p>
                    {!snap.isPaidOff && snap.monthlyInterestEstimate > 0 && (
                      <p className="font-num text-[11px] text-slate-400">
                        {snap.accruedInterest === 0 && snap.totalInterestPaid > 0
                          ? `Tính lại từ 0 đ (+${formatCompactVND(snap.monthlyInterestEstimate)}/tháng)`
                          : `+${formatCompactVND(snap.monthlyInterestEstimate)}/tháng`}
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">
                      Đã trả ({paymentsSorted.length} đợt)
                    </span>
                    <p className="font-num mt-0.5 text-sm font-semibold text-emerald-700">
                      {formatVND(snap.totalPaidSoFar)}
                    </p>
                    {snap.totalPaidSoFar > 0 && (
                      <p className="font-num text-[11px] text-slate-400">
                        Gốc: {formatCompactVND(snap.totalPrincipalPaid)} · Lãi:{' '}
                        {formatCompactVND(snap.totalInterestPaid)}
                      </p>
                    )}
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Tổng còn phải trả</span>
                    <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                      {formatVND(snap.totalPayoffNeeded)}
                    </p>
                  </div>
                </div>

                {/* End-of-term / Rollover Options */}
                {!snap.isPaidOff && (
                  <div
                    className={`mt-4 rounded-xl border p-3.5 ${
                      reachedTerm
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-800">
                      {reachedTerm
                        ? `Đến hạn kỳ ${snap.plannedHoldMonths} tháng — Chọn phương án tiếp theo:`
                        : 'Gia hạn & xử lý kỳ hạn nhanh:'}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onExtendDeferredTerm(loan.id, 12)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tiếp tục gia hạn (+12 tháng)</span>
                      </button>

                      {snap.accruedInterest > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onAddDeferredPayment(
                              loan.id,
                              {
                                id: `defpay-${Date.now()}`,
                                date: dateVal,
                                amount: Math.round(snap.accruedInterest),
                                note: `Trả lãi ${snap.monthsElapsed} tháng & gia hạn +12 tháng`,
                              },
                              12
                            );
                            setDraftAmounts((prev) => ({ ...prev, [loan.id]: '' }));
                            setDraftNotes((prev) => ({ ...prev, [loan.id]: '' }));
                            setExtendAfterPay((prev) => ({ ...prev, [loan.id]: false }));
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Trả lãi ({formatCompactVND(snap.accruedInterest)}) &amp; gia hạn +12 tháng
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDraftAmounts((prev) => ({
                            ...prev,
                            [loan.id]: String(halfPlusInterest),
                          }));
                          setDraftNotes((prev) => ({
                            ...prev,
                            [loan.id]: 'Trả 1 phần (lãi + 50% gốc) & gia hạn +12 tháng',
                          }));
                          setExtendAfterPay((prev) => ({ ...prev, [loan.id]: true }));
                          setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
                          amountInputRefs.current[loan.id]?.focus();
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Trả 1 phần &amp; gia hạn +12 tháng</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Record a lump-sum / partial payment */}
                {!snap.isPaidOff && (
                  <form
                    noValidate
                    onSubmit={(e) => handleRecordPayment(e, loan)}
                    className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Ghi nhận đợt trả (trả lãi, trả 1 nửa hoặc tất toán)
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {snap.accruedInterest > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftAmounts((prev) => ({
                                ...prev,
                                [loan.id]: String(Math.round(snap.accruedInterest)),
                              }));
                              setDraftNotes((prev) => ({
                                ...prev,
                                [loan.id]: `Trả hết lãi (${snap.monthsElapsed} tháng)`,
                              }));
                              setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
                            }}
                            className="min-h-[34px] rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50 whitespace-nowrap"
                          >
                            Trả phần lãi ({formatCompactVND(snap.accruedInterest)})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDraftAmounts((prev) => ({
                              ...prev,
                              [loan.id]: String(halfPlusInterest),
                            }));
                            setDraftNotes((prev) => ({
                              ...prev,
                              [loan.id]: 'Trả lãi + 1 nửa gốc',
                            }));
                            setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
                          }}
                          className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          Trả 1 nửa ({formatCompactVND(halfPlusInterest)})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftAmounts((prev) => ({
                              ...prev,
                              [loan.id]: String(Math.round(snap.totalPayoffNeeded)),
                            }));
                            setDraftNotes((prev) => ({
                              ...prev,
                              [loan.id]: 'Tất toán gốc + lãi',
                            }));
                            setExtendAfterPay((prev) => ({ ...prev, [loan.id]: false }));
                            setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
                          }}
                          className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          Tất toán ({formatCompactVND(snap.totalPayoffNeeded)})
                        </button>
                      </div>
                    </div>

                    {err && (
                      <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                        {err}
                      </p>
                    )}

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`def-date-${loan.id}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Ngày trả
                        </label>
                        <input
                          id={`def-date-${loan.id}`}
                          type="date"
                          value={dateVal}
                          onChange={(e) =>
                            setDraftDates((prev) => ({ ...prev, [loan.id]: e.target.value }))
                          }
                          className="font-num mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <div className="flex items-baseline justify-between gap-1">
                          <label
                            htmlFor={`def-amount-${loan.id}`}
                            className="block text-[11px] font-medium text-slate-600"
                          >
                            Số tiền trả (VND)
                          </label>
                          {amountNum > 0 && (
                            <span className="font-num text-[11px] font-semibold text-emerald-700">
                              {formatVND(amountNum)}
                            </span>
                          )}
                        </div>
                        <input
                          ref={(el) => {
                            amountInputRefs.current[loan.id] = el;
                          }}
                          id={`def-amount-${loan.id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          value={amountVal}
                          onChange={(e) => {
                            setDraftAmounts((prev) => ({ ...prev, [loan.id]: e.target.value }));
                            setFormErrors((prev) => ({ ...prev, [loan.id]: '' }));
                          }}
                          placeholder="Nhập số tiền..."
                          className="font-num mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`def-note-${loan.id}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Ghi chú đợt trả
                        </label>
                        <input
                          id={`def-note-${loan.id}`}
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({ ...prev, [loan.id]: e.target.value }))
                          }
                          placeholder="Ví dụ: Trả lãi đợt 1"
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-end sm:col-span-2">
                        <button
                          type="submit"
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isExtendChecked ? 'Lưu & +12th' : 'Lưu đợt trả'}</span>
                        </button>
                      </div>
                    </div>

                    <label className="mt-2.5 flex min-h-[32px] cursor-pointer items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={isExtendChecked}
                        onChange={(e) =>
                          setExtendAfterPay((prev) => ({
                            ...prev,
                            [loan.id]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span>Đồng thời gia hạn thêm 12 tháng sau khi lưu đợt trả này</span>
                    </label>
                  </form>
                )}

                {/* Payment History Ledger */}
                {paymentsSorted.length > 0 && (
                  <div className="mt-4 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
                      <Receipt className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      <span>Lịch sử các đợt đã trả ({paymentsSorted.length})</span>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {paymentsSorted.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-num font-semibold text-slate-800">
                              {formatDateVN(p.date)}
                            </span>
                            <span className="text-slate-500">
                              {' · '}
                              {p.note || 'Đợt thanh toán'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-num font-bold text-emerald-700">
                              {formatVND(p.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteDeferredPayment(loan.id, p.id)}
                              aria-label={`Xóa đợt trả ngày ${formatDateVN(p.date)}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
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

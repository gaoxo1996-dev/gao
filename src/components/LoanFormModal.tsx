import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { InterestCompounding, Loan, LoanKind, LoanMethod } from '../types/finance';
import {
  addMonths,
  formatMonthFull,
  formatVND,
  getCurrentMonthKey,
  getDeferredLoanSnapshot,
  getLoanSnapshot,
  isFlexibleDebt,
  LOAN_METHOD_LABELS,
} from '../utils/finance';

interface LoanFormModalProps {
  open: boolean;
  editingLoan: Loan | null;
  defaultKind?: LoanKind;
  selectedMonth: string;
  onClose: () => void;
  onSave: (loan: Loan) => void;
}

export const LoanFormModal: React.FC<LoanFormModalProps> = ({
  open,
  editingLoan,
  defaultKind = 'installment',
  selectedMonth,
  onClose,
  onSave,
}) => {
  const [kind, setKind] = useState<LoanKind>('installment');
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [principalInput, setPrincipalInput] = useState('');
  const [annualRateInput, setAnnualRateInput] = useState('');
  const [termMonthsInput, setTermMonthsInput] = useState('');
  const [paidInput, setPaidInput] = useState('0');
  const [dueDayInput, setDueDayInput] = useState('10');
  const [method, setMethod] = useState<LoanMethod>('reducing');
  const [minPctInput, setMinPctInput] = useState('5');
  const [plannedInput, setPlannedInput] = useState('2500000');
  const [startMonth, setStartMonth] = useState(selectedMonth);
  const [compounding, setCompounding] = useState<InterestCompounding>('simple');
  const [paidMonths, setPaidMonths] = useState<string[]>([]);
  const [paidDates, setPaidDates] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const startMonthOptions = useMemo(() => {
    const opts: string[] = [];
    for (let i = -48; i <= 12; i++) {
      opts.push(addMonths(selectedMonth, i));
    }
    return opts;
  }, [selectedMonth]);

  useEffect(() => {
    if (!open) return;
    if (editingLoan) {
      setKind(editingLoan.kind ?? 'installment');
      setName(editingLoan.name);
      setLender(editingLoan.lender);
      setPrincipalInput(String(editingLoan.principal));
      setAnnualRateInput(String(editingLoan.annualRate));
      setTermMonthsInput(String(editingLoan.termMonths || 12));
      setPaidInput(String(editingLoan.paidInstallments));
      setDueDayInput(editingLoan.dueDay ? String(editingLoan.dueDay) : '');
      setMethod(editingLoan.method);
      setMinPctInput(String(editingLoan.minPaymentPct ?? 5));
      setPlannedInput(String(editingLoan.plannedMonthlyPayment ?? 2_000_000));
      setStartMonth(editingLoan.startMonth ?? selectedMonth);
      setCompounding(editingLoan.compounding === 'compound' ? 'compound' : 'simple');
      setPaidMonths(editingLoan.paidMonths ?? []);
      setPaidDates(editingLoan.paidDates ?? {});
      setNote(editingLoan.note ?? '');
    } else {
      setKind(defaultKind);
      setName('');
      setLender('');
      setPrincipalInput('');
      setAnnualRateInput(
        defaultKind === 'credit_card'
          ? '28'
          : defaultKind === 'personal_deferred'
          ? '8'
          : defaultKind === 'personal'
          ? '0'
          : '10'
      );
      setTermMonthsInput(defaultKind === 'personal_deferred' ? '20' : '12');
      setPaidInput('0');
      setDueDayInput(
        defaultKind === 'credit_card'
          ? '21'
          : defaultKind === 'personal'
          ? '25'
          : '10'
      );
      setMethod('reducing');
      setMinPctInput('5');
      setPlannedInput('2500000');
      setStartMonth(selectedMonth);
      setCompounding('simple');
      setPaidMonths([]);
      setPaidDates({});
      setNote('');
    }
    setError('');
  }, [open, editingLoan, defaultKind, selectedMonth]);

  if (!open) return null;

  const handleSelectKind = (nextKind: LoanKind) => {
    setKind(nextKind);
    if (!editingLoan) {
      if (nextKind === 'credit_card') {
        setAnnualRateInput('28');
        setDueDayInput('21');
        setPlannedInput('2500000');
      } else if (nextKind === 'personal') {
        setAnnualRateInput('0');
        setDueDayInput('25');
        setPlannedInput('2000000');
      } else if (nextKind === 'personal_deferred') {
        setAnnualRateInput('8');
        setTermMonthsInput('20');
      } else {
        setAnnualRateInput('10');
        setDueDayInput('10');
        setTermMonthsInput('12');
      }
    }
  };

  const principal = Number(principalInput.replace(/[^\d]/g, '')) || 0;
  const annualRate = Number(annualRateInput) || 0;
  const termMonths = Math.max(0, Math.round(Number(termMonthsInput) || 0));
  const paidInstallments = Math.max(0, Math.round(Number(paidInput) || 0));
  const dueDayRaw = Number(dueDayInput);
  const dueDay =
    dueDayInput.trim() && Number.isFinite(dueDayRaw)
      ? Math.min(31, Math.max(1, Math.round(dueDayRaw)))
      : undefined;
  const minPaymentPct = Math.max(1, Math.min(100, Number(minPctInput) || 5));
  const plannedMonthlyPayment = Math.max(0, Number(plannedInput.replace(/[^\d]/g, '')) || 0);

  const currentMonth = getCurrentMonthKey();
  const isPersonalGroup = kind === 'personal' || kind === 'personal_deferred';
  const isDeferred = kind === 'personal_deferred';
  const flexible = kind === 'credit_card' || kind === 'personal';

  const previewLoan: Loan = {
    id: editingLoan?.id ?? 'preview',
    kind,
    name: name.trim() || 'Khoản mới',
    lender: lender.trim(),
    principal,
    annualRate,
    termMonths: flexible ? 0 : Math.max(1, termMonths),
    paidInstallments: flexible || isDeferred ? 0 : Math.min(Math.max(1, termMonths), paidInstallments),
    dueDay: isDeferred ? undefined : dueDay,
    paidMonths,
    paidDates,
    method,
    minPaymentPct,
    minPaymentFloor: 500_000,
    plannedMonthlyPayment,
    customMonthlyPayments: editingLoan?.customMonthlyPayments ?? {},
    startMonth,
    compounding,
    deferredPayments: editingLoan?.deferredPayments ?? [],
  };

  const preview =
    !isDeferred && principal > 0 && (isFlexibleDebt(previewLoan) || termMonths >= 1)
      ? getLoanSnapshot(previewLoan, selectedMonth, currentMonth)
      : null;

  const deferredPreview =
    isDeferred && principal > 0 ? getDeferredLoanSnapshot(previewLoan, selectedMonth) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(
        kind === 'credit_card'
          ? 'Vui lòng nhập tên thẻ tín dụng.'
          : isPersonalGroup
          ? 'Vui lòng nhập tên khoản mượn.'
          : 'Vui lòng nhập tên khoản vay.'
      );
      return;
    }
    if (principal <= 0) {
      setError('Số tiền phải lớn hơn 0.');
      return;
    }
    if (annualRate < 0 || annualRate > 200) {
      setError('Lãi suất năm không hợp lệ (0% - 200%).');
      return;
    }

    if (kind === 'installment') {
      if (termMonths < 1 || termMonths > 480) {
        setError('Tổng số tháng vay phải từ 1 đến 480 tháng.');
        return;
      }
      if (paidInstallments > termMonths) {
        setError('Số tháng đã trả không thể lớn hơn tổng kỳ hạn vay.');
        return;
      }
    } else if (kind === 'personal_deferred') {
      if (termMonths < 1 || termMonths > 480) {
        setError('Kỳ hạn dự kiến giữ tiền phải từ 1 đến 480 tháng.');
        return;
      }
    } else if (plannedMonthlyPayment <= 0) {
      setError('Vui lòng nhập số tiền dự kiến trả mỗi tháng (> 0).');
      return;
    }

    onSave({
      id: editingLoan?.id ?? `loan-${Date.now()}`,
      kind,
      name: name.trim(),
      lender: lender.trim(),
      principal,
      annualRate,
      termMonths: flexible ? 0 : termMonths,
      paidInstallments: flexible || isDeferred ? 0 : paidInstallments,
      dueDay: isDeferred ? undefined : dueDay,
      paidMonths: isDeferred ? [] : paidMonths,
      paidDates: isDeferred ? {} : paidDates,
      method: flexible || isDeferred ? 'reducing' : method,
      minPaymentPct: kind === 'credit_card' ? minPaymentPct : undefined,
      minPaymentFloor: kind === 'credit_card' ? 500_000 : undefined,
      plannedMonthlyPayment: flexible ? plannedMonthlyPayment : undefined,
      customMonthlyPayments: flexible ? editingLoan?.customMonthlyPayments ?? {} : undefined,
      startMonth: isDeferred ? startMonth : undefined,
      compounding: isDeferred ? compounding : undefined,
      deferredPayments: isDeferred ? editingLoan?.deferredPayments ?? [] : undefined,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="loan-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
        <div className="flex items-center justify-between gap-4">
          <h2 id="loan-modal-title" className="text-lg font-bold text-slate-900">
            {editingLoan ? 'Chỉnh sửa khoản nợ' : 'Thêm khoản vay / Thẻ / Mượn ngoài'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng biểu mẫu khoản vay"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* 3-Way Loan Kind Switcher */}
          <div>
            <span className="block text-xs font-semibold text-slate-700">Hình thức nợ</span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSelectKind('installment')}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  kind === 'installment'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vay trả góp
              </button>
              <button
                type="button"
                onClick={() => handleSelectKind('credit_card')}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  kind === 'credit_card'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Thẻ tín dụng
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isPersonalGroup) handleSelectKind('personal');
                }}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isPersonalGroup
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bạn bè / Gia đình
              </button>
            </div>
          </div>

          {/* Sub-mode for Friends & Family: Monthly Salary vs Deferred Separate Section */}
          {isPersonalGroup && (
            <div>
              <span className="block text-xs font-semibold text-slate-700">
                Kiểu thanh toán với người thân / bạn bè
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleSelectKind('personal')}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    kind === 'personal'
                      ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold">Trả từng tháng</p>
                  <p className="mt-0.5 text-[11px] opacity-80">Trừ vào lương hàng tháng</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectKind('personal_deferred')}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    kind === 'personal_deferred'
                      ? 'border-amber-500 bg-amber-50 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-bold">Gộp lãi, trả theo đợt</p>
                  <p className="mt-0.5 text-[11px] opacity-80">Mục riêng · Không trừ lương tháng</p>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="loan-name" className="block text-xs font-semibold text-slate-700">
                {kind === 'credit_card'
                  ? 'Tên thẻ tín dụng'
                  : isPersonalGroup
                  ? 'Mục đích / Tên khoản mượn'
                  : 'Tên khoản vay'}
              </label>
              <input
                id="loan-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  kind === 'credit_card'
                    ? 'Ví dụ: Thẻ VPBank StepUp, Thẻ VIB Cash Back'
                    : isDeferred
                    ? 'Ví dụ: Mượn vốn làm ăn, Vay mua đất'
                    : kind === 'personal'
                    ? 'Ví dụ: Mượn tiền xoay vốn, Mượn đóng học'
                    : 'Ví dụ: Vay mua xe, Trả góp điện thoại'
                }
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className={isDeferred ? 'sm:col-span-2' : ''}>
              <label htmlFor="loan-lender" className="block text-xs font-semibold text-slate-700">
                {kind === 'credit_card'
                  ? 'Ngân hàng phát hành'
                  : isPersonalGroup
                  ? 'Người cho mượn (Bạn bè / Gia đình)'
                  : 'Ngân hàng / Nơi vay'}
              </label>
              <input
                id="loan-lender"
                type="text"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
                placeholder={
                  isPersonalGroup ? 'Ví dụ: Chú Tư, Anh Minh, Mẹ, Bạn Hùng' : 'Ví dụ: Techcombank, VPBank'
                }
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {!isDeferred && (
              <div>
                <label htmlFor="loan-due-day" className="block text-xs font-semibold text-slate-700">
                  Ngày đóng hàng tháng (1–31)
                </label>
                <input
                  id="loan-due-day"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  value={dueDayInput}
                  onChange={(e) => setDueDayInput(e.target.value)}
                  placeholder="Ví dụ: 10 hoặc 21"
                  className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            {kind === 'installment' && (
              <div className="sm:col-span-2">
                <label htmlFor="loan-method" className="block text-xs font-semibold text-slate-700">
                  Cách tính lãi
                </label>
                <select
                  id="loan-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as LoanMethod)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  {Object.entries(LOAN_METHOD_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {kind === 'credit_card' && (
              <div>
                <label htmlFor="cc-min-pct" className="block text-xs font-semibold text-slate-700">
                  Trả tối thiểu (%/tháng)
                </label>
                <input
                  id="cc-min-pct"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={100}
                  step={0.5}
                  value={minPctInput}
                  onChange={(e) => setMinPctInput(e.target.value)}
                  className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            <div className={kind === 'credit_card' ? '' : 'sm:col-span-2'}>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="loan-principal"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {kind === 'credit_card'
                    ? 'Dư nợ thẻ hiện tại (VND)'
                    : kind === 'personal'
                    ? 'Số tiền mượn (VND)'
                    : 'Tổng số tiền vay (VND)'}
                </label>
                {principal > 0 && (
                  <span className="font-num text-xs font-medium text-emerald-700">
                    {formatVND(principal)}
                  </span>
                )}
              </div>
              <input
                id="loan-principal"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={principalInput}
                onChange={(e) => setPrincipalInput(e.target.value)}
                placeholder={kind === 'personal' ? 'Ví dụ: 10000000' : 'Ví dụ: 50000000'}
                className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
              {kind !== 'credit_card' && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[5_000_000, 10_000_000, 30_000_000, 50_000_000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPrincipalInput(String(preset))}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {preset / 1_000_000} triệu
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="loan-rate" className="block text-xs font-semibold text-slate-700">
                {kind === 'personal' ? 'Lãi suất nếu có (%/năm)' : 'Lãi suất (%/năm)'}
              </label>
              <input
                id="loan-rate"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.1}
                value={annualRateInput}
                onChange={(e) => setAnnualRateInput(e.target.value)}
                placeholder={kind === 'personal' ? '0' : '10.5'}
                className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {kind === 'installment' ? (
              <>
                <div>
                  <label htmlFor="loan-term" className="block text-xs font-semibold text-slate-700">
                    Tổng số tháng vay
                  </label>
                  <input
                    id="loan-term"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={480}
                    value={termMonthsInput}
                    onChange={(e) => setTermMonthsInput(e.target.value)}
                    placeholder="24"
                    className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="loan-paid" className="block text-xs font-semibold text-slate-700">
                    Số kỳ đã trả trước đó
                  </label>
                  <input
                    id="loan-paid"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    placeholder="0"
                    className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </>
            ) : isDeferred ? (
              <>
                <div>
                  <label htmlFor="loan-start-month" className="block text-xs font-semibold text-slate-700">
                    Tháng bắt đầu vay
                  </label>
                  <select
                    id="loan-start-month"
                    value={startMonth}
                    onChange={(e) => setStartMonth(e.target.value)}
                    className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {startMonthOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {formatMonthFull(opt)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="loan-term" className="block text-xs font-semibold text-slate-700">
                    Kỳ hạn giữ dự kiến (tháng)
                  </label>
                  <input
                    id="loan-term"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={480}
                    value={termMonthsInput}
                    onChange={(e) => setTermMonthsInput(e.target.value)}
                    placeholder="20"
                    className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="loan-compounding" className="block text-xs font-semibold text-slate-700">
                    Cách gộp lãi hàng tháng
                  </label>
                  <select
                    id="loan-compounding"
                    value={compounding}
                    onChange={(e) => setCompounding(e.target.value as InterestCompounding)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="simple">Cộng dồn lãi tháng (tính trên tiền gốc đang giữ)</option>
                    <option value="compound">Lãi nhập gốc hàng tháng (lãi kép khi chưa trả)</option>
                  </select>
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="cc-planned" className="block text-xs font-semibold text-slate-700">
                  Dự kiến trả mỗi tháng (VND)
                </label>
                <input
                  id="cc-planned"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100000}
                  value={plannedInput}
                  onChange={(e) => setPlannedInput(e.target.value)}
                  placeholder="2000000"
                  className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            <div className={kind === 'installment' ? '' : 'sm:col-span-2'}>
              <label htmlFor="loan-note" className="block text-xs font-semibold text-slate-700">
                Ghi chú (tùy chọn)
              </label>
              <input
                id="loan-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú thêm..."
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {!isDeferred && editingLoan && paidMonths.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="text-slate-600">
                Đã xác nhận trả {paidMonths.length} tháng
              </span>
              {paidMonths.includes(selectedMonth) && (
                <button
                  type="button"
                  onClick={() => {
                    setPaidMonths((prev) => prev.filter((m) => m !== selectedMonth));
                    setPaidDates((prev) => {
                      const next = { ...prev };
                      delete next[selectedMonth];
                      return next;
                    });
                  }}
                  className="font-semibold text-red-600 hover:underline"
                >
                  Bỏ đánh dấu {formatMonthFull(selectedMonth)}
                </button>
              )}
            </div>
          )}

          {preview && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
              <p className="font-semibold text-emerald-900">
                {kind === 'credit_card'
                  ? 'Dự tính trả thẻ tín dụng'
                  : kind === 'personal'
                  ? 'Dự tính trả người thân / bạn bè'
                  : 'Dự tính thanh toán'}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div>
                  <span className="text-emerald-800/80">Trả mỗi tháng</span>
                  <p className="font-num mt-0.5 font-bold text-emerald-950">
                    {formatVND(preview.currentMonthPayment)}
                  </p>
                </div>
                <div>
                  <span className="text-emerald-800/80">Lãi kỳ tới</span>
                  <p className="font-num mt-0.5 font-bold text-amber-800">
                    {formatVND(preview.currentMonthInterest)}
                  </p>
                </div>
                <div>
                  <span className="text-emerald-800/80">
                    {flexible ? 'Ước tính hết nợ' : 'Còn lại'}
                  </span>
                  <p className="font-num mt-0.5 font-bold text-emerald-950">
                    {preview.remainingMonths} tháng
                  </p>
                </div>
              </div>
            </div>
          )}

          {deferredPreview && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs">
              <p className="font-semibold text-amber-950">
                Dự tính khoản gộp lãi (không trừ vào lương tháng)
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div>
                  <span className="text-amber-900/75">Lãi mỗi tháng</span>
                  <p className="font-num mt-0.5 font-bold text-amber-950">
                    {formatVND(deferredPreview.monthlyInterestEstimate)}
                  </p>
                </div>
                <div>
                  <span className="text-amber-900/75">
                    Lãi gộp ({deferredPreview.monthsElapsed} tháng)
                  </span>
                  <p className="font-num mt-0.5 font-bold text-red-700">
                    {formatVND(deferredPreview.accruedInterest)}
                  </p>
                </div>
                <div>
                  <span className="text-amber-900/75">Tổng tất toán</span>
                  <p className="font-num mt-0.5 font-bold text-amber-950">
                    {formatVND(deferredPreview.totalPayoffNeeded)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              {editingLoan ? 'Lưu thay đổi' : 'Lưu khoản nợ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

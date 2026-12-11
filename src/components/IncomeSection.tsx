import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Gift, Plus, Trash2, Wallet } from 'lucide-react';
import type { ExtraIncomeItem, IncomeCategory } from '../types/finance';
import {
  addMonths,
  formatMonthFull,
  formatVND,
  INCOME_CATEGORY_LABELS,
} from '../utils/finance';

interface IncomeSectionProps {
  selectedMonth: string;
  baseMonthlySalary: number;
  salaryOverride?: number;
  extraIncomes: ExtraIncomeItem[];
  onChangeBaseSalary: (amount: number) => void;
  onChangeMonthSalaryOverride: (month: string, amount: number | undefined) => void;
  onAddExtraIncome: (item: ExtraIncomeItem) => void;
  onDeleteExtraIncome: (item: ExtraIncomeItem) => void;
}

export const IncomeSection: React.FC<IncomeSectionProps> = ({
  selectedMonth,
  baseMonthlySalary,
  salaryOverride,
  extraIncomes,
  onChangeBaseSalary,
  onChangeMonthSalaryOverride,
  onAddExtraIncome,
  onDeleteExtraIncome,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncomeCategory>('side_job');
  const [amountInput, setAmountInput] = useState('');
  const [month, setMonth] = useState(selectedMonth);
  const [recurringMonthly, setRecurringMonthly] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setMonth(selectedMonth);
  }, [selectedMonth]);

  const monthOptions = useMemo(() => {
    const opts: string[] = [];
    for (let i = -3; i <= 24; i++) {
      opts.push(addMonths(selectedMonth, i));
    }
    return opts;
  }, [selectedMonth]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
    if (!title.trim()) {
      setFormError('Vui lòng nhập tên khoản thu nhập hoặc thưởng.');
      return;
    }
    if (amount <= 0) {
      setFormError('Số tiền phải lớn hơn 0.');
      return;
    }
    onAddExtraIncome({
      id: `inc-${Date.now()}`,
      title: title.trim(),
      category,
      amount,
      month: month || selectedMonth,
      recurringMonthly: category === 'side_job' ? recurringMonthly : false,
    });
    setTitle('');
    setAmountInput('');
    setRecurringMonthly(false);
    setFormError('');
  };

  const sideJobs = extraIncomes.filter((i) => i.category === 'side_job');
  const bonuses = extraIncomes.filter((i) => i.category !== 'side_job');

  return (
    <section aria-labelledby="income-section-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Lương hàng tháng & Form thêm việc làm thêm / thưởng */}
      <div className="space-y-6 lg:col-span-5">
        {/* Monthly Salary Card — Meadow Sage */}
        <div className="overflow-hidden rounded-2xl border border-[#CCE2D4] bg-white">
          <div className="border-b border-[#DFF0E5] bg-[#EFF7F2] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DDF0E4] text-[#245943]">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 id="income-section-heading" className="text-base font-bold text-[#1A3528]">
                Tiền lương hàng tháng
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#4C6859]">
              Mọi số liệu bạn nhập sẽ tự động lưu ngay trên thiết bị.
            </p>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="base-salary-input"
                  className="block text-xs font-semibold text-[#2E4237]"
                >
                  Lương cứng hàng tháng (VND)
                </label>
                <span className="font-num text-xs font-semibold text-[#1E5A3F]">
                  {formatVND(baseMonthlySalary)}
                </span>
              </div>
              <input
                id="base-salary-input"
                type="number"
                inputMode="numeric"
                min={0}
                step={500000}
                value={baseMonthlySalary}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  onChangeBaseSalary(val);
                }}
                className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-sm font-medium text-[#182820] focus:border-[#245943] focus:outline-none"
              />
            </div>

            <div className="border-t border-[#EAF0E8] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="override-salary-input"
                  className="block text-xs font-semibold text-[#2E4237]"
                >
                  Điều chỉnh riêng cho {formatMonthFull(selectedMonth)}
                </label>
                {salaryOverride !== undefined && (
                  <button
                    type="button"
                    onClick={() => onChangeMonthSalaryOverride(selectedMonth, undefined)}
                    className="text-xs font-medium text-[#55685E] underline hover:text-[#182820]"
                  >
                    Dùng mức mặc định
                  </button>
                )}
              </div>
              <input
                id="override-salary-input"
                type="number"
                inputMode="numeric"
                min={0}
                step={500000}
                placeholder={`Mặc định: ${formatVND(baseMonthlySalary)}`}
                value={salaryOverride ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) {
                    onChangeMonthSalaryOverride(selectedMonth, undefined);
                  } else {
                    onChangeMonthSalaryOverride(selectedMonth, Math.max(0, Number(raw) || 0));
                  }
                }}
                className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-sm text-[#182820] placeholder:text-[#899B91] focus:border-[#245943] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Add Side Job or Bonus Form */}
        <div className="rounded-2xl border border-[#DCE4DA] bg-white p-5 sm:p-6">
          <h3 className="text-base font-bold text-[#182820]">
            Thêm Việc làm thêm / Thưởng Tết &amp; Thưởng ngoài
          </h3>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#EBC4BC] bg-[#FDF2F0] px-3.5 py-2 text-xs font-medium text-[#9B3426]"
              >
                {formError}
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-[#2E4237]">Loại thu nhập</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-[#E2E9E1] bg-[#F3F6F2] p-1">
                {(['side_job', 'tet_bonus', 'other_bonus'] as IncomeCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      category === cat
                        ? cat === 'side_job'
                          ? 'bg-[#E3F1F7] text-[#1D5D75] font-semibold'
                          : 'bg-[#FAF0D5] text-[#855B15] font-semibold'
                        : 'text-[#55685E] hover:text-[#182820]'
                    }`}
                  >
                    {cat === 'side_job'
                      ? 'Làm thêm'
                      : cat === 'tet_bonus'
                      ? 'Thưởng Tết'
                      : 'Thưởng ngoài'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="income-title" className="block text-xs font-semibold text-[#2E4237]">
                Tên khoản thu
              </label>
              <input
                id="income-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  category === 'side_job'
                    ? 'Ví dụ: Chạy xe, Freelance, Bán hàng'
                    : category === 'tet_bonus'
                    ? 'Ví dụ: Thưởng Tết Dương / Âm lịch'
                    : 'Ví dụ: Thưởng dự án, Hoa hồng'
                }
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-sm text-[#182820] placeholder:text-[#899B91] focus:border-[#245943] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-baseline justify-between gap-1">
                  <label
                    htmlFor="income-amount"
                    className="block text-xs font-semibold text-[#2E4237]"
                  >
                    Số tiền (VND)
                  </label>
                  {Number(amountInput.replace(/[^\d]/g, '')) > 0 && (
                    <span className="font-num text-[11px] font-semibold text-[#225E44]">
                      {formatVND(Number(amountInput.replace(/[^\d]/g, '')))}
                    </span>
                  )}
                </div>
                <input
                  id="income-amount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100000}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="3000000"
                  className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-sm text-[#182820] placeholder:text-[#899B91] focus:border-[#245943] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="income-month"
                  className="block text-xs font-semibold text-[#2E4237]"
                >
                  Tháng nhận
                </label>
                <select
                  id="income-month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="font-num mt-1.5 w-full min-h-[44px] rounded-xl border border-[#D4DFD7] bg-white px-3 py-2 text-sm text-[#182820] focus:border-[#245943] focus:outline-none"
                >
                  {monthOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatMonthFull(opt)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {category === 'side_job' && (
              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[#34493E]">
                <input
                  type="checkbox"
                  checked={recurringMonthly}
                  onChange={(e) => setRecurringMonthly(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C6D4C9] text-[#245943] focus:ring-[#245943]"
                />
                <span>Lặp lại hàng tháng từ {formatMonthFull(month || selectedMonth)}</span>
              </label>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#245943] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1B4735]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm vào thu nhập</span>
            </button>
          </form>
        </div>
      </div>

      {/* Right: Danh sách Việc làm thêm (River Stream) & Thưởng (Sunlit Marigold) */}
      <div className="space-y-6 lg:col-span-7">
        {/* Side Jobs List — Clear Stream Blue */}
        <div className="overflow-hidden rounded-2xl border border-[#CEE1EC] bg-white">
          <div className="flex items-center justify-between border-b border-[#DFECF4] bg-[#EFF6FA] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DDEEF6] text-[#216982]">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#1A3442]">Việc làm thêm</h3>
            </div>
            <span className="font-num text-xs font-semibold text-[#3C6678]">
              {sideJobs.length} khoản
            </span>
          </div>

          {sideJobs.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-[#55685E]">
              Chưa có khoản thu nhập làm thêm nào.
            </p>
          ) : (
            <ul className="divide-y divide-[#EAF1F5]">
              {sideJobs.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#182820]">{item.title}</p>
                    <p className="mt-0.5 text-xs text-[#55685E]">
                      <span>{formatMonthFull(item.month)}</span>
                      {item.recurringMonthly && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-medium text-[#216982]">Lặp lại hàng tháng</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-num text-sm font-bold text-[#216982]">
                      +{formatVND(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExtraIncome(item)}
                      aria-label={`Xóa '${item.title}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE4DA] text-[#5F7469] hover:border-[#EBC4BC] hover:bg-[#FDF2F0] hover:text-[#B84637]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Tet & Other Bonuses List — Sunlit Honey */}
        <div className="overflow-hidden rounded-2xl border border-[#E8DCB6] bg-white">
          <div className="flex items-center justify-between border-b border-[#F0E6C8] bg-[#FBF7E9] p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4E7BE] text-[#946616]">
                <Gift className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#3D2E10]">
                Thưởng Tết &amp; Thưởng bên ngoài
              </h3>
            </div>
            <span className="font-num text-xs font-semibold text-[#856222]">
              {bonuses.length} khoản
            </span>
          </div>

          {bonuses.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-[#6B5733]">
              Chưa có khoản thưởng Tết hay thưởng ngoài nào.
            </p>
          ) : (
            <ul className="divide-y divide-[#F3ECDA]">
              {bonuses.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#182820]">{item.title}</p>
                    <p className="mt-0.5 text-xs text-[#6B5733]">
                      <span>{INCOME_CATEGORY_LABELS[item.category]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatMonthFull(item.month)}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-num text-sm font-bold text-[#9A6B22]">
                      +{formatVND(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteExtraIncome(item)}
                      aria-label={`Xóa '${item.title}'`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DDBE] text-[#7E6A46] hover:border-[#EBC4BC] hover:bg-[#FDF2F0] hover:text-[#B84637]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import type { MonthCashflow } from '../types/finance';
import { formatCompactVND, formatMonthFull, formatVND } from '../utils/finance';

interface FinanceChartsProps {
  cashflow: MonthCashflow;
  selectedMonth: string;
  monthlyRemainingPrincipal: number;
  monthlyPaidSoFar: number;
  deferredPayoffTotal: number;
  deferredPaidSoFar: number;
}

interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface InteractiveDonutProps {
  title: string;
  subtitle: string;
  centerLabel: string;
  slices: DonutSlice[];
  ariaLabel: string;
}

const InteractiveDonutChart: React.FC<InteractiveDonutProps> = ({
  title,
  subtitle,
  centerLabel,
  slices,
  ariaLabel,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const activeSlice = slices.find((s) => s.id === activeId) ?? null;

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  const nonZeroSlices = slices.filter((s) => s.value > 0);
  let cumulativeFraction = 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      </div>

      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        {/* Circular Donut SVG */}
        <div className="relative h-[180px] w-[180px] shrink-0">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={ariaLabel}
          >
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth={24}
            />
            {total > 0 &&
              nonZeroSlices.map((slice) => {
                const fraction = slice.value / total;
                const gapLen = nonZeroSlices.length > 1 ? 2.5 : 0;
                const segLen = Math.max(2, fraction * circumference - gapLen);
                const offset = -cumulativeFraction * circumference;
                cumulativeFraction += fraction;
                const isActive = activeId === slice.id;

                return (
                  <circle
                    key={slice.id}
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isActive ? 29 : 24}
                    strokeDasharray={`${segLen} ${circumference}`}
                    strokeDashoffset={offset}
                    className="cursor-pointer transition-all duration-150"
                    onMouseEnter={() => setActiveId(slice.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                  />
                );
              })}
          </svg>

          {/* Center Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <span className="line-clamp-2 text-[11px] font-medium text-slate-500">
              {activeSlice ? activeSlice.label : centerLabel}
            </span>
            <span className="font-num mt-0.5 text-sm font-extrabold text-slate-900">
              {activeSlice ? formatCompactVND(activeSlice.value) : formatCompactVND(total)}
            </span>
            {activeSlice && total > 0 && (
              <span className="font-num text-[11px] font-semibold text-slate-600">
                {Math.round((activeSlice.value / total) * 100)}%
              </span>
            )}
          </div>
        </div>

        {/* Clean Interactive Legend */}
        <ul className="w-full flex-1 space-y-2">
          {slices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            const isActive = activeId === slice.id;
            return (
              <li key={slice.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveId(slice.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors ${
                    isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-medium text-slate-700">{slice.label}</span>
                  </span>
                  <span className="font-num flex items-baseline gap-1.5 shrink-0">
                    <span className="font-semibold text-slate-900">
                      {formatVND(slice.value)}
                    </span>
                    <span className="w-9 text-right text-[11px] text-slate-500">({pct}%)</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export const FinanceCharts: React.FC<FinanceChartsProps> = ({
  cashflow,
  selectedMonth,
  monthlyRemainingPrincipal,
  monthlyPaidSoFar,
  deferredPayoffTotal,
  deferredPaidSoFar,
}) => {
  const monthLabel = formatMonthFull(selectedMonth);

  const cashflowAndDebtSlices: DonutSlice[] = [
    { id: 'salary', label: 'Mục lương', value: cashflow.baseSalary, color: '#059669' },
    { id: 'side_job', label: 'Làm thêm', value: cashflow.sideJobIncome, color: '#0EA5E9' },
    { id: 'bonus', label: 'Mục thưởng', value: cashflow.bonusIncome, color: '#F59E0B' },
    { id: 'pay_month', label: 'Mục trả tháng này', value: cashflow.totalLoanPayment, color: '#DC2626' },
    {
      id: 'not_due',
      label: 'Mục chưa cần trả',
      value: deferredPayoffTotal,
      color: '#7C3AED',
    },
  ];

  const totalPaidCombined = monthlyPaidSoFar + deferredPaidSoFar;
  const remainingMonthlyAfterThisMonth = Math.max(
    0,
    monthlyRemainingPrincipal - cashflow.totalLoanPrincipal
  );

  const debtBreakdownSlices: DonutSlice[] = [
    { id: 'paid', label: 'Đã trả', value: totalPaidCombined, color: '#059669' },
    {
      id: 'due_now',
      label: 'Mục trả tháng này',
      value: cashflow.totalLoanPayment,
      color: '#DC2626',
    },
    {
      id: 'monthly_left',
      label: 'Dư nợ trả hàng tháng còn lại',
      value: remainingMonthlyAfterThisMonth,
      color: '#334155',
    },
    {
      id: 'deferred_not_due',
      label: 'Mục chưa cần trả (Gộp lãi)',
      value: deferredPayoffTotal,
      color: '#D97706',
    },
  ];

  return (
    <section
      aria-label="Biểu đồ tròn thu nhập và khoản nợ"
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      <InteractiveDonutChart
        title={`Biểu đồ tròn Thu nhập, Trả nợ & Chưa cần trả (${monthLabel})`}
        subtitle="Hiển thị đầy đủ mục lương, làm thêm, thưởng, mục trả tháng và mục chưa cần trả"
        centerLabel="Tổng cơ cấu"
        slices={cashflowAndDebtSlices}
        ariaLabel="Biểu đồ tròn cơ cấu lương, thưởng, làm thêm, mục trả và mục chưa cần trả"
      />

      <InteractiveDonutChart
        title={`Biểu đồ tròn Tiến độ Trả nợ & Nợ còn lại (${monthLabel})`}
        subtitle="So sánh số tiền đã trả, tiền phải trả tháng này và phần dư nợ chưa cần trả"
        centerLabel="Tổng nợ & đã trả"
        slices={debtBreakdownSlices}
        ariaLabel="Biểu đồ tròn tiến độ đã trả, phải trả tháng này và dư nợ còn lại"
      />
    </section>
  );
};

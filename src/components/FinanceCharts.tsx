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
  cardBorderClass: string;
  headerBgClass: string;
  headerBorderClass: string;
}

const InteractiveDonutChart: React.FC<InteractiveDonutProps> = ({
  title,
  subtitle,
  centerLabel,
  slices,
  ariaLabel,
  cardBorderClass,
  headerBgClass,
  headerBorderClass,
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
    <div className={`overflow-hidden rounded-2xl border bg-white ${cardBorderClass}`}>
      <div className={`border-b px-5 py-4 sm:px-6 ${headerBgClass} ${headerBorderClass}`}>
        <h2 className="text-base font-bold text-[#182820]">{title}</h2>
        <p className="mt-0.5 text-xs text-[#55685E]">{subtitle}</p>
      </div>

      <div className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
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
              stroke="#EAF0E8"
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
            <span className="line-clamp-2 text-[11px] font-medium text-[#55685E]">
              {activeSlice ? activeSlice.label : centerLabel}
            </span>
            <span className="font-num mt-0.5 text-sm font-extrabold text-[#182820]">
              {activeSlice ? formatCompactVND(activeSlice.value) : formatCompactVND(total)}
            </span>
            {activeSlice && total > 0 && (
              <span className="font-num text-[11px] font-semibold text-[#4A5E53]">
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
                    isActive ? 'bg-[#EDF3EC]' : 'hover:bg-[#F5F8F4]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate font-medium text-[#34493E]">{slice.label}</span>
                  </span>
                  <span className="font-num flex items-baseline gap-1.5 shrink-0">
                    <span className="font-semibold text-[#182820]">
                      {formatVND(slice.value)}
                    </span>
                    <span className="w-9 text-right text-[11px] text-[#5B7065]">({pct}%)</span>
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

  // Soft Nature Donut Palette: Forest Pine, River Stream, Sunlit Marigold, Clay Rose, Wisteria Mist
  const cashflowAndDebtSlices: DonutSlice[] = [
    { id: 'salary', label: 'Mục lương', value: cashflow.baseSalary, color: '#2E7D5B' },
    { id: 'side_job', label: 'Làm thêm', value: cashflow.sideJobIncome, color: '#2B8A9E' },
    { id: 'bonus', label: 'Mục thưởng', value: cashflow.bonusIncome, color: '#D4952A' },
    { id: 'pay_month', label: 'Mục trả tháng này', value: cashflow.totalLoanPayment, color: '#C85A4A' },
    {
      id: 'not_due',
      label: 'Mục chưa cần trả',
      value: deferredPayoffTotal,
      color: '#7E6FA1',
    },
  ];

  const totalPaidCombined = monthlyPaidSoFar + deferredPaidSoFar;
  const remainingMonthlyAfterThisMonth = Math.max(
    0,
    monthlyRemainingPrincipal - cashflow.totalLoanPrincipal
  );

  const debtBreakdownSlices: DonutSlice[] = [
    { id: 'paid', label: 'Đã trả', value: totalPaidCombined, color: '#2E7D5B' },
    {
      id: 'due_now',
      label: 'Mục trả tháng này',
      value: cashflow.totalLoanPayment,
      color: '#C85A4A',
    },
    {
      id: 'monthly_left',
      label: 'Dư nợ trả hàng tháng còn lại',
      value: remainingMonthlyAfterThisMonth,
      color: '#4A6572',
    },
    {
      id: 'deferred_not_due',
      label: 'Mục chưa cần trả (Gộp lãi)',
      value: deferredPayoffTotal,
      color: '#C98A2C',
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
        cardBorderClass="border-[#D2E3D8]"
        headerBgClass="bg-[#F3F9F5]"
        headerBorderClass="border-[#E0EDE5]"
      />

      <InteractiveDonutChart
        title={`Biểu đồ tròn Tiến độ Trả nợ & Nợ còn lại (${monthLabel})`}
        subtitle="So sánh số tiền đã trả, tiền phải trả tháng này và phần dư nợ chưa cần trả"
        centerLabel="Tổng nợ & đã trả"
        slices={debtBreakdownSlices}
        ariaLabel="Biểu đồ tròn tiến độ đã trả, phải trả tháng này và dư nợ còn lại"
        cardBorderClass="border-[#D4E2EB]"
        headerBgClass="bg-[#F2F7FA]"
        headerBorderClass="border-[#E1ECF2]"
      />
    </section>
  );
};

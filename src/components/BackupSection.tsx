import React, { useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FileUp,
  HardDrive,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { FinanceState } from '../types/finance';
import { isValidFinanceState } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface BackupSectionProps {
  state: FinanceState;
  onReplaceState: (next: FinanceState) => void;
  onResetEmpty: () => void;
  onResetSeed: () => void;
}

type PendingAction =
  | { type: 'json_import'; nextState: FinanceState }
  | { type: 'reset_empty' }
  | { type: 'reset_seed' }
  | null;

export const BackupSection: React.FC<BackupSectionProps> = ({
  state,
  onReplaceState,
  onResetEmpty,
  onResetSeed,
}) => {
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleConfirmPending = () => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    setErrorMessage('');

    if (action.type === 'reset_empty') {
      onResetEmpty();
      setStatusMessage('Đã tạo sổ trống mới trên máy.');
      return;
    }

    if (action.type === 'reset_seed') {
      onResetSeed();
      setStatusMessage('Đã khôi phục dữ liệu mẫu ban đầu.');
      return;
    }

    if (action.type === 'json_import') {
      onReplaceState(action.nextState);
      setStatusMessage('Đã nhập dữ liệu từ tệp sao lưu và lưu tự động trên máy.');
    }
  };

  const handleExportJson = () => {
    setErrorMessage('');
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-no-luong-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Đã xuất tệp sao lưu (.json) về thiết bị.');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    setStatusMessage('');
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidFinanceState(parsed)) {
        setErrorMessage('Tệp không hợp lệ hoặc không đúng cấu trúc sao lưu Sổ Nợ & Lương.');
        return;
      }
      setPendingAction({ type: 'json_import', nextState: parsed });
    } catch {
      setErrorMessage('Không đọc được tệp sao lưu. Vui lòng chọn đúng tệp .json đã xuất từ app.');
    }
  };

  const formattedUpdatedAt = new Date(state.updatedAt).toLocaleString('vi-VN');

  const getDialogProps = () => {
    if (!pendingAction) return { open: false, title: '', description: '' };
    switch (pendingAction.type) {
      case 'json_import':
        return {
          open: true,
          title: 'Nhập dữ liệu từ tệp sao lưu?',
          description: `Dữ liệu hiện tại trên máy sẽ được thay thế bằng ${pendingAction.nextState.loans.length} khoản vay và ${pendingAction.nextState.extraIncomes.length} khoản thu nhập từ tệp.`,
          confirmLabel: 'Nhập dữ liệu',
          tone: 'danger' as const,
        };
      case 'reset_empty':
        return {
          open: true,
          title: 'Xóa toàn bộ dữ liệu để nhập mới?',
          description:
            'Mọi khoản vay, lương và thưởng hiện tại trên máy sẽ được đặt về trống (0 đ).',
          confirmLabel: 'Tạo sổ trống',
          tone: 'danger' as const,
        };
      case 'reset_seed':
        return {
          open: true,
          title: 'Khôi phục dữ liệu mẫu?',
          description:
            'Dữ liệu hiện tại trên máy sẽ được thay thế bằng bộ dữ liệu mẫu để tham khảo.',
          confirmLabel: 'Khôi phục mẫu',
          tone: 'primary' as const,
        };
    }
  };

  const dialogProps = getDialogProps();

  return (
    <section aria-labelledby="backup-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Export / Import File Backup Card — Meadow Sage */}
      <div className="overflow-hidden rounded-2xl border border-[#CCE2D4] bg-white">
        <div className="border-b border-[#DFF0E5] bg-[#EFF7F2] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DDF0E4] text-[#245943]">
              <FileJson className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 id="backup-heading" className="text-lg font-bold text-[#1A3528]">
              Xuất &amp; Nhập file sao lưu
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4C6859]">
            Xuất toàn bộ sổ nợ, lương và thưởng ra tệp <span className="font-semibold text-[#1A3528]">.json</span> để gửi qua Zalo, lưu trong máy hoặc chuyển sang điện thoại khác — không cần đăng nhập tài khoản nào.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          {statusMessage && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-[#BBDAC6] bg-[#EBF6EF] px-3.5 py-2.5 text-xs font-medium text-[#1D543C]"
            >
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#EBC4BC] bg-[#FDF2F0] px-3.5 py-2.5 text-xs font-medium text-[#9B3426]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#245943] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1B4735]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Xuất file sao lưu (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4DFD7] bg-white px-4 py-2 text-sm font-semibold text-[#2E4237] transition-colors hover:bg-[#F3F6F2]"
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Nhập từ file (.json)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileImport}
              className="hidden"
              aria-label="Chọn tệp sao lưu JSON"
            />
          </div>

          <p className="mt-4 border-t border-[#EAF0E8] pt-3.5 text-xs leading-relaxed text-[#55685E]">
            Mẹo đổi điện thoại: Bấm <strong className="text-[#182820]">Xuất file sao lưu</strong> ở máy cũ → gửi tệp qua Zalo/AirDrop sang máy mới → mở app bấm <strong className="text-[#182820]">Nhập từ file</strong> là xong ngay.
          </p>
        </div>
      </div>

      {/* Local Storage Card — Misty River Stone */}
      <div className="overflow-hidden rounded-2xl border border-[#D3E2EB] bg-white">
        <div className="border-b border-[#E1ECF2] bg-[#EFF5F8] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DEEBF2] text-[#355B70]">
              <HardDrive className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#1A3240]">Lưu trữ cục bộ trên máy</h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4C6878]">
            Tất cả khoản vay, ngày đã trả, lương cứng, việc làm thêm và thưởng đều tự động lưu ngay vào bộ nhớ thiết bị khi bạn nhập — dùng hoàn toàn offline, không gửi dữ liệu lên máy chủ ngoài.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-3 gap-3 border-b border-[#E8EFF3] pb-4 text-xs">
            <div>
              <span className="text-[#55685E]">Khoản vay</span>
              <p className="font-num mt-0.5 text-sm font-bold text-[#182820]">
                {state.loans.length}
              </p>
            </div>
            <div>
              <span className="text-[#55685E]">Thu nhập ngoài</span>
              <p className="font-num mt-0.5 text-sm font-bold text-[#182820]">
                {state.extraIncomes.length}
              </p>
            </div>
            <div>
              <span className="text-[#55685E]">Lưu gần nhất</span>
              <p className="font-num mt-0.5 text-xs font-semibold text-[#34493E]">
                {formattedUpdatedAt}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPendingAction({ type: 'reset_empty' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EBC4BC] bg-white px-3.5 py-2 text-xs font-medium text-[#B84637] transition-colors hover:bg-[#FDF2F0]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa hết để nhập sổ mới</span>
            </button>
            <button
              type="button"
              onClick={() => setPendingAction({ type: 'reset_seed' })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4DFD7] bg-white px-3.5 py-2 text-xs font-medium text-[#34493E] transition-colors hover:bg-[#F3F6F2]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nạp dữ liệu mẫu</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={dialogProps.open}
        title={dialogProps.title}
        description={dialogProps.description}
        confirmLabel={dialogProps.confirmLabel}
        tone={dialogProps.tone}
        onConfirm={handleConfirmPending}
        onCancel={() => setPendingAction(null)}
      />
    </section>
  );
};

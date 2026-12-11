import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CloudUpload,
  Download,
  FileUp,
  HardDrive,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { FinanceState } from '../types/finance';
import {
  deleteDriveBackup,
  findDriveBackup,
  getAccessToken,
  googleSignIn,
  initAuth,
  loadBackupFromDrive,
  logoutGoogle,
  saveBackupToDrive,
  type DriveBackupMeta,
} from '../services/driveBackup';
import { isValidFinanceState } from '../utils/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface BackupSectionProps {
  state: FinanceState;
  onReplaceState: (next: FinanceState) => void;
  onResetEmpty: () => void;
  onResetSeed: () => void;
}

type PendingAction =
  | { type: 'drive_overwrite'; meta: DriveBackupMeta }
  | { type: 'drive_restore'; meta: DriveBackupMeta }
  | { type: 'drive_delete'; meta: DriveBackupMeta }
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
  const [user, setUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getAccessToken()));
  const [driveMeta, setDriveMeta] = useState<DriveBackupMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setHasToken(true);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setHasToken(false);
      }
    );
    return () => unsub();
  }, []);

  const refreshDriveStatus = async () => {
    setBusy(true);
    setErrorMessage('');
    try {
      const found = await findDriveBackup();
      setDriveMeta(found);
      setStatusMessage(
        found
          ? `Đã tìm thấy bản sao lưu trên Drive (${found.name}).`
          : 'Chưa có bản sao lưu nào trên Google Drive của bạn.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi kiểm tra Google Drive.');
      if (!getAccessToken()) setHasToken(false);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setHasToken(true);
      const found = await findDriveBackup();
      setDriveMeta(found);
      setStatusMessage('Đã kết nối Google Drive thành công.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Đăng nhập Google chưa hoàn tất.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRequestDriveBackup = async () => {
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const existing = await findDriveBackup();
      if (existing) {
        setDriveMeta(existing);
        setPendingAction({ type: 'drive_overwrite', meta: existing });
      } else {
        const created = await saveBackupToDrive(state);
        setDriveMeta(created);
        setStatusMessage('Đã tạo bản sao lưu mới lên Google Drive của bạn.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể sao lưu lên Drive.');
      if (!getAccessToken()) setHasToken(false);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPending = async () => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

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
      setStatusMessage('Đã nhập dữ liệu từ tệp JSON và lưu tự động trên máy.');
      return;
    }

    setBusy(true);
    setErrorMessage('');
    try {
      if (action.type === 'drive_overwrite') {
        const updated = await saveBackupToDrive(state, action.meta.id);
        setDriveMeta(updated);
        setStatusMessage('Đã cập nhật bản sao lưu mới nhất lên Google Drive.');
      } else if (action.type === 'drive_restore') {
        const restored = await loadBackupFromDrive(action.meta.id);
        onReplaceState(restored);
        setStatusMessage('Đã khôi phục toàn bộ dữ liệu từ Google Drive về máy.');
      } else if (action.type === 'drive_delete') {
        await deleteDriveBackup(action.meta.id);
        setDriveMeta(null);
        setStatusMessage('Đã xóa bản sao lưu trên Google Drive.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Thao tác Google Drive thất bại.');
      if (!getAccessToken()) setHasToken(false);
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `so-no-luong-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Đã tải tệp sao lưu JSON về thiết bị.');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage('');
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isValidFinanceState(parsed)) {
        setErrorMessage('Tệp JSON không hợp lệ hoặc không đúng cấu trúc Sổ Nợ & Lương.');
        return;
      }
      setPendingAction({ type: 'json_import', nextState: parsed });
    } catch {
      setErrorMessage('Không đọc được tệp JSON. Vui lòng kiểm tra lại tệp.');
    }
  };

  const formattedUpdatedAt = new Date(state.updatedAt).toLocaleString('vi-VN');

  const getDialogProps = () => {
    if (!pendingAction) return { open: false, title: '', description: '' };
    switch (pendingAction.type) {
      case 'drive_overwrite':
        return {
          open: true,
          title: 'Ghi đè bản sao lưu trên Google Drive?',
          description: `Bản sao lưu '${pendingAction.meta.name}' trên Google Drive sẽ được cập nhật bằng dữ liệu hiện tại trên máy bạn.`,
          confirmLabel: 'Cập nhật Drive',
          tone: 'primary' as const,
        };
      case 'drive_restore':
        return {
          open: true,
          title: 'Khôi phục dữ liệu từ Google Drive?',
          description: `Toàn bộ khoản vay, lương và thưởng hiện tại trên máy sẽ được thay thế bằng bản sao lưu '${pendingAction.meta.name}' từ Google Drive.`,
          confirmLabel: 'Khôi phục về máy',
          tone: 'danger' as const,
        };
      case 'drive_delete':
        return {
          open: true,
          title: 'Xóa bản sao lưu trên Google Drive?',
          description: `Tệp '${pendingAction.meta.name}' trên Google Drive sẽ bị xóa vĩnh viễn. Dữ liệu đang lưu trên máy của bạn vẫn được giữ nguyên.`,
          confirmLabel: 'Xóa trên Drive',
          tone: 'danger' as const,
        };
      case 'json_import':
        return {
          open: true,
          title: 'Nhập dữ liệu từ tệp JSON?',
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
      {/* Google Drive Backup Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="backup-heading" className="text-lg font-bold text-slate-900">
              Sao lưu lên Google Drive cá nhân
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Dữ liệu chính luôn lưu tức thì trên thiết bị. Kết nối Google Drive khi bạn muốn giữ bản dự phòng riêng hoặc chuyển sang điện thoại khác.
            </p>
          </div>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {!hasToken ? (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-600">
              {user
                ? `Đã từng đăng nhập với ${user.email}. Hãy xác nhận lại để kết nối Google Drive trong phiên này.`
                : 'Đăng nhập bằng tài khoản Google của bạn để bật sao lưu Drive.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="mt-3 inline-flex min-h-[44px] items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user?.displayName || 'Tài khoản Google'}
                </p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logoutGoogle();
                  setUser(null);
                  setHasToken(false);
                  setDriveMeta(null);
                  setStatusMessage('Đã ngắt kết nối Google Drive.');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>

            {driveMeta && (
              <div className="text-xs text-slate-600">
                Bản sao lưu trên Drive: <strong className="text-slate-900">{driveMeta.name}</strong>
                <span aria-hidden="true"> · </span>
                <span>
                  Cập nhật lúc {new Date(driveMeta.modifiedTime).toLocaleString('vi-VN')}
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleRequestDriveBackup}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>{driveMeta ? 'Cập nhật lên Drive' : 'Sao lưu lên Drive'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={refreshDriveStatus}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Kiểm tra Drive</span>
              </button>

              {driveMeta && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction({ type: 'drive_restore', meta: driveMeta })}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Khôi phục về máy</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction({ type: 'drive_delete', meta: driveMeta })}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Xóa bản Drive</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Local Storage & Offline File Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-5 w-5 text-slate-700" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-900">Lưu trữ cục bộ trên máy</h2>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tất cả khoản vay, lương cứng, việc làm thêm và thưởng đều tự động lưu vào bộ nhớ thiết bị ngay khi bạn nhập.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 py-3.5 text-xs">
          <div>
            <span className="text-slate-500">Khoản vay</span>
            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">{state.loans.length}</p>
          </div>
          <div>
            <span className="text-slate-500">Thu nhập ngoài</span>
            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
              {state.extraIncomes.length}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Lưu gần nhất</span>
            <p className="font-num mt-0.5 text-xs font-semibold text-slate-700">
              {formattedUpdatedAt}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Xuất file JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            <span>Nhập từ file JSON</span>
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

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setPendingAction({ type: 'reset_empty' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xóa hết để nhập sổ mới</span>
          </button>
          <button
            type="button"
            onClick={() => setPendingAction({ type: 'reset_seed' })}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nạp dữ liệu mẫu</span>
          </button>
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

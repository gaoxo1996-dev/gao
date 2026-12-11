import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FinanceState } from '../types/finance';
import { isValidFinanceState } from '../utils/storage';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const BACKUP_FILE_NAME = 'so_no_luong_backup.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface DriveBackupMeta {
  id: string;
  name: string;
  modifiedTime: string;
}

export function initAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Không lấy được quyền truy cập Google Drive.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'tên miền hiện tại';
      throw new Error(
        `Tên miền "${host}" chưa được cấp phép đăng nhập Google. Vào Firebase Console → Authentication → Settings → Authorized domains và thêm "${host}".`
      );
    }
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Bạn đã đóng cửa sổ đăng nhập Google.');
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logoutGoogle(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

async function ensureToken(): Promise<string> {
  if (!cachedAccessToken) {
    throw new Error('Phiên Google Drive đã hết hạn. Vui lòng đăng nhập lại bằng Google.');
  }
  return cachedAccessToken;
}

export async function findDriveBackup(): Promise<DriveBackupMeta | null> {
  const token = await ensureToken();
  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new Error('Phiên Google Drive hết hạn. Vui lòng đăng nhập lại.');
    }
    throw new Error('Không thể kiểm tra tệp sao lưu trên Google Drive.');
  }
  const data = (await res.json()) as { files?: DriveBackupMeta[] };
  return data.files?.[0] ?? null;
}

export async function saveBackupToDrive(
  state: FinanceState,
  existingFileId?: string
): Promise<DriveBackupMeta> {
  const token = await ensureToken();
  const content = JSON.stringify(state, null, 2);

  if (existingFileId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media&fields=id,name,modifiedTime`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: content,
      }
    );
    if (!res.ok) {
      throw new Error('Cập nhật bản sao lưu trên Google Drive thất bại.');
    }
    return (await res.json()) as DriveBackupMeta;
  }

  const metadata = {
    name: BACKUP_FILE_NAME,
    mimeType: 'application/json',
  };
  const boundary = 'so_no_luong_boundary_' + Date.now();
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!res.ok) {
    throw new Error('Không thể tạo bản sao lưu mới trên Google Drive.');
  }
  return (await res.json()) as DriveBackupMeta;
}

export async function loadBackupFromDrive(fileId: string): Promise<FinanceState> {
  const token = await ensureToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Không thể tải dữ liệu sao lưu từ Google Drive.');
  }
  const data: unknown = await res.json();
  if (!isValidFinanceState(data)) {
    throw new Error('Tệp sao lưu trên Google Drive không đúng định dạng.');
  }
  return data;
}

export async function deleteDriveBackup(fileId: string): Promise<void> {
  const token = await ensureToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Không thể xóa tệp sao lưu trên Google Drive.');
  }
}

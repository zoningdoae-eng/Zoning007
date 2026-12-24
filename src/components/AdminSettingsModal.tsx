import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { SheetConfig } from '../types/hotspot';
import { DEFAULT_SHEET_TABS } from '../services/dataService';
import {
  getFirebaseEnvStatus,
  loginAdminWithEmail,
  loginAdminWithGoogle,
  logoutAdmin,
} from '../services/firebaseAuth';

interface AdminSettingsModalProps {
  isOpen: boolean;
  config: SheetConfig;
  adminEmail: string | null;
  isAuthorizedAdmin: boolean;
  onSaveConfig: (next: SheetConfig) => void;
  onResetConfig: () => void;
  onClose: () => void;
}

export function AdminSettingsModal({
  isOpen,
  config,
  adminEmail,
  isAuthorizedAdmin,
  onSaveConfig,
  onResetConfig,
  onClose,
}: AdminSettingsModalProps) {
  const envStatus = getFirebaseEnvStatus();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [sheetId, setSheetId] = useState(config.sheetId);
  const [tabsText, setTabsText] = useState(config.tabs.join(', '));
  const [autoRefreshHours, setAutoRefreshHours] = useState(
    config.autoRefreshHours
  );
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSheetId(config.sheetId);
    setTabsText(config.tabs.join(', '));
    setAutoRefreshHours(config.autoRefreshHours);
    setAuthError('');
    setSavedNotice('');
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setAuthError('กรุณากรอกอีเมลและรหัสผ่านผู้ดูแลระบบ');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      await loginAdminWithEmail(email, password);
      setPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `เข้าสู่ระบบไม่สำเร็จ: ${err.message}`
          : 'เข้าสู่ระบบไม่สำเร็จ'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await loginAdminWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `เข้าสู่ระบบด้วย Google ไม่สำเร็จ: ${err.message}`
          : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTabs = tabsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    onSaveConfig({
      sheetId: sheetId.trim(),
      gid: config.gid,
      tabs: parsedTabs.length > 0 ? parsedTabs : [...DEFAULT_SHEET_TABS],
      autoRefreshHours: Math.max(1, Math.min(168, Number(autoRefreshHours) || 24)),
    });
    setSavedNotice('บันทึกการตั้งค่าแหล่งข้อมูลและซิงค์ข้อมูลใหม่เรียบร้อยแล้ว');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าแหล่งข้อมูลผู้ดูแลระบบ"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#124E2A]/45 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-[#E2E8E4] max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="text-white px-5 py-4 flex items-center justify-between gap-3"
          style={{
            background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Lock className="w-4.5 h-4.5 text-[#88C588]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold">
                ตั้งค่าแหล่งข้อมูล (Admin)
              </h2>
              <p className="text-xs text-[#E8F5EC] mt-0.5">
                จัดการ Google Sheet ID รายชื่อแท็บรายเดือน และรอบการซิงค์อัตโนมัติ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่าผู้ดูแลระบบ"
            className="p-1.5 rounded-xl hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {/* Case 1: Firebase API Key not configured */}
          {!envStatus.isConfigured && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FEF6E7] border border-[#F3D79B] text-[#7A511D] flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#B07C3C] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1.5">
                  <div className="font-display font-bold text-sm text-[#6B4514]">
                    โหมดอ่านอย่างเดียว (ยังไม่ได้ตั้งค่า Firebase Auth)
                  </div>
                  <p>
                    ระบบซ่อนปุ่มแก้ไขแหล่งข้อมูลอัตโนมัติเนื่องจากยังไม่ได้ตั้งค่าตัวแปร{' '}
                    <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-[#183526]">
                      VITE_FIREBASE_API_KEY
                    </code>{' '}
                    บน Environment Variables แต่ผู้ใช้งานทั่วไปยังสามารถดูรายงาน กราฟ แผนที่ และดาวน์โหลดไฟล์ได้ตามปกติ
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8E4] p-4 space-y-2.5 bg-[#F8FAF9]">
                <h3 className="font-display text-xs font-bold text-[#124E2A]">
                  ค่าเชื่อมต่อปัจจุบัน (Read-Only)
                </h3>
                <div className="text-xs space-y-1.5 text-[#334155]">
                  <div>
                    <span className="text-[#52606D]">Google Sheet ID:</span>{' '}
                    <span className="font-mono text-[#183526]">
                      {config.sheetId || '(ยังไม่ได้กำหนด — ใช้ข้อมูลสำรอง)'}
                    </span>
                  </div>
                  {config.gid && (
                    <div>
                      <span className="text-[#52606D]">Sheet GID:</span>{' '}
                      <span className="font-mono text-[#183526]">{config.gid}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-[#52606D]">รายชื่อแท็บ:</span>{' '}
                    <span className="text-[#183526]">{config.tabs.join(', ')}</span>
                  </div>
                  <div>
                    <span className="text-[#52606D]">Auto-Refresh:</span>{' '}
                    <span className="tabular-nums font-medium text-[#183526]">
                      ทุก {config.autoRefreshHours} ชั่วโมง
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Case 2: Firebase configured, user not logged in */}
          {envStatus.isConfigured && !adminEmail && (
            <div className="space-y-4">
              <p className="text-xs text-[#52606D]">
                กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบที่ได้รับอนุญาตใน{' '}
                <code className="font-mono bg-[#EEF5F0] text-[#124E2A] px-1.5 py-0.5 rounded">
                  VITE_ADMIN_EMAILS
                </code>{' '}
                เพื่อแก้ไขการเชื่อมต่อ Google Sheets
              </p>

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <form onSubmit={handleEmailLogin} className="space-y-3">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-semibold text-[#183526] mb-1"
                  >
                    อีเมลผู้ดูแลระบบ
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@doae.go.th"
                    className="w-full rounded-xl border border-[#DCE5DF] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#347638]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-[#183526] mb-1"
                  >
                    รหัสผ่าน
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#DCE5DF] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#347638]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-xl bg-[#124E2A] hover:bg-[#15532E] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {authLoading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบด้วยอีเมล / รหัสผ่าน'}
                </button>
              </form>

              <div className="relative text-center">
                <div className="border-t border-[#E2E8E4]" />
                <span className="bg-white px-2 text-[11px] text-[#52606D] relative -top-2.5">
                  หรือ
                </span>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full py-2.5 rounded-xl border border-[#DCE5DF] hover:bg-[#F5F7F6] text-[#183526] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                เข้าสู่ระบบด้วยบัญชี Google (Google Sign-In)
              </button>
            </div>
          )}

          {/* Case 3: Logged in, but email NOT in VITE_ADMIN_EMAILS */}
          {envStatus.isConfigured && adminEmail && !isAuthorizedAdmin && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-display font-bold text-sm">
                    บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ
                  </div>
                  <p>
                    บัญชี <strong className="font-mono">{adminEmail}</strong> ไม่อยู่ในรายการ{' '}
                    <code className="font-mono bg-red-100 px-1 rounded">
                      VITE_ADMIN_EMAILS
                    </code>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => logoutAdmin()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE5DF] text-xs font-semibold text-[#334155] hover:bg-[#F5F7F6] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          )}

          {/* Case 4: Authorized Admin */}
          {envStatus.isConfigured && adminEmail && isAuthorizedAdmin && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#EAF5EE] border border-[#C8DBC9] text-[#124E2A] text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#347638] shrink-0" />
                  <span className="truncate">
                    ผู้ดูแลระบบ: <strong className="font-mono">{adminEmail}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => logoutAdmin()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#C8DBC9] text-[#124E2A] hover:bg-[#EAF5EE] cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>ออก</span>
                </button>
              </div>

              {savedNotice && (
                <div className="p-3 rounded-xl bg-[#EAF5EE] border border-[#88C588] text-xs text-[#124E2A] font-medium">
                  {savedNotice}
                </div>
              )}

              <div>
                <label
                  htmlFor="cfg-sheet-id"
                  className="block text-xs font-semibold text-[#183526] mb-1"
                >
                  Google Sheet ID (Override ไว้ใน localStorage)
                </label>
                <input
                  id="cfg-sheet-id"
                  type="text"
                  value={sheetId}
                  onChange={(e) => setSheetId(e.target.value)}
                  placeholder="เช่น 1AbCdEfGhIjKlMnOpQrStUvWxYz..."
                  className="w-full rounded-xl border border-[#DCE5DF] px-3 py-2 text-xs font-mono text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
                />
                <p className="text-[11px] text-[#52606D] mt-1">
                  ต้องตั้งค่าแชร์ไฟล์ Google Sheets เป็น &quot;ทุกคนที่มีลิงก์สามารถดูได้ (Viewer)&quot;
                </p>
              </div>

              <div>
                <label
                  htmlFor="cfg-tabs"
                  className="block text-xs font-semibold text-[#183526] mb-1"
                >
                  รายชื่อแท็บรายเดือน (คั่นด้วยเครื่องหมายจุลภาค ,)
                </label>
                <textarea
                  id="cfg-tabs"
                  rows={3}
                  value={tabsText}
                  onChange={(e) => setTabsText(e.target.value)}
                  placeholder="All (หรือระบุรายเดือน: มกราคม2569, กุมภาพันธ์ 2569, มีนาคม 2569, ...)"
                  className="w-full rounded-xl border border-[#DCE5DF] px-3 py-2 text-xs text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
                />
              </div>

              <div>
                <label
                  htmlFor="cfg-refresh"
                  className="block text-xs font-semibold text-[#183526] mb-1"
                >
                  รอบการอัปเดตอัตโนมัติ (ชั่วโมง)
                </label>
                <input
                  id="cfg-refresh"
                  type="number"
                  min={1}
                  max={168}
                  value={autoRefreshHours}
                  onChange={(e) => setAutoRefreshHours(Number(e.target.value))}
                  className="w-32 rounded-xl border border-[#DCE5DF] px-3 py-2 text-xs tabular-nums text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8EFEA]">
                <button
                  type="button"
                  onClick={() => {
                    onResetConfig();
                    setSavedNotice('คืนค่ากลับไปยังค่าเริ่มต้นจาก Environment Variables แล้ว');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] text-xs font-semibold text-[#334155] hover:bg-[#F5F7F6] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>คืนค่าเริ่มต้น (Env)</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#347638] hover:bg-[#2a622e] text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>บันทึกและซิงค์ข้อมูล</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

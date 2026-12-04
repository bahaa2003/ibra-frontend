import React, { useState } from 'react';
import {
  ShieldCheck, Shield, Copy, Check,
  KeyRound, Smartphone, LogOut, Loader2,
  AlertCircle, RefreshCw
} from 'lucide-react';
import api from '../../services/client';
import useAuthStore from '../../store/useAuthStore';
import './authenticator.css';

export const acceptMfaSession = result => {
  if (result.token && result.user) {
    useAuthStore.setState({
      token: result.token,
      user: result.user,
      isAuthenticated: true,
      profileLastLoadedAt: Date.now()
    });
  }
};

export default function AuthenticatorCard({ restricted = false }) {
  const user = useAuthStore(state => state.user);
  const role = String(user?.role || '').toUpperCase();

  const [flow, setFlow] = useState(null);
  const [otp, setOtp] = useState('');
  const [codes, setCodes] = useState(null);
  const [pendingSession, setPendingSession] = useState(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recoveryTarget, setRecoveryTarget] = useState('');
  const [evidence, setEvidence] = useState('');
  const [requestId, setRequestId] = useState('');

  const run = async work => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    setFailed(false);

    try {
      await work();
    } catch {
      setFailed(true);
      setMessage(
        'تعذر إتمام العملية. تحقق من البيانات وصلاحية الرمز ثم حاول مرة أخرى.'
      );
    } finally {
      setBusy(false);
    }
  };

  const act = async (action, body) => {
    const result = await api.auth.mfa(action, body);

    if (result.recoveryCodes) {
      setCodes(result.recoveryCodes);

      if (restricted) {
        setPendingSession(result);
      } else {
        acceptMfaSession(result);
      }
    } else {
      acceptMfaSession(result);
    }

    return result;
  };

  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage('يرجى نسخ المفتاح يدويًا.');
    }
  };

  return (
    <section
      className="ibra-mfa"
      dir="rtl"
      aria-label="المصادقة الثنائية"
    >
      <header className="ibra-mfa-header">
        <div className="ibra-mfa-icon">
          <ShieldCheck size={30} />
        </div>

        <div className="ibra-mfa-eyebrow">
          حماية الحساب
        </div>

        <h2>المصادقة الثنائية</h2>

        <p>
          أضف طبقة حماية إضافية لحسابك وبياناتك.
        </p>
      </header>

      <div className="ibra-mfa-status">
        <span className={
          user?.totpEnabled
            ? 'ibra-mfa-active-dot'
            : 'ibra-mfa-inactive-dot'
        } />

        {user?.totpEnabled
          ? 'تطبيق المصادقة مفعل'
          : 'تطبيق المصادقة غير مفعل'}
      </div>

      {restricted && !codes && (
        <div className="ibra-mfa-note">
          <Shield size={20} />
          <span>
            أكمل إعداد المصادقة الثنائية لاستعادة الوصول إلى حسابك.
          </span>
        </div>
      )}

      {!flow && !codes && (
        <button
          type="button"
          className="ibra-mfa-btn ibra-mfa-primary"
          disabled={busy}
          onClick={() => run(async () => {
            setCodes(null);
            setOtp('');
            setCopied(false);
            setFlow(await act('enroll'));
          })}
        >
          {busy
            ? <Loader2 className="ibra-mfa-spinner" size={18} />
            : <Smartphone size={18} />}

          {user?.totpEnabled
            ? 'استبدال تطبيق المصادقة'
            : 'إعداد تطبيق المصادقة'}
        </button>
      )}

      {flow && (
        <div className="ibra-mfa-panel">
          <h3>إعداد تطبيق المصادقة</h3>

          <div className="ibra-mfa-step">
            <span>1</span>
            <p>افتح تطبيق Google Authenticator.</p>
          </div>

          <div className="ibra-mfa-step">
            <span>2</span>
            <p>امسح رمز QR التالي باستخدام التطبيق.</p>
          </div>

          <div className="ibra-mfa-qr">
            <img
              src={flow.qrDataUrl}
              alt="رمز إعداد تطبيق المصادقة"
              width="240"
              height="240"
            />
          </div>

          <details className="ibra-mfa-details">
            <summary>
              لا يمكنك مسح الرمز؟ استخدم المفتاح اليدوي
            </summary>

            <div className="ibra-mfa-key" dir="ltr">
              <code>{flow.secret}</code>
              <button
                type="button"
                onClick={() => copy(flow.secret)}
                aria-label="نسخ مفتاح الإعداد"
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>

            <p className="ibra-mfa-small">
              لا تشارك مفتاح الإعداد مع أي شخص.
            </p>
          </details>

          <div className="ibra-mfa-step">
            <span>3</span>
            <p>أدخل رمز التحقق الظاهر في التطبيق.</p>
          </div>

          <label className="ibra-mfa-label">
            رمز التحقق
          </label>

          <input
            className="ibra-mfa-otp"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            disabled={busy}
            value={otp}
            aria-label="رمز التحقق المكون من ستة أرقام"
            onChange={e =>
              setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
          />

          <button
            type="button"
            className="ibra-mfa-btn ibra-mfa-primary"
            disabled={busy || otp.length !== 6}
            onClick={() => run(async () => {
              await act('confirm', {
                tempToken: flow.tempToken,
                otp
              });

              setFlow(null);
              setOtp('');
            })}
          >
            {busy
              ? <Loader2 className="ibra-mfa-spinner" size={18} />
              : <ShieldCheck size={18} />}

            {busy ? 'جارٍ التحقق...' : 'تأكيد التفعيل'}
          </button>

          <button
            type="button"
            className="ibra-mfa-btn ibra-mfa-secondary"
            disabled={busy}
            onClick={() => {
              setFlow(null);
              setOtp('');
            }}
          >
            إلغاء الإعداد
          </button>
        </div>
      )}

      {codes && (
        <div className="ibra-mfa-panel">
          <KeyRound className="ibra-mfa-gold" size={30} />

          <h3>أكواد الاسترداد</h3>

          <div className="ibra-mfa-note">
            احفظ هذه الأكواد في مكان آمن.
            كل كود صالح للاستخدام مرة واحدة،
            ولن تظهر مرة أخرى.
          </div>

          <div className="ibra-mfa-codes" dir="ltr">
            {codes.map((code, index) => (
              <code key={index}>{code}</code>
            ))}
          </div>

          <button
            type="button"
            className="ibra-mfa-btn ibra-mfa-secondary"
            onClick={() => copy(codes.join('\n'))}
          >
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? 'تم النسخ' : 'نسخ أكواد الاسترداد'}
          </button>

          <button
            type="button"
            className="ibra-mfa-btn ibra-mfa-primary"
            onClick={() => {
              if (pendingSession) {
                acceptMfaSession(pendingSession);
              }

              setPendingSession(null);
              setCodes(null);
            }}
          >
            <Check size={18} />
            حفظت الأكواد، متابعة
          </button>
        </div>
      )}

      {user?.totpEnabled && !restricted && !flow && !codes && (
        <>
          <button
            type="button"
            className="ibra-mfa-btn ibra-mfa-secondary"
            disabled={busy}
            onClick={() => run(async () => {
              await act('recovery/regenerate');
              setMessage('تم إنشاء أكواد استرداد جديدة.');
            })}
          >
            <RefreshCw size={18} />
            إنشاء أكواد استرداد جديدة
          </button>

          {!['ADMIN', 'SUPERVISOR'].includes(role) && (
            <button
              type="button"
              className="ibra-mfa-btn ibra-mfa-danger"
              disabled={busy}
              onClick={() => run(async () => {
                await act('disable');
                setCodes(null);
                setMessage('تم إيقاف المصادقة.');
              })}
            >
              إيقاف تطبيق المصادقة
            </button>
          )}
        </>
      )}

      {role === 'ADMIN' && user?.totpEnabled && !flow && !codes && (
        <details className="ibra-mfa-details">
          <summary>استرداد الحسابات الإدارية</summary>

          <div className="ibra-mfa-panel">
            <p className="ibra-mfa-small">
              يجب التحقق من هوية صاحب الحساب.
              يلزم اعتماد الطلب من مسؤول آخر مستقل.
            </p>

            <label className="ibra-mfa-label">
              معرف الحساب المستهدف
            </label>

            <input
              className="ibra-mfa-input"
              value={recoveryTarget}
              onChange={e => setRecoveryTarget(e.target.value)}
            />

            <label className="ibra-mfa-label">
              مرجع إثبات الهوية
            </label>

            <input
              className="ibra-mfa-input"
              value={evidence}
              onChange={e => setEvidence(e.target.value)}
            />

            <button
              type="button"
              className="ibra-mfa-btn ibra-mfa-secondary"
              disabled={busy}
              onClick={() => run(async () => {
                const result = await act('recovery/request', {
                  targetId: recoveryTarget,
                  evidenceReference: evidence
                });

                setRequestId(result.requestId);
                setMessage(
                  'تم تسجيل الطلب. شارك معرفه مع المسؤول المستقل.'
                );
              })}
            >
              إرسال طلب الاسترداد
            </button>

            <label className="ibra-mfa-label">
              معرف طلب الاسترداد
            </label>

            <input
              className="ibra-mfa-input"
              value={requestId}
              onChange={e => setRequestId(e.target.value)}
            />

            <button
              type="button"
              className="ibra-mfa-btn ibra-mfa-primary"
              disabled={busy}
              onClick={() => run(async () => {
                await act('recovery/approve', { requestId });
                setMessage('تم اعتماد طلب الاسترداد.');
              })}
            >
              اعتماد طلب الاسترداد
            </button>
          </div>
        </details>
      )}

      {message && (
        <div
          className={failed
            ? 'ibra-mfa-error'
            : 'ibra-mfa-note'}
          role="status"
        >
          <AlertCircle size={18} />
          <span>{message}</span>
        </div>
      )}

      {restricted && (
        <button
          type="button"
          className="ibra-mfa-btn ibra-mfa-secondary"
          disabled={busy}
          onClick={() => useAuthStore.getState().logout()}
        >
          <LogOut size={18} />
          تسجيل الخروج
        </button>
      )}

      <footer className="ibra-mfa-footer">
        <ShieldCheck size={15} />
        حماية حسابك — IBRA Store
      </footer>
    </section>
  );
}

import { useEffect, useState } from 'react'

type Log = { id: number; path: string; kind: string; encrypted: number; status: string; created_at: string; message: string }

export function BackupPage() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [logs, setLogs] = useState<Log[]>([])
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [pendingEncPath, setPendingEncPath] = useState('')

  async function load() {
    setSettings(await window.pharmacy.getSettings())
    setLogs((await window.pharmacy.backupLog()) as Log[])
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>النسخ الاحتياطي والاستعادة</h2>
          <p>نسخة محلية (USB/قرص) · نسخة مشفّرة اختيارية لمجلد Google Drive</p>
        </div>
      </div>
      {msg && <div className="success">{msg}</div>}
      {err && <div className="error">{err}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>نسخ محلي</h3>
          <p className="muted">
            المسار المحفوظ: {settings.backup_local_path || 'لم يُحدد بعد — سيُطلب عند أول نسخة'}
          </p>
          <div className="split">
            <button
              className="btn"
              onClick={() =>
                void (async () => {
                  setErr('')
                  try {
                    const res = (await window.pharmacy.backupLocal()) as { path: string }
                    setMsg(`تم الحفظ: ${res.path}`)
                    await load()
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'فشل النسخ')
                  }
                })()
              }
            >
              نسخ احتياطي الآن
            </button>
            <button
              className="btn secondary"
              onClick={() =>
                void (async () => {
                  setErr('')
                  try {
                    const res = (await window.pharmacy.restoreLocal()) as { path: string }
                    setMsg(`تمت الاستعادة من ${res.path} — أعد تشغيل الشاشة إن لزم`)
                    await load()
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'فشل الاستعادة')
                  }
                })()
              }
            >
              استعادة من ملف .db
            </button>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Google Drive (اختياري مشفّر)</h3>
          <p className="muted">
            لا يوجد اشتراك إجباري. ثبّت Google Drive for Desktop، ثم احفظ ملف <code>.phb</code> داخل مجلد
            المزامنة. الملف يُشفَّر بـ AES-256 قبل الحفظ.
          </p>
          <p className="muted">{settings.drive_folder_hint}</p>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>كلمة مرور التشفير</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6 أحرف على الأقل"
            />
          </div>
          <div className="split">
            <button
              className="btn accent"
              onClick={() =>
                void (async () => {
                  setErr('')
                  try {
                    const res = (await window.pharmacy.backupEncrypted(password)) as { path: string }
                    setMsg(`نسخة مشفّرة جاهزة للمزامنة: ${res.path}`)
                    await load()
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'فشل النسخ المشفّر')
                  }
                })()
              }
            >
              حفظ مشفّر إلى مجلد Drive
            </button>
            <button
              className="btn ghost"
              onClick={() =>
                void (async () => {
                  setErr('')
                  try {
                    const res = await window.pharmacy.restoreEncrypted()
                    setPendingEncPath(res.path)
                    setMsg('اختر كلمة المرور ثم أكّد الاستعادة')
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'فشل اختيار الملف')
                  }
                })()
              }
            >
              استعادة من .phb
            </button>
          </div>
          {pendingEncPath && (
            <div style={{ marginTop: 12 }}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
                {pendingEncPath}
              </div>
              <button
                className="btn"
                onClick={() =>
                  void (async () => {
                    try {
                      await window.pharmacy.restoreEncryptedWithPassword(pendingEncPath, password)
                      setPendingEncPath('')
                      setMsg('تمت استعادة النسخة المشفّرة')
                      await load()
                    } catch (e) {
                      setErr(e instanceof Error ? e.message : 'فشل فك التشفير')
                    }
                  })()
                }
              >
                تأكيد الاستعادة المشفّرة
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3 style={{ marginTop: 0 }}>سجل النسخ</h3>
        <table>
          <thead>
            <tr>
              <th>الوقت</th>
              <th>النوع</th>
              <th>الحالة</th>
              <th>المسار / رسالة</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{l.created_at}</td>
                <td>
                  {l.kind}
                  {l.encrypted ? ' 🔒' : ''}
                </td>
                <td>{l.status}</td>
                <td>
                  <div>{l.message}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {l.path}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

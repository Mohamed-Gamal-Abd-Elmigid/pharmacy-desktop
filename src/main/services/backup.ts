import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { dialog, shell } from 'electron'
import { closeDb, getDb, getDbPath, replaceDbFile } from '../db'

function ensureDir(p: string) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true })
}

export function getSettings() {
  const rows = getDb().prepare(`SELECT key, value FROM settings`).all() as Array<{
    key: string
    value: string
  }>
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value) VALUES (?,?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`
    )
    .run(key, value)
  return { ok: true }
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

export async function backupLocal(customPath?: string) {
  const settings = getSettings()
  let destDir = customPath || settings.backup_local_path
  if (!destDir) {
    const result = await dialog.showOpenDialog({
      title: 'اختر مجلد النسخ الاحتياطي (USB أو قرص محلي)',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) throw new Error('لم يتم اختيار مجلد')
    destDir = result.filePaths[0]
    setSetting('backup_local_path', destDir)
  }

  ensureDir(destDir)
  const dbPath = getDbPath()
  // Checkpoint WAL so the copied file is consistent
  getDb().pragma('wal_checkpoint(TRUNCATE)')
  const fileName = `pharmacy-backup-${stamp()}.db`
  const dest = path.join(destDir, fileName)
  fs.copyFileSync(dbPath, dest)

  getDb()
    .prepare(
      `INSERT INTO backup_log (path, kind, encrypted, status, message) VALUES (?, 'local', 0, 'ok', ?)`
    )
    .run(dest, 'نسخة محلية ناجحة')

  return { path: dest, kind: 'local' as const }
}

export async function restoreLocal() {
  const result = await dialog.showOpenDialog({
    title: 'استعادة نسخة احتياطية',
    properties: ['openFile'],
    filters: [{ name: 'SQLite Backup', extensions: ['db'] }]
  })
  if (result.canceled || !result.filePaths[0]) throw new Error('لم يتم اختيار ملف')
  const src = result.filePaths[0]
  // Validate sqlite header
  const fd = fs.openSync(src, 'r')
  const buf = Buffer.alloc(16)
  fs.readSync(fd, buf, 0, 16, 0)
  fs.closeSync(fd)
  if (!buf.toString('utf8').startsWith('SQLite format 3')) {
    throw new Error('ملف النسخة غير صالح')
  }
  replaceDbFile(src)
  getDb()
    .prepare(
      `INSERT INTO backup_log (path, kind, encrypted, status, message) VALUES (?, 'local', 0, 'ok', ?)`
    )
    .run(src, 'تمت الاستعادة من ملف محلي')
  return { path: src }
}

/** Encrypt DB dump with AES-256-GCM; password required. For optional Drive upload path. */
export function createEncryptedBackupBlob(password: string): { fileName: string; buffer: Buffer } {
  if (!password || password.length < 6) throw new Error('كلمة مرور التشفير يجب ألا تقل عن 6 أحرف')
  getDb().pragma('wal_checkpoint(TRUNCATE)')
  const plain = fs.readFileSync(getDbPath())
  const salt = crypto.randomBytes(16)
  const iv = crypto.randomBytes(12)
  const key = crypto.scryptSync(password, salt, 32)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain), cipher.final()])
  const tag = cipher.getAuthTag()
  const buffer = Buffer.concat([Buffer.from('PHB1'), salt, iv, tag, enc])
  return { fileName: `pharmacy-backup-${stamp()}.phb`, buffer }
}

export async function backupEncryptedToFolder(password: string, folderHint?: boolean) {
  const settings = getSettings()
  let destDir = settings.backup_local_path
  if (folderHint || !destDir) {
    const result = await dialog.showOpenDialog({
      title: 'اختر مجلد Google Drive المحلي أو أي مجلد للنسخة المشفّرة',
      message:
        'للنسخ إلى Google Drive: ثبّت Google Drive for Desktop واختر مجلد المزامنة هنا. الملف يُشفَّر قبل الحفظ.',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || !result.filePaths[0]) throw new Error('لم يتم اختيار مجلد')
    destDir = result.filePaths[0]
  }
  ensureDir(destDir)
  const { fileName, buffer } = createEncryptedBackupBlob(password)
  const dest = path.join(destDir, fileName)
  fs.writeFileSync(dest, buffer)
  getDb()
    .prepare(
      `INSERT INTO backup_log (path, kind, encrypted, status, message) VALUES (?, 'drive', 1, 'ok', ?)`
    )
    .run(dest, 'نسخة مشفّرة جاهزة للمزامنة مع Drive')
  return { path: dest, kind: 'drive' as const, encrypted: true }
}

export async function restoreEncrypted() {
  const result = await dialog.showOpenDialog({
    title: 'استعادة نسخة مشفّرة (.phb)',
    properties: ['openFile'],
    filters: [{ name: 'Encrypted Pharmacy Backup', extensions: ['phb'] }]
  })
  if (result.canceled || !result.filePaths[0]) throw new Error('لم يتم اختيار ملف')
  return { needsPassword: true, path: result.filePaths[0] }
}

export function restoreEncryptedWithPassword(filePath: string, password: string) {
  const data = fs.readFileSync(filePath)
  if (data.subarray(0, 4).toString() !== 'PHB1') throw new Error('صيغة النسخة المشفّرة غير معروفة')
  const salt = data.subarray(4, 20)
  const iv = data.subarray(20, 32)
  const tag = data.subarray(32, 48)
  const enc = data.subarray(48)
  const key = crypto.scryptSync(password, salt, 32)
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  let plain: Buffer
  try {
    plain = Buffer.concat([decipher.update(enc), decipher.final()])
  } catch {
    throw new Error('كلمة المرور غير صحيحة أو الملف تالف')
  }
  const tmp = path.join(path.dirname(getDbPath()), `restore-${stamp()}.db`)
  fs.writeFileSync(tmp, plain)
  replaceDbFile(tmp)
  fs.unlinkSync(tmp)
  getDb()
    .prepare(
      `INSERT INTO backup_log (path, kind, encrypted, status, message) VALUES (?, 'drive', 1, 'ok', ?)`
    )
    .run(filePath, 'استعادة من نسخة مشفّرة')
  return { ok: true }
}

export function listBackupLog(limit = 20) {
  return getDb()
    .prepare(`SELECT * FROM backup_log ORDER BY created_at DESC LIMIT ?`)
    .all(limit)
}

export function openPath(target: string) {
  return shell.openPath(target)
}

export function exportDbCopyForDev(): string {
  closeDb()
  const src = getDbPath()
  getDb()
  return src
}

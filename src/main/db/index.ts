import Database from 'better-sqlite3'
import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import { migrate } from './schema'
import { seedIfEmpty } from './seed'

let db: Database.Database | null = null

export function getDbPath(): string {
  const userData = app.getPath('userData')
  const dir = path.join(userData, 'data')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return path.join(dir, 'pharmacy.db')
}

export function getDb(): Database.Database {
  if (db) return db
  const dbPath = getDbPath()
  db = new Database(dbPath)
  db.pragma('foreign_keys = ON')
  migrate(db)
  seedIfEmpty(db)
  return db
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}

export function replaceDbFile(sourcePath: string): void {
  closeDb()
  const target = getDbPath()
  fs.copyFileSync(sourcePath, target)
  getDb()
}

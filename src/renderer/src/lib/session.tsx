import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type SessionUser = {
  id: number
  username: string
  display_name: string
  role: string
}

type SessionState = {
  user: SessionUser | null
  permissions: string[]
  shift: { id: number; opening_cash: number; opened_at: string } | null
  setUser: (u: SessionUser | null) => void
  setPermissions: (p: string[]) => void
  setShift: (s: SessionState['shift']) => void
  logout: () => void
}

const Ctx = createContext<SessionState | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [shift, setShift] = useState<SessionState['shift']>(null)

  const value = useMemo(
    () => ({
      user,
      permissions,
      shift,
      setUser,
      setPermissions,
      setShift,
      logout: () => {
        setUser(null)
        setPermissions([])
        setShift(null)
      }
    }),
    [user, permissions, shift]
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('SessionProvider missing')
  return ctx
}

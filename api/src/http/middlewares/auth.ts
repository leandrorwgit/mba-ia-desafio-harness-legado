import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { runtime } from '../../config/runtime'
import { Role } from '../../domain/ticket'

export function signToken(user: { id: string; role: string }) {
  return jwt.sign({ sub: user.id, role: user.role }, runtime.JWT_SECRET, { expiresIn: '8h' })
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
  }
  try {
    const payload = jwt.verify(header.slice(7), runtime.JWT_SECRET)
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !['customer', 'agent', 'admin'].includes(String(payload.role))) throw new Error('invalid token')
    ;(req as Request & { user: { id: string; role: Role } }).user = { id: payload.sub, role: payload.role as Role }
    next()
  } catch (_err) {
    return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as Request & { user?: { role: string } }).user
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    next()
  }
}

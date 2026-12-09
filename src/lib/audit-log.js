import AuditLog from '../models/AuditLog.js';
import { getPrimaryRole, ROLE_VALUES } from './auth/roles.mjs';

export async function writeAuditLog({
    actorId,
    actorRole,
    action,
    entityType,
    entityId,
    details = '',
    idempotencyKey,
    isDemoData = false,
    demoKey,
    createdAt,
    updatedAt,
    session,
}) {
    const roles = Array.isArray(actorRole) ? actorRole : [actorRole];
    const normalizedRole = typeof actorRole === 'string' && ROLE_VALUES.includes(actorRole)
        ? actorRole
        : getPrimaryRole(roles);
    const entry = {
        actor: actorId,
        actorRole: normalizedRole,
        action: String(action || '').trim().toUpperCase().slice(0, 80),
        entityType,
        entityId,
        details: String(details || '').trim().slice(0, 1000),
        ...(idempotencyKey ? { idempotencyKey: String(idempotencyKey).slice(0, 180) } : {}),
        ...(isDemoData ? { isDemoData: true, ...(demoKey ? { demoKey } : {}) } : {}),
        ...(createdAt ? { createdAt, updatedAt: updatedAt || createdAt } : {}),
    };
    const options = { ...(session ? { session } : {}), ...(createdAt ? { timestamps: false } : {}) };
    const key = idempotencyKey ? { idempotencyKey: entry.idempotencyKey } : demoKey ? { demoKey } : null;
    if (key) {
        return AuditLog.findOneAndUpdate(key, { $setOnInsert: entry }, { ...options, upsert: true, returnDocument: 'after' });
    }
    const [created] = await AuditLog.create([entry], options);
    return created;
}

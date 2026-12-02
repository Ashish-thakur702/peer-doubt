import mongoose from 'mongoose';
import { ROLE_VALUES } from '../lib/auth/roles.mjs';

const auditLogSchema = new mongoose.Schema({
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: ROLE_VALUES, required: true },
    action: { type: String, required: true, trim: true, uppercase: true, maxlength: 80 },
    entityType: { type: String, enum: ['answer', 'doubt', 'report', 'knowledge', 'user', 'course'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    details: { type: String, trim: true, maxlength: 1000, default: '' },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    isDemoData: { type: Boolean, default: false, index: true },
    demoKey: { type: String, trim: true, unique: true, sparse: true },
}, { timestamps: true });

auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export default mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

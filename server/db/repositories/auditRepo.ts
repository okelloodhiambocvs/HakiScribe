import { db } from '../database';
import { ApiCallLedgerEntry, AuditEvent } from '../../../shared/types';
import { clampInt, sanitizeSingleLine, sanitizeText } from '../../utils/sanitize';

export class AuditRepo {
  static logEvent(event: Omit<AuditEvent, 'id'>): AuditEvent {
    const stmt = db.prepare(`
      INSERT INTO audit_events (recording_id, actor, action, details, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);

    const safeActor = sanitizeSingleLine(event.actor, 120) || 'System';
    const safeAction = sanitizeSingleLine(event.action, 80) || 'EVENT';
    const safeDetails = sanitizeText(event.details, 1000);

    const info = stmt.run(
      event.recording_id,
      safeActor,
      safeAction,
      safeDetails,
      event.timestamp
    );

    return { ...event, actor: safeActor, action: safeAction, details: safeDetails, id: Number(info.lastInsertRowid) };
  }

  static getEvents(recordingId?: number, limit = 50): AuditEvent[] {
    const safeLimit = clampInt(limit, 50, 1, 200);
    let query = 'SELECT * FROM audit_events';
    const params: Array<number> = [];
    if (typeof recordingId === 'number' && Number.isInteger(recordingId) && recordingId > 0) {
      query += ' WHERE recording_id = ?';
      params.push(recordingId);
    }
    query += ' ORDER BY id DESC LIMIT ?';
    params.push(safeLimit);

    return db.prepare(query).all(...params) as AuditEvent[];
  }

  static logApiCall(call: Omit<ApiCallLedgerEntry, 'id'>): ApiCallLedgerEntry {
    const stmt = db.prepare(`
      INSERT INTO api_calls (timestamp, service, model, endpoint, status, duration_ms, note)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      call.timestamp,
      sanitizeSingleLine(call.service, 100),
      sanitizeSingleLine(call.model, 100),
      sanitizeSingleLine(call.endpoint, 200),
      call.status,
      clampInt(call.duration_ms, 0, 0, 600000),
      sanitizeText(call.note, 500)
    );

    return { ...call, id: Number(info.lastInsertRowid) };
  }

  static getRecentApiCalls(limit = 50): ApiCallLedgerEntry[] {
    const safeLimit = clampInt(limit, 50, 1, 200);
    return db.prepare(`
      SELECT * FROM api_calls ORDER BY id DESC LIMIT ?
    `).all(safeLimit) as ApiCallLedgerEntry[];
  }
}

'use client';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId?: string | null;
  userName: string;
  userRole: string;
  branchId?: string | null;
  branchName?: string | null;
  terminalId?: string | null;
  terminalName?: string | null;
  deviceId?: string | null;
  module: string;
  action: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'SECURITY';
  description: string;
  metadata?: string | null;
  authorizedBy?: string | null;
}

export interface AuditLogFilters {
  branchId?: string;
  userId?: string;
  module?: string;
  severity?: string;
  search?: string;
  limit?: number;
}

export async function getAuditLogs(filters?: AuditLogFilters): Promise<{ items: AuditLogEntry[]; total: number }> {
  try {
    const params = new URLSearchParams();
    if (filters?.branchId) params.append('branchId', filters.branchId);
    if (filters?.userId) params.append('userId', filters.userId);
    if (filters?.module) params.append('module', filters.module);
    if (filters?.severity) params.append('severity', filters.severity);
    if (filters?.search) params.append('search', filters.search);
    if (filters?.limit) params.append('limit', filters.limit.toString());

    const url = `/api/audit-logs?${params.toString()}`;
    const res = await fetch(url);
    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.error('Error fetching audit logs:', error);
  }
  return { items: [], total: 0 };
}

export async function logAuditEvent(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> {
  try {
    await fetch('/api/audit-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  } catch (error) {
    console.error('Error logging audit event:', error);
  }
}

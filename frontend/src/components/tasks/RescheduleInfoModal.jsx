import React from 'react';
import { X, RefreshCw, Calendar, Clock, ArrowRight } from 'lucide-react';
import { formatTime } from '../../utils/dateUtils';

export function RescheduleInfoModal({ item, onClose }) {
  if (!item) return null;

  const toList = item.rescheduledToMappings || [];
  const fromList = item.rescheduledFromMappings || [];

  const renderMappingRow = (mapping, direction, idx) => {
    const r = mapping?.reschedule;
    if (!r) return null;

    const prevTime = r.previousStartTime
      ? `${formatTime(r.previousStartTime, true)}${r.previousEndTime ? ` – ${formatTime(r.previousEndTime, true)}` : ''}`
      : '';
    const newTime = r.newStartTime
      ? `${formatTime(r.newStartTime, true)}${r.newEndTime ? ` – ${formatTime(r.newEndTime, true)}` : ''}`
      : '';

    return (
      <div
        key={`${direction}-${mapping.id || idx}`}
        style={{
          padding: '10px 12px',
          borderRadius: '10px',
          background: 'var(--page-bg)',
          border: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: direction === 'to' ? '#F59E0B' : '#3B82F6',
            }}
          >
            {direction === 'to' ? 'Rescheduled To' : 'Rescheduled From'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--text-primary)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)' }}>
            <Calendar size={12} /> {r.previousDate || '-'}
            {prevTime && (
              <>
                <Clock size={12} style={{ marginLeft: '4px' }} /> {prevTime}
              </>
            )}
          </span>
          <ArrowRight size={13} color="var(--text-muted)" />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
            <Calendar size={12} color="#3B82F6" /> {r.newDate || '-'}
            {newTime && (
              <>
                <Clock size={12} color="#3B82F6" style={{ marginLeft: '4px' }} /> {newTime}
              </>
            )}
          </span>
        </div>

        {r.reason && (
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Reason:</strong> {r.reason}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 10050 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        style={{ maxWidth: '480px', width: '92vw' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ padding: '12px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <RefreshCw size={16} color="#3B82F6" />
            <div style={{ minWidth: 0 }}>
              <h3 className="modal-title" style={{ fontSize: '0.96rem', margin: 0 }}>
                Reschedule Details
              </h3>
              <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.title}
              </p>
            </div>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '60vh', overflowY: 'auto' }}>
          {toList.map((m, idx) => renderMappingRow(m, 'to', idx))}
          {fromList.map((m, idx) => renderMappingRow(m, 'from', idx))}
        </div>

        <div className="modal-footer" style={{ padding: '10px 18px', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

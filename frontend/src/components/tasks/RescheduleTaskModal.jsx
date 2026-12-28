import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString, formatTime } from '../../utils/dateUtils';

const to12hParts = (hhmm = '09:00') => {
  const [rawH, rawM] = String(hhmm || '09:00').split(':').map(Number);
  const h24 = Number.isFinite(rawH) ? rawH : 9;
  const m = Number.isFinite(rawM) ? rawM : 0;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hour12: String(h12).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
    period,
  };
};

const to24hString = (hour12, minute, period) => {
  let h = parseInt(hour12, 10) || 12;
  if (period === 'AM') {
    if (h === 12) h = 0;
  } else if (h < 12) {
    h += 12;
  }
  const m = Math.max(0, Math.min(59, parseInt(minute, 10) || 0));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const HOURS_12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function TimePicker12h({ value, onChange }) {
  const { hour12, minute, period } = to12hParts(value);

  const update = (nextH, nextM, nextP) => {
    onChange(to24hString(nextH, nextM, nextP));
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <select
        className="form-input"
        style={{ flex: 1, padding: '8px 6px', textAlign: 'center', fontWeight: 700 }}
        value={hour12}
        onChange={(e) => update(e.target.value, minute, period)}
        aria-label="Hour"
      >
        {HOURS_12.map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
      <span style={{ fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
      <select
        className="form-input"
        style={{ flex: 1, padding: '8px 6px', textAlign: 'center', fontWeight: 700 }}
        value={minute}
        onChange={(e) => update(hour12, e.target.value, period)}
        aria-label="Minute"
      >
        {MINUTES_60.map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
      <div
        style={{
          display: 'inline-flex',
          borderRadius: 8,
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {['AM', 'PM'].map((p) => {
          const active = period === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => update(hour12, minute, p)}
              style={{
                padding: '8px 8px',
                fontSize: '0.72rem',
                fontWeight: 800,
                border: 'none',
                cursor: 'pointer',
                background: active ? 'var(--primary-color)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {p}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const getCurrentHHMM = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const addOneHour = (hhmm) => {
  if (!hhmm || !hhmm.includes(':')) return '10:00';
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, (h || 0) + 1);
  return `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
};

export function RescheduleTaskModal() {
  const { activeModal, closeModal, rescheduleTask, showToast } = useApp();
  const isOpen = activeModal?.type === 'reschedule';
  const task = isOpen ? activeModal?.data : null;

  const todayStr = getTodayDateString();
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !task) return;
    const nowHHMM = getCurrentHHMM();
    const initialDate = task.date && task.date >= todayStr ? task.date : todayStr;
    let initialStart = task.startTime || '09:00';
    if (initialDate === todayStr && initialStart < nowHHMM) {
      initialStart = nowHHMM;
    }
    const initialEnd =
      task.endTime && task.endTime > initialStart
        ? task.endTime
        : addOneHour(initialStart);

    setDate(initialDate);
    setStartTime(initialStart);
    setEndTime(initialEnd);
    setReason('');
    setError('');
  }, [isOpen, task, todayStr]);

  if (!isOpen || !task) return null;

  const currentHHMM = getCurrentHHMM();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const nowTime = getCurrentHHMM();
    if (!date) {
      setError('Please select a reschedule date.');
      return;
    }
    if (date < todayStr) {
      setError('You cannot select a past date when rescheduling.');
      return;
    }
    if (!startTime || !endTime) {
      setError('Please select both start time and end time.');
      return;
    }
    if (date === todayStr && startTime < nowTime) {
      setError(`Cannot select a past time (${formatTime(startTime, true)}). Choose ${formatTime(nowTime, true)} or later.`);
      return;
    }
    if (endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }
    if (!reason.trim()) {
      setError('Reason is required to reschedule this task.');
      return;
    }

    setSubmitting(true);
    try {
      await rescheduleTask(task.id, {
        date,
        startTime,
        endTime,
        reason: reason.trim(),
      });
      closeModal();
    } catch (err) {
      const msg = err?.message || 'Failed to reschedule task.';
      setError(msg);
      showToast?.({ type: 'error', title: 'Reschedule Failed', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeModal} style={{ zIndex: 1200 }}>
      <div
        className="modal-content card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 460,
          width: '92%',
          padding: '22px 24px',
          borderRadius: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'rgba(59, 130, 246, 0.14)',
                color: '#3B82F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <RotateCcw size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                Reschedule Task
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {task.title}
              </p>
            </div>
          </div>
          <button type="button" className="btn-icon" onClick={closeModal} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Previous Schedule Info */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border-color)',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>Previous:</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Calendar size={13} color="var(--primary-color)" />
            <strong>{task.date}</strong>
          </span>
          {task.startTime && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} color="#38BDF8" />
              <span>
                {formatTime(task.startTime, true)}
                {task.endTime ? ` - ${formatTime(task.endTime, true)}` : ''}
              </span>
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">
              New Date <span style={{ color: '#EF4444' }}>*</span>
            </label>
            <input
              type="date"
              className="form-input"
              value={date}
              min={todayStr}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">
                Start Time (AM/PM) <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <TimePicker12h value={startTime} onChange={setStartTime} />
            </div>

            <div className="form-group">
              <label className="form-label">
                End Time (AM/PM) <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <TimePicker12h value={endTime} onChange={setEndTime} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">
              Reason <span style={{ color: '#EF4444' }}>*</span>
            </label>
            <textarea
              className="form-input"
              rows={3}
              placeholder="Enter reason for rescheduling..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              style={{ resize: 'vertical' }}
            />
          </div>

          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 12px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#FCA5A5',
                fontSize: '0.8rem',
              }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-ghost" onClick={closeModal} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Rescheduling...' : 'Confirm Reschedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

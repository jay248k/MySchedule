import React, { useState, useEffect } from 'react';
import { X, Square, Play, MessageSquare } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import '../../styles/components/stop-reason-modal.css';

export function StopReasonModal() {
  const {
    isStopModalOpen,
    cancelStopModal,
    completeStopWorkSession,
    activeWorkSession,
  } = useApp();

  const [remarks, setRemarks] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Sync state when modal opens
  useEffect(() => {
    if (isStopModalOpen && activeWorkSession) {
      const now = Date.now();
      const elapsed = Math.max(1, Math.round((now - activeWorkSession.startTimestamp) / 1000));
      setElapsedSeconds(elapsed);
      setRemarks('');
    }
  }, [isStopModalOpen, activeWorkSession]);

  if (!isStopModalOpen || !activeWorkSession) {
    return null;
  }

  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;
  const formattedDuration = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const nowTime = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const handleSave = (e) => {
    e.preventDefault();
    const finalRemarks = remarks.trim() || 'Work session ended';

    completeStopWorkSession({
      stopReason: finalRemarks,
      notes: finalRemarks,
      taskId: activeWorkSession.taskId || null,
      taskTitle: activeWorkSession.taskTitle || '',
    });
  };

  return (
    <div
      className="stop-reason-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) cancelStopModal();
      }}
    >
      <div className="stop-reason-modal">
        {/* Header */}
        <div className="stop-reason-header">
          <div className="stop-reason-header-left">
            <div className="stop-reason-header-icon">
              <Square size={16} fill="#EF4444" />
            </div>
            <div>
              <h2 className="stop-reason-title">
                Stop Work Session
              </h2>
              <div className="stop-reason-subtitle">
                Enter remarks for stopping your timer
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn-icon stop-reason-close-btn"
            onClick={cancelStopModal}
            title="Resume / Keep Working"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <form onSubmit={handleSave} className="stop-reason-form">
          {/* Duration Summary Strip */}
          <div className="stop-reason-duration-strip">
            <div>
              <div className="stop-reason-elapsed-label">
                Session Elapsed Time
              </div>
              <div className="stop-reason-elapsed-value">
                {formattedDuration}
              </div>
            </div>

            <div className="stop-reason-time-meta">
              <div>Started: <strong>{activeWorkSession.startTime}</strong></div>
              <div>Stopped: <strong>{nowTime}</strong></div>
            </div>
          </div>

          {/* Remarks Input Only */}
          <div>
            <label className="stop-reason-label">
              <MessageSquare size={14} color="#EF4444" />
              <span>Remarks<span className="required-star">*</span>:</span>
            </label>
            <textarea
              rows={3}
              placeholder="Enter remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              autoFocus
              required
              className="form-input stop-reason-textarea"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="stop-reason-footer">
            <button
              type="button"
              className="btn btn-secondary stop-reason-keep-btn"
              onClick={cancelStopModal}
            >
              <Play size={13} fill="currentColor" /> Keep Working
            </button>
            <button
              type="submit"
              className="btn btn-primary stop-reason-submit-btn"
            >
              <Square size={13} fill="#FFFFFF" />
              Save Remarks & Stop
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

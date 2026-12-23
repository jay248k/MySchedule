import React, { useState, useEffect } from 'react';
import { Calendar, Clock, X, ArrowRight } from 'lucide-react';
import '../../styles/components/reschedule-request-modal.css';

export default function RescheduleRequestModal({ isOpen, onClose, onConfirm, request = null }) {
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (request) {
      const today = new Date().toISOString().split('T')[0];
      setDate(request.date || today);
      setStartTime(request.startTime || '09:00');
      setEndTime(request.endTime || '10:00');
      setRemarks('');
    }
  }, [request, isOpen]);

  if (!isOpen || !request) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      date,
      startTime,
      endTime,
      remarks: remarks.trim() || `Rescheduled to ${date} (${startTime} - ${endTime})`,
    });
  };

  return (
    <div
      className="reschedule-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="reschedule-modal">
        {/* Header */}
        <div className="reschedule-modal-header">
          <div className="reschedule-modal-header-left">
            <div className="reschedule-modal-icon-box">
              <Calendar size={20} />
            </div>
            <div>
              <h3 className="reschedule-modal-title">
                Reschedule Work
              </h3>
              <p className="reschedule-modal-subtitle">
                {request.title || 'Missed Work Entry'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="reschedule-modal-close-btn"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="reschedule-modal-form">
          <div className="reschedule-modal-field">
            <label className="reschedule-modal-label">
              New Date<span className="required-star">*</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="reschedule-modal-input"
            />
          </div>

          <div className="reschedule-modal-time-grid">
            <div>
              <label className="reschedule-modal-label">
                Start Time<span className="required-star">*</span>
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="reschedule-modal-input"
              />
            </div>
            <div>
              <label className="reschedule-modal-label">
                End Time<span className="required-star">*</span>
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="reschedule-modal-input"
              />
            </div>
          </div>

          <div className="reschedule-modal-field--notes">
            <label className="reschedule-modal-label">
              Reschedule Notes (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter reschedule notes"
              className="reschedule-modal-input"
            />
          </div>

          <div className="reschedule-modal-actions">
            <button
              type="button"
              onClick={onClose}
              className="reschedule-modal-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="reschedule-modal-submit-btn"
            >
              Reschedule <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

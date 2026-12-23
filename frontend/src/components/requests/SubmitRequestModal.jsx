import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { FileText, Calendar, Clock, AlertCircle, X, PlusCircle } from 'lucide-react';
import { getTodayDateString } from '../../utils/dateUtils';
import { CustomSelect } from '../common/CustomSelect';
import '../../styles/components/submit-request-modal.css';

export default function SubmitRequestModal({ isOpen, onClose }) {
  const { tasks, submitWorkRequest } = useApp();
  const [title, setTitle] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [date, setDate] = useState(() => getTodayDateString());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleTaskSelect = (taskId) => {
    setSelectedTaskId(taskId);
    if (taskId) {
      const task = tasks.find((t) => t.id === taskId);
      if (task) {
        setTitle(task.title || '');
        if (task.date) setDate(task.date);
        if (task.timeSlot) {
          const parts = task.timeSlot.split('-');
          if (parts[0]) setStartTime(parts[0].trim());
          if (parts[1]) setEndTime(parts[1].trim());
        }
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please enter the reason why this work was missed or needs this request.');
      return;
    }
    if (!title.trim()) {
      setError('Please provide a title or select a task.');
      return;
    }

    const res = await submitWorkRequest({
      title: title.trim(),
      taskId: selectedTaskId || null,
      date,
      startTime,
      endTime,
      reason: reason.trim(),
    });

    if (res?.success) {
      setTitle('');
      setSelectedTaskId('');
      setReason('');
      setError('');
      onClose();
    }
  };

  return (
    <div
      className="submit-request-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="submit-request-modal">
        {/* Header */}
        <div className="submit-request-header">
          <div className="submit-request-header-left">
            <div className="submit-request-icon-box">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="submit-request-title">
                Submit Missed Work Request
              </h3>
              <p className="submit-request-subtitle">
                Report missed work, past tasks, or request adjustments with mandatory reason
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="submit-request-close-btn"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="submit-request-form">
          {/* Quick pick from existing tasks */}
          {tasks && tasks.length > 0 && (
            <div className="submit-request-field">
              <label className="submit-request-label">
                Select Existing Task (Optional)
              </label>
              <CustomSelect
                value={selectedTaskId}
                onChange={(val) => handleTaskSelect(val)}
                placeholder="Select task or type custom title"
                searchPlaceholder="Search tasks..."
                isClearable={true}
                options={[
                  { value: '', label: '-- Choose task or type custom title below --' },
                  ...tasks.map((t) => ({
                    value: t.id,
                    label: t.title,
                    description: `${t.date || 'No date'}${t.startTime ? ` • ${t.startTime} - ${t.endTime || ''}` : t.timeSlot ? ` • ${t.timeSlot}` : ''}`,
                    badge: t.priority || undefined,
                  })),
                ]}
              />
            </div>
          )}

          {/* Work Title */}
          <div className="submit-request-field">
            <label className="submit-request-label">
              Work / Task Title<span className="required-star">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter work or task title"
              className="submit-request-input"
            />
          </div>

          {/* Date & Time */}
          <div className="submit-request-datetime-grid">
            <div>
              <label className="submit-request-label">
                Missed Date<span className="required-star">*</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="submit-request-datetime-input"
              />
            </div>
            <div>
              <label className="submit-request-label">
                Start Time<span className="required-star">*</span>
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="submit-request-datetime-input"
              />
            </div>
            <div>
              <label className="submit-request-label">
                End Time<span className="required-star">*</span>
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="submit-request-datetime-input"
              />
            </div>
          </div>

          {/* Mandatory Reason */}
          <div className="submit-request-field--reason">
            <label className="submit-request-label">
              Reason For Missing / Request<span className="required-star">*</span> <span className="submit-request-mandatory">(Mandatory)</span>
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter reason for request"
              className={`submit-request-textarea ${error ? 'submit-request-textarea--error' : ''}`}
            />
            {error && (
              <p className="submit-request-error">
                {error}
              </p>
            )}
          </div>

          {/* Buttons */}
          <div className="submit-request-actions">
            <button
              type="button"
              onClick={onClose}
              className="submit-request-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="submit-request-submit-btn"
            >
              <PlusCircle size={16} /> Submit Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

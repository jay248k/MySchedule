import React, { useState, useMemo } from 'react';
import {
  Check,
  Calendar,
  X,
  AlertTriangle,
  Clock,
  Layers,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatTime } from '../../utils/dateUtils';
import CancelRemarksModal from '../requests/CancelRemarksModal';
import RescheduleRequestModal from '../requests/RescheduleRequestModal';
import '../../styles/components/all-missed-tasks-modal.css';

export default function AllMissedTasksModal({
  isOpen,
  onClose,
  missedTasks = [],
  onComplete,
  onReschedule,
  onCancel,
}) {
  const { settings } = useApp();
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'tasks', 'requests'
  const [cancellingItem, setCancellingItem] = useState(null);
  const [reschedulingItem, setReschedulingItem] = useState(null);

  const isDark = useMemo(() => {
    if (typeof document !== 'undefined') {
      const dataTheme = document.documentElement.getAttribute('data-theme');
      if (dataTheme === 'dark' || dataTheme === 'oled') return true;
      if (dataTheme === 'light' || dataTheme === 'paper') return false;
      if (document.documentElement.classList.contains('dark-mode')) return true;
    }
    return settings?.theme === 'dark' || settings?.theme === 'oled';
  }, [settings?.theme]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'tasks') {
      return missedTasks.filter((item) => item.isTask || !item.isRequest);
    }
    if (activeFilter === 'requests') {
      return missedTasks.filter((item) => item.isRequest);
    }
    return missedTasks;
  }, [missedTasks, activeFilter]);

  if (!isOpen) return null;

  const handleConfirmCancel = (remarks) => {
    if (cancellingItem) {
      onCancel(cancellingItem, remarks);
      setCancellingItem(null);
    }
  };

  const handleConfirmReschedule = ({ date, startTime, endTime, remarks }) => {
    if (reschedulingItem) {
      onReschedule(reschedulingItem, { date, startTime, endTime, remarks });
      setReschedulingItem(null);
    }
  };

  const taskCount = missedTasks.filter((t) => t.isTask || !t.isRequest).length;
  const requestCount = missedTasks.filter((t) => t.isRequest).length;

  return (
    <>
      <div
        className="all-missed-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className={`all-missed-modal ${isDark ? 'all-missed-modal--dark' : 'all-missed-modal--light'}`}>
          {/* Subtle Ambient Red Glow Accent */}
          <div className="all-missed-glow" />

          {/* Modal Header */}
          <div className="all-missed-header">
            <div className="all-missed-header-left">
              <div className="all-missed-icon-box">
                <AlertTriangle size={20} strokeWidth={2.4} />
              </div>
              <div>
                <div className="all-missed-title-row">
                  <h3 className="all-missed-title">
                    All Overdue Notifications
                  </h3>
                  <span className="all-missed-count-badge">
                    {missedTasks.length} Pending
                  </span>
                </div>
                <p className="all-missed-subtitle">
                  All items arranged in chronological order. Mark completed, reschedule, or cancel each:
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              title="Close modal"
              className="all-missed-close-btn"
            >
              <X size={18} strokeWidth={2.2} />
            </button>
          </div>

          {/* Filter Pills Bar */}
          {missedTasks.length > 0 && (
            <div className="all-missed-filters">
              {[
                { id: 'all', label: `All (${missedTasks.length})` },
                { id: 'tasks', label: `Overdue Tasks (${taskCount})` },
                { id: 'requests', label: `Pending Requests (${requestCount})` },
              ].map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`all-missed-filter-btn ${isActive ? 'all-missed-filter-btn--active' : ''}`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* List of Notification Cards */}
          <div className="all-missed-list">
            {filteredItems.length === 0 ? (
              <div className="all-missed-empty">
                <div className="all-missed-empty-icon">
                  <CheckCircle2 size={28} />
                </div>
                <h4 className="all-missed-empty-title">
                  All Caught Up!
                </h4>
                <p className="all-missed-empty-text">
                  There are no overdue tasks or pending requests remaining right now.
                </p>
                <button
                  onClick={onClose}
                  className="all-missed-empty-btn"
                >
                  Close Window
                </button>
              </div>
            ) : (
              filteredItems.map((item, idx) => {
                const isReq = item.isRequest;
                const formattedStart = item.startTime ? formatTime(item.startTime, true) : '';
                const formattedEnd = item.endTime ? formatTime(item.endTime, true) : '';
                const timeString = item.timeSlot || `${formattedStart}${formattedEnd ? ` - ${formattedEnd}` : ''}`.trim();

                return (
                  <div
                    key={item.id || idx}
                    className={`all-missed-card ${isReq ? 'all-missed-card--request' : 'all-missed-card--overdue'}`}
                  >
                    <div className="all-missed-card-main">
                      <div className="all-missed-card-header-row">
                        <span className="all-missed-index">#{idx + 1}</span>
                        <h4 className="all-missed-card-title">{item.title}</h4>
                        <span
                          className={`all-missed-type-pill ${
                            isReq ? 'all-missed-type-pill--request' : 'all-missed-type-pill--overdue'
                          }`}
                        >
                          <AlertTriangle size={10} strokeWidth={2.4} />
                          {isReq ? 'Request' : 'Overdue'}
                        </span>
                      </div>

                      <div className="all-missed-meta">
                        {timeString ? (
                          <span className="all-missed-meta-item">
                            <Clock size={11} color="#38BDF8" /> {timeString}
                          </span>
                        ) : null}
                        {item.date && (
                          <span className="all-missed-meta-item">
                            <Calendar size={11} color="#A78BFA" /> {item.date}
                          </span>
                        )}
                      </div>

                      {item.reason && (
                        <div className="all-missed-reason-box">
                          <strong className="all-missed-reason-label">Reason: </strong>
                          {item.reason}
                        </div>
                      )}
                    </div>

                    <div className="all-missed-actions">
                      <button
                        onClick={() => onComplete(item)}
                        className="all-missed-btn-complete"
                        title="Mark as Completed"
                      >
                        <Check size={12} strokeWidth={2.6} />
                        <span>Complete</span>
                      </button>

                      <button
                        onClick={() => setReschedulingItem(item)}
                        className="all-missed-btn-reschedule"
                        title="Reschedule Task"
                      >
                        <Calendar size={12} strokeWidth={2.3} />
                        <span>Reschedule</span>
                      </button>

                      <button
                        onClick={() => setCancellingItem(item)}
                        className="all-missed-btn-cancel"
                        title="Cancel Task"
                      >
                        <X size={12} strokeWidth={2.5} />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Mandatory Cancel Remarks Modal */}
      <CancelRemarksModal
        isOpen={!!cancellingItem}
        requestTitle={cancellingItem?.title || ''}
        onClose={() => setCancellingItem(null)}
        onConfirm={handleConfirmCancel}
      />

      {/* Reschedule Modal */}
      <RescheduleRequestModal
        isOpen={!!reschedulingItem}
        request={reschedulingItem}
        onClose={() => setReschedulingItem(null)}
        onConfirm={handleConfirmReschedule}
      />
    </>
  );
}

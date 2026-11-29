import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Calendar,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isTaskOverdue, getTodayDateString, isTaskInNotificationTimeframe } from '../../utils/dateUtils';
import CancelRemarksModal from '../requests/CancelRemarksModal';
import RescheduleRequestModal from '../requests/RescheduleRequestModal';
import AllMissedTasksModal from './AllMissedTasksModal';
import '../../styles/components/missed-task-floating-popup.css';

export default function MissedTaskFloatingPopup() {
  const {
    tasks,
    requests,
    settings,
    updateTask,
    logRescheduledTask,
    toggleTaskComplete,
    completeWorkRequest,
    rescheduleWorkRequest,
    cancelWorkRequest,
    workChains,
    startWorkSession,
    activeWorkSession,
    showToast,
  } = useApp();

  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [cancellingItem, setCancellingItem] = useState(null);
  const [reschedulingItem, setReschedulingItem] = useState(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showAllModal, setShowAllModal] = useState(false);

  // Dynamic theme detection for Light vs Dark mode compatibility
  const isDark = useMemo(() => {
    if (typeof document !== 'undefined') {
      const dataTheme = document.documentElement.getAttribute('data-theme');
      if (dataTheme === 'dark' || dataTheme === 'oled') return true;
      if (dataTheme === 'light' || dataTheme === 'paper') return false;
      if (document.documentElement.classList.contains('dark-mode')) return true;
    }
    return settings?.theme === 'dark' || settings?.theme === 'oled';
  }, [settings?.theme]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // System auto-detects overdue tasks & pending requests in timely sequence
  const items = useMemo(() => {
    const list = [];

    // Check if work session is currently paused or stopped
    const todayStr = getTodayDateString();
    const todayChain = workChains?.[todayStr];
    const isTimerActive = !!activeWorkSession?.isRunning;
    const hasStoppedTimer = !isTimerActive && (todayChain?.status === 'paused' || (todayChain?.accumulatedWorkSeconds || 0) > 0);
    if (hasStoppedTimer) {
      list.push({
        id: 'work-paused-notification',
        isWorkPaused: true,
        title: `Work Timer: ${todayChain?.lastPauseReason || 'Paused'}`,
        reason: todayChain?.lastPauseReason || 'Paused',
        remarks: todayChain?.lastPauseRemarks || '',
        stoppedAt: todayChain?.lastPausedTimeStr || '',
        accumulatedSeconds: todayChain?.accumulatedWorkSeconds || 0,
      });
    }

    const taskItems = [];
    const timeframe = settings?.notificationTimeframe || 'today';
    if (tasks && Array.isArray(tasks)) {
      tasks.forEach((t) => {
        if (
          t.status !== 'completed' &&
          t.status !== 'cancelled' &&
          isTaskOverdue(t) &&
          isTaskInNotificationTimeframe(t, timeframe)
        ) {
          taskItems.push({ ...t, isTask: true });
        }
      });
    }
    if (requests && Array.isArray(requests)) {
      requests.forEach((r) => {
        if (r.status === 'pending') {
          taskItems.push({ ...r, isRequest: true });
        }
      });
    }

    // Sort tasks strictly in timely sequence (date ascending, time ascending)
    taskItems.sort((a, b) => {
      const dateA = a.date || '9999-99-99';
      const dateB = b.date || '9999-99-99';
      if (dateA !== dateB) return dateA.localeCompare(dateB);

      const timeA = a.startTime || a.timeSlot?.split('-')[0]?.trim() || '99:99';
      const timeB = b.startTime || b.timeSlot?.split('-')[0]?.trim() || '99:99';
      return timeA.localeCompare(timeB);
    });

    return [...list, ...taskItems];
  }, [tasks, requests, currentTime, workChains, activeWorkSession, settings]);

  if (items.length === 0 || isDismissed) {
    return null;
  }

  // Bound index safely
  const safeIndex = currentIndex >= items.length ? Math.max(0, items.length - 1) : currentIndex;
  const currentItem = items[safeIndex];

  const handleComplete = (item) => {
    if (item.isTask) {
      toggleTaskComplete(item.id);
    } else {
      completeWorkRequest(item.id);
    }
    showToast({
      type: 'success',
      title: 'Completed',
      message: `"${item.title}" marked as completed.`,
    });
  };

  const handleCancelItem = (targetItemOrRemarks, maybeRemarks) => {
    let item = cancellingItem;
    let remarks = '';

    if (typeof targetItemOrRemarks === 'string') {
      remarks = targetItemOrRemarks;
    } else if (targetItemOrRemarks && typeof targetItemOrRemarks === 'object') {
      item = targetItemOrRemarks;
      remarks = maybeRemarks || '';
    }

    if (item && remarks) {
      if (item.isTask) {
        updateTask(item.id, {
          status: 'cancelled',
          cancelRemarks: remarks.trim(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        cancelWorkRequest(item.id, remarks.trim());
      }
      showToast({
        type: 'warning',
        title: 'Cancelled',
        message: `"${item.title}" cancelled with remarks: "${remarks.trim()}".`,
      });
      setCancellingItem(null);
    }
  };

  const handleRescheduleItem = (targetItemOrPayload, maybePayload) => {
    let item = reschedulingItem;
    let payload = null;

    if (maybePayload) {
      item = targetItemOrPayload;
      payload = maybePayload;
    } else {
      payload = targetItemOrPayload;
    }

    if (item && payload && payload.date) {
      if (item.isTask) {
        updateTask(item.id, {
          date: payload.date,
          startTime: payload.startTime,
          endTime: payload.endTime,
          timeSlot: `${payload.startTime} - ${payload.endTime}`,
          status: 'pending',
          rescheduleNotes: payload.remarks || '',
          updatedAt: new Date().toISOString(),
        });
        if (logRescheduledTask) {
          logRescheduledTask({
            taskId: item.id,
            taskTitle: item.title,
            originalDate: item.date,
            originalStartTime: item.startTime,
            originalEndTime: item.endTime,
            newDate: payload.date,
            newStartTime: payload.startTime,
            newEndTime: payload.endTime,
            reason: payload.remarks || 'Missed task rescheduled from notification popup',
            remarks: payload.remarks || `Rescheduled to ${payload.date} (${payload.startTime} - ${payload.endTime})`,
          });
        }
      } else {
        rescheduleWorkRequest(item.id, {
          date: payload.date,
          rescheduledDate: payload.date,
          startTime: payload.startTime,
          rescheduledStartTime: payload.startTime,
          endTime: payload.endTime,
          rescheduledEndTime: payload.endTime,
          remarks: payload.remarks || '',
          actionRemarks: payload.remarks || '',
        });
      }
      showToast({
        type: 'info',
        title: 'Rescheduled',
        message: `"${item.title}" moved to ${payload.date} (${payload.startTime} - ${payload.endTime}).`,
      });
      setReschedulingItem(null);
    }
  };

  return (
    <>
      <AnimatePresence>
        {!isDismissed && currentItem && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={`missed-popup ${isDark ? 'missed-popup--dark' : 'missed-popup--light'}`}
          >
            {/* Subtle ambient lighting accent */}
            <div className="missed-popup-glow" />

            {/* Header: Attention Pill + Count Badge (if 2+) + Close Button */}
            <div className="missed-popup-header">
              <div className="missed-popup-header-left">
                <span
                  className={`missed-popup-pill ${
                    currentItem.isWorkPaused
                      ? 'missed-popup-pill--paused'
                      : currentItem.isRequest
                      ? 'missed-popup-pill--request'
                      : 'missed-popup-pill--overdue'
                  }`}
                >
                  {currentItem.isWorkPaused ? (
                    <Clock size={11} strokeWidth={2.6} />
                  ) : (
                    <AlertTriangle size={11} strokeWidth={2.6} />
                  )}
                  {currentItem.isWorkPaused ? 'Work Paused' : currentItem.isRequest ? 'Pending Request' : 'Overdue Task'}
                </span>
              </div>

              {/* Top Right: Count Badge (if 2+) & Close Button */}
              <div className="missed-popup-header-right">
                {items.length >= 2 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAllModal(true);
                    }}
                    title="Click to open all notifications module"
                    className={`missed-popup-count-btn ${
                      currentItem.isWorkPaused ? 'missed-popup-count-btn--paused' : 'missed-popup-count-btn--overdue'
                    }`}
                  >
                    <Layers size={11} strokeWidth={2.5} />
                    <span>{items.length} Notifications</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsDismissed(true);
                  }}
                  title="Close notification"
                  className="missed-popup-close-btn"
                >
                  <X size={13} strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* Task Title & Details */}
            {currentItem.isWorkPaused ? (
              <div className="missed-popup-body">
                <h3 className="missed-popup-title">
                  ⏸️ Work Paused: {currentItem.reason || 'Break'}
                </h3>
                <div className="missed-popup-meta missed-popup-meta--paused">
                  {currentItem.stoppedAt && (
                    <span className="missed-popup-meta-item">
                      <Clock size={11} color="#FBBF24" />
                      Stopped at: {currentItem.stoppedAt}
                    </span>
                  )}
                  {currentItem.accumulatedSeconds > 0 && (
                    <span className="missed-popup-logged">
                      · {(currentItem.accumulatedSeconds / 3600).toFixed(1)}h logged
                    </span>
                  )}
                </div>
                {currentItem.remarks && currentItem.remarks !== currentItem.reason && (
                  <div className="missed-popup-remarks">
                    "{currentItem.remarks}"
                  </div>
                )}
              </div>
            ) : (
              <div
                className="missed-popup-body missed-popup-body--clickable"
                onClick={() => setShowAllModal(true)}
                title="Click to view all notifications in module card"
              >
                <h3
                  title={currentItem.title}
                  className="missed-popup-title"
                >
                  {currentItem.title}
                </h3>
                <div className="missed-popup-meta missed-popup-meta--item">
                  {(currentItem.startTime || currentItem.timeSlot) && (
                    <span className="missed-popup-meta-item">
                      <Clock size={11} color="#38BDF8" />
                      {currentItem.timeSlot || `${currentItem.startTime}${currentItem.endTime ? ` - ${currentItem.endTime}` : ''}`}
                    </span>
                  )}
                  {currentItem.date && (
                    <span className="missed-popup-meta-item">
                      <Calendar size={11} color="#C084FC" />
                      {currentItem.date}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons: Work Paused / Stopped Timer -> ONLY show Start Timer button; Otherwise: Completed, Reschedule, Cancel */}
            {currentItem.isWorkPaused || currentItem.isWorkSession || currentItem.isTimer ? (
              <div className="missed-popup-paused-actions">
                <button
                  type="button"
                  id="btn-popup-restart-work"
                  onClick={() => {
                    startWorkSession();
                    showToast({
                      type: 'success',
                      title: 'Work Timer Started',
                      message: 'Live session timer is tracking!',
                    });
                  }}
                  className="missed-popup-start-btn"
                >
                  <Play size={14} fill="#FFFFFF" />
                  <span>Start Timer</span>
                </button>

                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentIndex((prev) => (prev + 1) % items.length);
                    }}
                    className="missed-popup-next-btn"
                  >
                    Next Notification ({items.length - 1} more)
                  </button>
                )}
              </div>
            ) : (
              <div className="missed-popup-actions-grid">
                <button
                  type="button"
                  onClick={() => handleComplete(currentItem)}
                  className="missed-popup-btn-complete"
                >
                  <Check size={12} strokeWidth={2.6} />
                  <span>Completed</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReschedulingItem(currentItem)}
                  className="missed-popup-btn-reschedule"
                >
                  <Calendar size={12} strokeWidth={2.4} />
                  <span>Reschedule</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCancellingItem(currentItem)}
                  className="missed-popup-btn-cancel"
                >
                  <X size={11} strokeWidth={2.6} />
                  <span>Canceled</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* All Notifications Modal (Opened when clicking count or title on card) */}
      <AllMissedTasksModal
        isOpen={showAllModal}
        onClose={() => setShowAllModal(false)}
        missedTasks={items}
        onComplete={handleComplete}
        onReschedule={handleRescheduleItem}
        onCancel={handleCancelItem}
      />

      {/* Mandatory Cancel Remarks Modal */}
      <CancelRemarksModal
        isOpen={!!cancellingItem}
        requestTitle={cancellingItem?.title || ''}
        onClose={() => setCancellingItem(null)}
        onConfirm={(remarks) => handleCancelItem(cancellingItem, remarks)}
      />

      {/* Reschedule Modal */}
      <RescheduleRequestModal
        isOpen={!!reschedulingItem}
        request={reschedulingItem}
        onClose={() => setReschedulingItem(null)}
        onConfirm={(payload) => handleRescheduleItem(reschedulingItem, payload)}
      />
    </>
  );
}

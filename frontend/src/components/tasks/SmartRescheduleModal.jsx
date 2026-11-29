import React, { useState, useMemo } from 'react';
import {
  Wand2,
  Calendar,
  Clock,
  ArrowRight,
  Check,
  AlertCircle,
  Sparkles,
  X,
  CheckCircle2,
  Filter,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString, formatDate, formatTime } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import '../../styles/components/smart-reschedule-modal.css';

// Helper to convert "HH:MM" to minutes from midnight
function timeToMinutes(tStr) {
  if (!tStr) return 0;
  const [h, m] = tStr.split(':').map(Number);
  return h * 60 + (m || 0);
}

// Helper to convert minutes from midnight to "HH:MM"
function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function SmartRescheduleModal({ isOpen, onClose }) {
  const { tasks, updateTask, logRescheduledTask, showToast } = useApp();
  const todayStr = getTodayDateString();

  // Find overdue / unfinished tasks
  const overdueTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        const isNotDone = getEffectiveStatus(t) !== 'completed';
        const isPastDate = t.date < todayStr;
        return isNotDone && isPastDate;
      })
      .sort((a, b) => {
        // High priority first
        const pMap = { high: 3, medium: 2, low: 1 };
        const pa = pMap[a.priority?.toLowerCase()] || 1;
        const pb = pMap[b.priority?.toLowerCase()] || 1;
        if (pb !== pa) return pb - pa;
        // Oldest date first
        return (a.date || '').localeCompare(b.date || '');
      });
  }, [tasks, todayStr]);

  // Compute smart rescheduling plan
  const proposedPlan = useMemo(() => {
    if (overdueTasks.length === 0) return [];

    // Target horizon: Next 4 days (Today, Tomorrow, Day+2, Day+3)
    const targetDates = [];
    const baseDate = new Date();
    for (let i = 0; i < 4; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      targetDates.push(d.toISOString().split('T')[0]);
    }

    // Map booked slots per target day
    const dayBookedSlots = {};
    targetDates.forEach((dateStr) => {
      const existing = tasks.filter((t) => t.date === dateStr && t.startTime && t.endTime);
      dayBookedSlots[dateStr] = existing.map((t) => ({
        start: timeToMinutes(t.startTime),
        end: timeToMinutes(t.endTime),
      }));
    });

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const plan = [];

    overdueTasks.forEach((task) => {
      // Determine duration
      let durationMins = 60;
      if (task.startTime && task.endTime) {
        const diff = timeToMinutes(task.endTime) - timeToMinutes(task.startTime);
        if (diff > 0 && diff <= 240) durationMins = diff;
      }

      let assignedDate = null;
      let assignedStart = null;
      let assignedEnd = null;

      // Find first available gap in working hours 09:00 (540m) to 18:30 (1110m)
      for (const dStr of targetDates) {
        const isToday = dStr === todayStr;
        // If today, only search after current time + 15 mins buffer
        const dayEarliest = isToday ? Math.max(540, currentMins + 15) : 540;
        const dayLatest = 1110;

        if (dayEarliest + durationMins > dayLatest) {
          // No more working hours today, advance to next day
          continue;
        }

        // Get booked intervals sorted
        const booked = (dayBookedSlots[dStr] || []).slice().sort((a, b) => a.start - b.start);

        let candidateStart = dayEarliest;

        for (const slot of booked) {
          if (slot.end <= candidateStart) continue;

          // Check if gap before slot is large enough
          if (slot.start - candidateStart >= durationMins) {
            // Gap found!
            break;
          } else {
            // Move candidate start to end of current slot + 10m buffer
            candidateStart = Math.max(candidateStart, slot.end + 10);
          }
        }

        if (candidateStart + durationMins <= dayLatest) {
          assignedDate = dStr;
          assignedStart = candidateStart;
          assignedEnd = candidateStart + durationMins;

          // Book this slot in simulation so subsequent tasks don't overlap
          dayBookedSlots[dStr].push({ start: assignedStart, end: assignedEnd });
          break;
        }
      }

      // Fallback: Day + 1 at 10:00 AM
      if (!assignedDate) {
        assignedDate = targetDates[1] || todayStr;
        assignedStart = 600;
        assignedEnd = 600 + durationMins;
      }

      plan.push({
        task,
        originalDate: task.date,
        originalStartTime: task.startTime,
        originalEndTime: task.endTime,
        proposedDate: assignedDate,
        proposedStartTime: minutesToTime(assignedStart),
        proposedEndTime: minutesToTime(assignedEnd),
        selected: true,
      });
    });

    return plan;
  }, [overdueTasks, tasks, todayStr]);

  // Selected state
  const [selectedMap, setSelectedMap] = useState({});

  // Reset or initialize selection
  const isSelected = (taskId) => {
    return selectedMap[taskId] !== undefined ? selectedMap[taskId] : true;
  };

  const toggleSelect = (taskId) => {
    setSelectedMap((prev) => ({
      ...prev,
      [taskId]: !isSelected(taskId),
    }));
  };

  const handleApplyReschedule = async () => {
    const toApply = proposedPlan.filter((item) => isSelected(item.task.id));
    if (toApply.length === 0) {
      showToast({ type: 'warning', title: 'No Tasks Selected', message: 'Select at least one task to reschedule.' });
      return;
    }

    // Apply updates
    let updatedCount = 0;
    for (const item of toApply) {
      updateTask(item.task.id, {
        date: item.proposedDate,
        startTime: item.proposedStartTime,
        endTime: item.proposedEndTime,
        status: 'pending',
      });
      if (logRescheduledTask) {
        logRescheduledTask({
          taskId: item.task.id,
          taskTitle: item.task.title,
          originalDate: item.task.date,
          originalStartTime: item.task.startTime,
          originalEndTime: item.task.endTime,
          newDate: item.proposedDate,
          newStartTime: item.proposedStartTime,
          newEndTime: item.proposedEndTime,
          reason: 'Smart auto-rescheduled overdue task',
          remarks: `Smart rescheduled to ${item.proposedDate} (${item.proposedStartTime} – ${item.proposedEndTime})`,
        });
      }
      updatedCount++;
    }

    showToast({
      type: 'success',
      title: 'Auto-Balancing Complete! 🤖✨',
      message: `Successfully rescheduled ${updatedCount} overdue task${updatedCount === 1 ? '' : 's'} into open calendar slots!`,
    });

    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="smart-reschedule-backdrop"
        onClick={onClose}
      />
      <div className="smart-reschedule-modal">
        {/* Modal Header */}
        <div className="smart-reschedule-header">
          <div className="smart-reschedule-header-left">
            <div className="smart-reschedule-header-icon">
              <Wand2 size={20} />
            </div>
            <div>
              <h3 className="smart-reschedule-title">
                Smart Schedule Auto-Balancing
              </h3>
              <span className="smart-reschedule-subtitle">
                Intelligently redistribute overdue & unfinished tasks into open calendar gaps
              </span>
            </div>
          </div>

          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="smart-reschedule-body">
          {overdueTasks.length === 0 ? (
            <div className="smart-reschedule-empty">
              <div className="smart-reschedule-empty-icon">
                <CheckCircle2 size={28} />
              </div>
              <h4 className="smart-reschedule-empty-title">All Caught Up!</h4>
              <p className="smart-reschedule-empty-desc">
                No overdue or missed tasks were found from previous days. Your schedule is completely balanced and on track.
              </p>
            </div>
          ) : (
            <>
              {/* Strategy Banner */}
              <div className="smart-reschedule-banner">
                <Sparkles size={18} color="var(--primary-color)" className="smart-reschedule-banner-icon" />
                <span>
                  Found <strong>{overdueTasks.length} overdue task{overdueTasks.length === 1 ? '' : 's'}</strong>. The auto-balancer analyzed upcoming calendar gaps and prioritized high-urgency items into non-conflicting time slots.
                </span>
              </div>

              {/* Tasks Redistribution Preview List */}
              <div className="smart-reschedule-list">
                {proposedPlan.map((item) => {
                  const selected = isSelected(item.task.id);
                  const isHigh = item.task.priority?.toLowerCase() === 'high';

                  return (
                    <div
                      key={item.task.id}
                      onClick={() => toggleSelect(item.task.id)}
                      className={`smart-reschedule-item ${selected ? 'smart-reschedule-item--selected' : ''}`}
                    >
                      {/* Left: Checkbox + Title */}
                      <div className="smart-reschedule-item-left">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleSelect(item.task.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="smart-reschedule-checkbox"
                        />

                        <div>
                          <div className="smart-reschedule-item-title-row">
                            <span className="smart-reschedule-item-title">
                              {item.task.title}
                            </span>
                            {isHigh && (
                              <span className="badge smart-reschedule-high-badge">
                                High Priority
                              </span>
                            )}
                          </div>

                          <div className="smart-reschedule-item-orig">
                            <span>Originally: {formatDate(item.originalDate, { month: 'short', day: 'numeric' })}</span>
                            {item.originalStartTime && (
                              <span>({formatTime(item.originalStartTime)})</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Proposed Slot Arrow */}
                      <div className="smart-reschedule-slot-box">
                        <ArrowRight size={14} color="var(--primary-color)" />
                        <div className="smart-reschedule-slot-text">
                          <div className="smart-reschedule-slot-date">
                            {item.proposedDate === todayStr ? 'Today' : formatDate(item.proposedDate, { weekday: 'short', month: 'short', day: 'numeric' })}
                          </div>
                          <div className="smart-reschedule-slot-time">
                            {formatTime(item.proposedStartTime)} - {formatTime(item.proposedEndTime)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="smart-reschedule-footer">
          <span className="smart-reschedule-count">
            {overdueTasks.length > 0 && (
              <>
                {proposedPlan.filter((p) => isSelected(p.task.id)).length} of {proposedPlan.length} tasks ready to reschedule
              </>
            )}
          </span>

          <div className="smart-reschedule-footer-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Cancel
            </button>
            {overdueTasks.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm smart-reschedule-apply-btn"
                onClick={handleApplyReschedule}
              >
                <Sparkles size={14} /> Apply Smart Reschedule
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default SmartRescheduleModal;

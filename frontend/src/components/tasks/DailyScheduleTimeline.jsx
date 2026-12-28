import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  Check,
  AlertCircle,
  Plus,
  Calendar as CalendarIcon,
  MapPin,
  Target,
  Edit2,
  Trash2,
  MoreHorizontal,
  Radio,
  X,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, getTodayDateString } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import '../../styles/components/daily-schedule-timeline.css';

function formatPaddedTime(timeStr, is12Hour = true) {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  let h = parseInt(hStr, 10);
  const m = mStr || '00';
  if (!is12Hour) {
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
}

function getEffectiveEndTime(startTime, endTime) {
  if (endTime) return endTime;
  if (!startTime) return '';
  const [sH, sM] = startTime.split(':').map(Number);
  const eH = (sH + 1) % 24;
  return `${String(eH).padStart(2, '0')}:${String(sM || 0).padStart(2, '0')}`;
}

function getDurationString(startTime, endTime) {
  if (!startTime) return 'Flexible';
  const [sH, sM] = startTime.split(':').map(Number);
  let endH, endM;
  if (endTime) {
    [endH, endM] = endTime.split(':').map(Number);
  } else {
    endH = sH + 1;
    endM = sM || 0;
  }
  let sTotal = sH * 60 + (sM || 0);
  let eTotal = endH * 60 + (endM || 0);
  if (eTotal < sTotal) eTotal += 24 * 60;
  const diff = Math.max(15, eTotal - sTotal);
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (hours > 0) return `${hours}h 00m`;
  return `${minutes}m`;
}

export function DailyScheduleTimeline({
  date = getTodayDateString(),
  items: propItems = null,
  includeEvents = true,
  compact = false,
  showHeader = true,
  title = null,
  subtitle = null,
  onAddTask = null,
  onAddEvent = null,
  emptyMessage = 'No schedule entries for this date.',
  maxItems = null,
  animatedCascade = false,
  readOnly = false,
  showActions = true,
}) {
  const {
    tasks = [],
    events = [],
    categories = [],
    goals = [],
    settings = {},
    toggleTaskComplete,
    updateTask,
    showToast,
    openModal,
    deleteEvent,
    deleteTask,
  } = useApp();

  const [openMenuId, setOpenMenuId] = useState(null);

  // Close menu on outside click or Escape key
  useEffect(() => {
    if (!openMenuId) return;
    const handleOutsideClick = (e) => {
      if (e.target.closest && e.target.closest('.timeline-action-menu-wrap')) {
        return;
      }
      setOpenMenuId(null);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const is12Hour = settings.timeFormat !== '24h';
  const todayStr = getTodayDateString();
  const isToday = date === todayStr;

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // Derive schedule items for date if propItems not provided
  const scheduleItems = React.useMemo(() => {
    if (propItems) return propItems;

    let list = [];
    const dayTasks = tasks
      .filter((t) => t.date === date)
      .map((t) => ({ ...t, isEvent: false }));
    list = [...list, ...dayTasks];

    if (includeEvents && events) {
      const dayEvents = events
        .filter((e) => e.date === date)
        .map((e) => ({ ...e, isEvent: true }));
      list = [...list, ...dayEvents];
    }

    list.sort((a, b) => {
      const timeA = a.startTime || '99:99';
      const timeB = b.startTime || '99:99';
      return timeA.localeCompare(timeB);
    });

    if (maxItems && maxItems > 0) {
      return list.slice(0, maxItems);
    }
    return list;
  }, [propItems, tasks, events, date, includeEvents, maxItems]);

  const totalCount = scheduleItems.length;
  const completedCount = scheduleItems.filter(
    (item) => !item.isEvent && getEffectiveStatus(item) === 'completed'
  ).length;

  return (
    <div className={`daily-timeline-container ${compact ? 'compact' : ''}`}>
      {/* Optional Header */}
      {showHeader && (
        <div className="daily-timeline-header">
          <div>
            <h3 className="daily-timeline-title">
              <Clock size={compact ? 16 : 18} color="var(--primary-color)" />
              {title || `${formatDate(date, { month: 'short', day: 'numeric' })} Schedule Timeline`}
            </h3>
            <span className="daily-timeline-subtitle">
              {subtitle ||
                (totalCount > 0
                  ? `${totalCount} ${totalCount === 1 ? 'item' : 'items'} • ${completedCount} completed`
                  : isToday
                  ? 'Chronological sequence for today'
                  : 'Planned timeline sequence')}
            </span>
          </div>

          {showActions && !readOnly && (
            <div className="daily-timeline-header-actions">
              {onAddTask ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onAddTask}
                >
                  <Plus size={13} /> Add
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal('task', { date })}
                >
                  <Plus size={13} /> Add
                </button>
              )}
              {includeEvents && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onAddEvent ? onAddEvent : () => openModal('event', { date })}
                >
                  <CalendarIcon size={13} /> Event
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Timeline List Body */}
      {totalCount === 0 ? (
        <div className="daily-timeline-empty">
          <CalendarIcon size={32} strokeWidth={1.5} color="var(--text-muted)" className="timeline-empty-icon" />
          <p>{emptyMessage}</p>
          {!readOnly && (
            <div className="timeline-empty-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openModal('task', { date })}
              >
                <Plus size={13} /> Schedule Task
              </button>
              {includeEvents && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openModal('event', { date })}
                >
                  <CalendarIcon size={13} /> Add Event
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="daily-timeline-list">
          {scheduleItems.map((item, idx, arr) => {
            const isEvent = !!item.isEvent;
            const category = categories.find((c) => c.id === item.categoryId) || {
              color: isEvent ? '#8B5CF6' : '#1769FF',
              name: isEvent ? 'Event' : 'General',
            };

            const isCompleted = !isEvent && getEffectiveStatus(item) === 'completed';
            const isCancelled = !isEvent && getEffectiveStatus(item) === 'cancelled';
            const toList = !isEvent ? (item.rescheduledToMappings || []) : [];
            const fromList = !isEvent ? (item.rescheduledFromMappings || []) : [];
            const isRescheduledOut = toList.length > 0;
            const latestTo = toList[toList.length - 1]?.reschedule;
            const latestFrom = fromList[fromList.length - 1]?.reschedule;

            // Helper to accurately resolve the state of any item
            const resolveItemState = (itm) => {
              if (!itm) return null;
              if (itm.isEvent) return 'event';
              const eff = getEffectiveStatus(itm);
              if (eff === 'cancelled') return 'cancelled';
              if (eff === 'completed') return 'completed';
              if (eff === 'rescheduled' || itm.isRescheduled || (itm.rescheduledToMappings && itm.rescheduledToMappings.length > 0)) {
                return 'rescheduled';
              }
              if (itm.startTime) {
                const [sH, sM] = itm.startTime.split(':').map(Number);
                const startM = sH * 60 + (sM || 0);
                let endM = startM + 60;
                if (itm.endTime) {
                  const [eH, eM] = itm.endTime.split(':').map(Number);
                  endM = eH * (eM !== undefined ? 60 : 0) + (eM || 0);
                  if (endM < startM) endM += 24 * 60;
                }
                if (isToday) {
                  if (nowMinutes >= startM && nowMinutes < endM) return 'in_progress';
                  if (nowMinutes >= endM) return 'overdue';
                  return 'upcoming';
                }
              }
              return eff === 'overdue' ? 'overdue' : 'upcoming';
            };

            const itemState = resolveItemState(item);

            const isFirst = idx === 0;
            const isLast = idx === arr.length - 1;

            const prevItem = !isFirst ? arr[idx - 1] : null;
            const prevItemState = resolveItemState(prevItem);

            // Unified Connector Color Resolver:
            // - If node is completed -> line is 100% solid green (#10B981)
            // - If node is overdue/missed -> line is 100% solid red (#EF4444)
            // - If node is in progress -> line is 100% solid blue (#0284C7)
            // - Otherwise -> subtle theme-adaptive track (no white glare/discoloration)
            const getConnectorClass = (state) => {
              if (state === 'completed') return 'segment-done';
              if (state === 'overdue') return 'segment-overdue';
              if (state === 'in_progress') return 'segment-in-progress';
              return 'segment-pending';
            };

            // Top segment arrives from prevItem down to current item:
            const topSegmentClass = getConnectorClass(prevItemState);

            // Bottom segment leaves current item down towards nextItem:
            const bottomSegmentClass = getConnectorClass(itemState);

            const linkedGoal = goals.find(
              (g) => g.id === item.goalId || g.relatedTaskIds?.includes(item.id)
            );

            // Time strings
            const startTimeFormatted = formatPaddedTime(item.startTime, is12Hour);
            const effectiveEndTime = getEffectiveEndTime(item.startTime, item.endTime);
            const endTimeFormatted = formatPaddedTime(effectiveEndTime, is12Hour);
            const durationStr = getDurationString(item.startTime, item.endTime);

            const priorityLower = !isEvent && item.priority ? item.priority.toLowerCase() : '';
            const priorityMod =
              priorityLower === 'high'
                ? 'timeline-priority-pill--high'
                : priorityLower === 'low'
                ? 'timeline-priority-pill--low'
                : '';

            const itemContent = (
              <>
                {/* Continuous Seamless Timeline Rail */}
                <div className="timeline-rail timeline-rail--fixed">
                  {/* Top connector segment */}
                  {!isFirst && (
                    <div
                      className={`timeline-line-segment top timeline-line-segment--top ${topSegmentClass}`}
                    />
                  )}

                  {/* Circular Node */}
                  <div
                    className={`timeline-node timeline-node--styled node-${itemState} ${readOnly ? 'timeline-node--readonly' : ''}`}
                    style={itemState === 'cancelled' ? { background: '#EF4444', borderColor: '#EF4444', cursor: 'default' } : undefined}
                    onClick={() => {
                      if (!readOnly && !isRescheduledOut && !isCancelled) {
                        if (!isEvent) toggleTaskComplete(item.id);
                        else openModal('event', item);
                      }
                    }}
                    title={
                      isEvent
                        ? `Event: ${item.title}`
                        : isCancelled
                        ? 'Cancelled'
                        : isCompleted
                        ? 'Completed'
                        : itemState === 'in_progress'
                        ? 'In Progress (Active)'
                        : itemState === 'overdue'
                        ? 'Overdue'
                        : 'Scheduled'
                    }
                  >
                    {itemState === 'cancelled' ? (
                      <X size={11} strokeWidth={3} color="#ffffff" />
                    ) : itemState === 'completed' ? (
                      <Check size={11} strokeWidth={3.2} color="#ffffff" />
                    ) : itemState === 'in_progress' ? (
                      <span className="timeline-node-pulse-dot" />
                    ) : itemState === 'overdue' ? (
                      <AlertCircle size={11} strokeWidth={2.8} color="#ffffff" />
                    ) : (
                      <span className="timeline-node-dot timeline-node-dot--styled" />
                    )}
                  </div>

                  {/* Bottom connector segment */}
                  {!isLast && (
                    <div
                      className={`timeline-line-segment bottom timeline-line-segment--bottom ${bottomSegmentClass}`}
                    />
                  )}
                </div>

                {/* Horizontal Modern Schedule Sequence Card */}
                <div
                  className={`timeline-seq-card timeline-seq-card--styled status-${itemState} ${readOnly ? 'timeline-seq-card--readonly' : ''} ${openMenuId === item.id ? 'timeline-seq-card--menu-open' : ''}`}
                  style={
                    itemState !== 'in_progress' && itemState !== 'overdue' && itemState !== 'completed'
                      ? { borderLeftColor: category.color || '#3B82F6' }
                      : undefined
                  }
                  onClick={() => {
                    if (!readOnly) {
                      if (isEvent) openModal('event', item);
                      else openModal('task', item);
                    }
                  }}
                >
                  {/* Column 1: Modern Glass Time Badge */}
                  <div className="timeline-time-badge">
                    <span className={`timeline-time-start ${itemState === 'in_progress' ? 'timeline-time-start--active' : ''}`}>
                      {startTimeFormatted || 'All Day'}
                    </span>
                    <span className="timeline-time-end">
                      {endTimeFormatted ? `→ ${endTimeFormatted}` : 'Flexible'}
                    </span>
                  </div>

                  {/* Column 2: Quick Toggle Checkmark Button (or X if cancelled, R if rescheduled) */}
                  {!isEvent && isCancelled ? (
                    <span
                      title={item.cancelRemarks ? `Cancelled: ${item.cancelRemarks}` : 'Cancelled'}
                      className="timeline-quick-check"
                      style={{
                        borderColor: 'rgba(239, 68, 68, 0.7)',
                        background: 'rgba(239, 68, 68, 0.16)',
                        color: '#F87171',
                        cursor: 'default',
                      }}
                    >
                      <X size={12} strokeWidth={3} />
                    </span>
                  ) : !isEvent && isRescheduledOut ? (
                    <span
                      title={
                        latestTo
                          ? `Rescheduled to ${latestTo.newDate}${latestTo.newStartTime ? ` (${latestTo.newStartTime})` : ''}`
                          : 'Rescheduled'
                      }
                      className="timeline-quick-check"
                      style={{
                        borderColor: 'rgba(59, 130, 246, 0.7)',
                        background: 'rgba(59, 130, 246, 0.16)',
                        color: '#60A5FA',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        cursor: 'default',
                      }}
                    >
                      R
                    </span>
                  ) : (
                    !readOnly && !isEvent && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTaskComplete(item.id);
                        }}
                        title={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                        className={`timeline-quick-check ${isCompleted ? 'timeline-quick-check--completed' : ''}`}
                      >
                        {isCompleted && <Check size={13} strokeWidth={3.2} />}
                      </button>
                    )
                  )}

                  {/* Column 3: Title & Description */}
                  <div className="timeline-item-body">
                    <div className="timeline-item-title-row">
                      <h4
                        className={`timeline-item-title ${isCompleted || isCancelled ? 'timeline-item-title--completed' : ''}`}
                        title={item.title}
                      >
                        {item.title}
                      </h4>
                    </div>
                    <p className="timeline-item-desc" title={item.description}>
                      {item.description || 'No description provided'}
                    </p>
                    {isCancelled && (
                      <div
                        style={{
                          marginTop: '3px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          color: '#FCA5A5',
                        }}
                      >
                        Cancelled{item.cancelRemarks ? ` — Reason: ${item.cancelRemarks}` : ''}
                      </div>
                    )}
                    {(latestTo || latestFrom) && (
                      <div
                        style={{
                          marginTop: 3,
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          color: latestTo ? '#FBBF24' : '#38BDF8',
                        }}
                      >
                        {latestTo
                          ? `${toList.length > 1 ? `Rescheduled (${toList.length}×)` : 'Rescheduled'} → ${latestTo.newDate}${latestTo.newStartTime ? ` (${formatPaddedTime(latestTo.newStartTime, true)}${latestTo.newEndTime ? ` - ${formatPaddedTime(latestTo.newEndTime, true)}` : ''})` : ''}`
                          : `Rescheduled from ${latestFrom.previousDate}${latestFrom.previousStartTime ? ` (${formatPaddedTime(latestFrom.previousStartTime, true)}${latestFrom.previousEndTime ? ` - ${formatPaddedTime(latestFrom.previousEndTime, true)}` : ''})` : ''}`}
                      </div>
                    )}
                  </div>

                  {/* Column 4: Badges (Category + Priority + Goal) */}
                  <div className="timeline-badges-col">
                    {/* Category Capsule */}
                    <span
                      className="timeline-cat-pill"
                      style={{
                        backgroundColor: `${category.color}20`,
                        color: category.color,
                        borderColor: `${category.color}50`,
                      }}
                    >
                      <span className="timeline-cat-dot" style={{ background: category.color }} />
                      {category.name}
                    </span>

                    {/* Priority Capsule */}
                    {!isEvent && item.priority && (
                      <span className={`timeline-priority-pill ${priorityMod}`}>
                        <span className="timeline-priority-dot" />
                        {item.priority}
                      </span>
                    )}

                    {/* Goal Capsule */}
                    {linkedGoal && (
                      <span className="timeline-goal-pill" title={`Goal: ${linkedGoal.title}`}>
                        <Target size={9} />
                        {linkedGoal.title}
                      </span>
                    )}
                  </div>

                  {/* Column 5: Status Badge & Duration */}
                  <div className="timeline-status-col">
                    {isCancelled ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div
                          className="timeline-status-pill"
                          style={{
                            background: 'rgba(239, 68, 68, 0.16)',
                            color: '#F87171',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            cursor: 'default',
                          }}
                        >
                          <X size={11} strokeWidth={3} />
                          Cancelled
                        </div>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateTask(item.id, {
                                status: 'pending',
                                cancelRemarks: null,
                                updatedAt: new Date().toISOString(),
                              });
                              if (showToast) {
                                showToast({
                                  type: 'info',
                                  title: 'Task Restored',
                                  message: `"${item.title}" restored to pending. You can now complete or reschedule it.`,
                                });
                              }
                            }}
                            title="Convert cancelled task back to active task (Re-Task)"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '9999px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              border: '1px solid rgba(59, 130, 246, 0.45)',
                              background: 'rgba(59, 130, 246, 0.16)',
                              color: '#60A5FA',
                              cursor: 'pointer',
                            }}
                          >
                            <RotateCcw size={10} strokeWidth={2.5} />
                            Re-Task
                          </button>
                        )}
                      </div>
                    ) : isRescheduledOut ? (
                      <div
                        className="timeline-status-pill"
                        style={{
                          background: 'rgba(59, 130, 246, 0.16)',
                          color: '#60A5FA',
                          border: '1px solid rgba(59, 130, 246, 0.35)',
                        }}
                      >
                        Rescheduled
                      </div>
                    ) : (
                      itemState === 'completed' && (
                        <div
                          className="timeline-status-pill timeline-status-pill--completed"
                          onClick={(e) => {
                            if (!readOnly && !isEvent) {
                              e.stopPropagation();
                              toggleTaskComplete(item.id);
                            }
                          }}
                          title={readOnly ? '' : 'Click to mark as pending'}
                        >
                          <Check size={11} strokeWidth={3} />
                          Completed
                        </div>
                      )
                    )}

                    {itemState === 'in_progress' && (
                      <div
                        className="timeline-status-pill timeline-status-pill--in-progress"
                        onClick={(e) => {
                          if (!readOnly && !isEvent) {
                            e.stopPropagation();
                            toggleTaskComplete(item.id);
                          }
                        }}
                        title={readOnly ? '' : 'Click to mark as complete'}
                      >
                        <Radio size={11} className="pulse-glow" />
                        In Progress
                      </div>
                    )}

                    {itemState === 'upcoming' && (
                      <div
                        className="timeline-status-pill timeline-status-pill--upcoming"
                        onClick={(e) => {
                          if (!readOnly && !isEvent) {
                            e.stopPropagation();
                            toggleTaskComplete(item.id);
                          }
                        }}
                        title={readOnly ? '' : 'Click to mark as complete'}
                      >
                        <Clock size={10} />
                        Upcoming
                      </div>
                    )}

                    {itemState === 'overdue' && (
                      <div
                        className="timeline-status-pill timeline-status-pill--overdue"
                        onClick={(e) => {
                          if (!readOnly && !isEvent) {
                            e.stopPropagation();
                            toggleTaskComplete(item.id);
                          }
                        }}
                        title={readOnly ? '' : 'Click to mark as complete'}
                      >
                        <AlertCircle size={11} strokeWidth={2.5} />
                        Overdue
                      </div>
                    )}

                    {itemState === 'event' && (
                      <div className="timeline-status-pill timeline-status-pill--event">
                        <CalendarIcon size={11} />
                        Event
                      </div>
                    )}
                  </div>

                  {/* Column 6: Actions Menu (...) */}
                  <div
                    className={`timeline-action-menu-wrap timeline-action-menu-wrap--styled ${openMenuId === item.id ? 'timeline-action-menu-wrap--open' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="btn-icon timeline-action-menu-btn"
                      onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                      aria-label="Actions"
                    >
                      <MoreHorizontal size={17} />
                    </button>

                    {openMenuId === item.id && (
                      <>
                        <div
                          className="timeline-action-backdrop"
                          onClick={() => setOpenMenuId(null)}
                        />
                        <div className="timeline-action-dropdown">
                          {!isEvent && (
                            isCancelled ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm timeline-action-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  updateTask(item.id, {
                                    status: 'pending',
                                    cancelRemarks: null,
                                    updatedAt: new Date().toISOString(),
                                  });
                                  if (showToast) {
                                    showToast({
                                      type: 'info',
                                      title: 'Task Restored',
                                      message: `"${item.title}" restored to pending.`,
                                    });
                                  }
                                }}
                              >
                                <RotateCcw size={13} />
                                Re-Task (Restore)
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm timeline-action-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  toggleTaskComplete(item.id);
                                }}
                              >
                                <Check size={13} />
                                {isCompleted ? 'Mark Pending' : 'Mark Completed'}
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm timeline-action-item"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (isEvent) openModal('event', item);
                              else openModal('task', item);
                            }}
                          >
                            <Edit2 size={13} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm timeline-action-item timeline-action-item--danger"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (isEvent) deleteEvent(item.id);
                              else deleteTask(item.id);
                            }}
                          >
                            <Trash2 size={13} />
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </>
            );

            if (animatedCascade) {
              return (
                <motion.div
                  key={item.id || `timeline-item-${idx}`}
                  initial={{ opacity: 0, x: -24, y: 12 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{
                    duration: 0.42,
                    delay: idx * 0.12,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`timeline-item-wrapper timeline-item-wrapper--rel ${isCompleted ? 'is-completed' : ''} ${
                    itemState === 'overdue' ? 'is-overdue' : ''
                  }`}
                  style={{
                    zIndex: openMenuId === item.id ? 100 : (scheduleItems.length - idx),
                  }}
                >
                  {itemContent}
                </motion.div>
              );
            }

            return (
              <div
                key={item.id || `timeline-item-${idx}`}
                className={`timeline-item-wrapper timeline-item-wrapper--rel ${isCompleted ? 'is-completed' : ''} ${
                  itemState === 'overdue' ? 'is-overdue' : ''
                }`}
                style={{
                  zIndex: openMenuId === item.id ? 100 : (scheduleItems.length - idx),
                }}
              >
                {itemContent}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

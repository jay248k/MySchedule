import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Check, Plus, ListTodo, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatTime, formatDate, getTodayDateString } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import { cookieUtils } from '../../utils/cookieUtils';
import { RescheduleInfoModal } from './RescheduleInfoModal';
import '../../styles/components/day-google-calendar.css';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function DayGoogleCalendar({
  selectedDate = getTodayDateString(),
  tasks = [],
  categories = [],
  events = [],
}) {
  const { updateTask, updateEvent, toggleTaskComplete, openModal, showToast, settings } = useApp();
  const is12Hour = settings?.timeFormat !== '24h';
  const scrollRef = useRef(null);
  const [rescheduleInfoItem, setRescheduleInfoItem] = useState(null);

  // Spacious mode by default for clear time-slot spacing; user can toggle 'No Scroll' anytime
  const [fitToScreen, setFitToScreen] = useState(() => {
    const saved = cookieUtils.get('gcal_fit_screen');
    return saved !== null ? saved === 'true' : false;
  });

  const toggleFitToScreen = () => {
    setFitToScreen((prev) => {
      const next = !prev;
      cookieUtils.set('gcal_fit_screen', String(next), 365);
      return next;
    });
  };

  const [canvasHeight, setCanvasHeight] = useState(720);

  useEffect(() => {
    const measure = () => {
      if (scrollRef.current) {
        const h = scrollRef.current.clientHeight;
        if (h > 150) setCanvasHeight(h);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const ro = new ResizeObserver(measure);
    if (scrollRef.current) ro.observe(scrollRef.current);
    return () => {
      window.removeEventListener('resize', measure);
      ro.disconnect();
    };
  }, []);

  const hourHeight = useMemo(() => {
    if (fitToScreen) {
      return Math.max(48, Math.floor(canvasHeight / 24));
    }
    return 96; // Spacious 96px per hour for clear separation between time slots
  }, [fitToScreen, canvasHeight]);

  const totalGridHeight = useMemo(() => {
    return fitToScreen ? Math.max(canvasHeight, 24 * hourHeight) : 24 * hourHeight;
  }, [fitToScreen, canvasHeight, hourHeight]);

  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverSlot, setDragOverSlot] = useState(null); // { hour: number, minute: number }
  const [resizingItem, setResizingItem] = useState(null); // { id, isEvent, startMins, initialDuration, currentDurationMins }
  const [isAllDayModalOpen, setIsAllDayModalOpen] = useState(false);
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  const todayStr = getTodayDateString();
  const isToday = selectedDate === todayStr;

  // Live timer for current red line
  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000); // update every 30s
    return () => clearInterval(timer);
  }, []);

  // Filter items for selected day
  const dayTasks = useMemo(
    () => tasks.filter((t) => t.date === selectedDate),
    [tasks, selectedDate]
  );

  const dayEvents = useMemo(
    () => events.filter((e) => e.date === selectedDate),
    [events, selectedDate]
  );

  // Separate all-day tasks from timed tasks
  const { timedTasks, allDayTasks } = useMemo(() => {
    const timed = [];
    const allDay = [];

    dayTasks.forEach((t) => {
      if (t.startTime && t.startTime.includes(':')) {
        const [sh, sm] = t.startTime.split(':').map(Number);
        let [eh, em] = t.endTime && t.endTime.includes(':') ? t.endTime.split(':').map(Number) : [sh + 1, sm];
        let startMins = sh * 60 + sm;
        let endMins = eh * 60 + em;
        if (endMins <= startMins) endMins = startMins + 60; // minimum 1h fallback

        timed.push({
          ...t,
          isEvent: false,
          startMins,
          endMins,
          durationMins: Math.max(30, endMins - startMins),
        });
      } else {
        allDay.push({ ...t, isEvent: false });
      }
    });

    dayEvents.forEach((e) => {
      if (e.startTime && e.startTime.includes(':')) {
        const [sh, sm] = e.startTime.split(':').map(Number);
        let [eh, em] = e.endTime && e.endTime.includes(':') ? e.endTime.split(':').map(Number) : [sh + 1, sm];
        let startMins = sh * 60 + sm;
        let endMins = eh * 60 + em;
        if (endMins <= startMins) endMins = startMins + 60;

        timed.push({
          ...e,
          isEvent: true,
          startMins,
          endMins,
          durationMins: Math.max(30, endMins - startMins),
        });
      } else {
        allDay.push({ ...e, isEvent: true });
      }
    });

    // Overlapping column layout algorithm
    timed.sort((a, b) => a.startMins - b.startMins || b.durationMins - a.durationMins);

    // Compute overlapping clusters
    for (let i = 0; i < timed.length; i++) {
      const itemA = timed[i];
      let overlapGroup = [itemA];

      for (let j = 0; j < timed.length; j++) {
        if (i === j) continue;
        const itemB = timed[j];
        if (itemA.startMins < itemB.endMins && itemA.endMins > itemB.startMins) {
          overlapGroup.push(itemB);
        }
      }

      const totalCols = Math.max(1, overlapGroup.length);
      const colIndex = overlapGroup.indexOf(itemA);

      itemA.colIndex = colIndex;
      itemA.totalCols = totalCols;
    }

    return { timedTasks: timed, allDayTasks: allDay };
  }, [dayTasks, dayEvents]);

  // Auto-scroll on mount to earliest task or current time / 7:30 AM when in scroll view
  useEffect(() => {
    if (!fitToScreen && scrollRef.current) {
      let scrollTargetMins = 450; // default 7:30 AM
      if (timedTasks.length > 0) {
        scrollTargetMins = Math.max(0, timedTasks[0].startMins - 60);
      } else if (isToday) {
        scrollTargetMins = Math.max(0, currentTimeMinutes - 60);
      }
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = (scrollTargetMins / 60) * hourHeight;
        }
      });
    }
  }, [fitToScreen, selectedDate, timedTasks.length, isToday, hourHeight]);

  // Drag and Drop Handlers
  const handleDragStart = (e, task) => {
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingTaskId(task.id);
  };

  const handleDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverSlot(null);
  };

  const handleDragOver = (e, hour, minute) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!dragOverSlot || dragOverSlot.hour !== hour || dragOverSlot.minute !== minute) {
      setDragOverSlot({ hour, minute });
    }
  };

  const handleDrop = async (e, hour, minute) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingTaskId;
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    // Calculate original duration in minutes
    let origDuration = 60;
    if (task.startTime && task.endTime) {
      const [sh, sm] = task.startTime.split(':').map(Number);
      const [eh, em] = task.endTime.split(':').map(Number);
      const diff = (eh * 60 + em) - (sh * 60 + sm);
      if (diff > 0) origDuration = diff;
    }

    const newStartMins = hour * 60 + minute;
    const newEndMins = newStartMins + origDuration;

    const newStartH = String(Math.floor(newStartMins / 60) % 24).padStart(2, '0');
    const newStartM = String(newStartMins % 60).padStart(2, '0');
    const newEndH = String(Math.floor(newEndMins / 60) % 24).padStart(2, '0');
    const newEndM = String(newEndMins % 60).padStart(2, '0');

    const newStartTime = `${newStartH}:${newStartM}`;
    const newEndTime = `${newEndH}:${newEndM}`;

    const res = await updateTask(task.id, {
      startTime: newStartTime,
      endTime: newEndTime,
      date: selectedDate,
    });

    if (res !== false) {
      showToast({
        type: 'success',
        title: 'Task Rescheduled',
        message: `"${task.title}" rescheduled to ${formatTime(newStartTime, is12Hour)} – ${formatTime(newEndTime, is12Hour)}`,
      });
    }

    setDraggingTaskId(null);
    setDragOverSlot(null);
  };

  // Resize duration handlers (drag top edge for startTime, bottom edge for endTime)
  const handleResizeStart = (e, item, edge = 'bottom') => {
    e.preventDefault();
    e.stopPropagation();

    const startY = e.clientY;
    const initialDuration = item.durationMins || 60;
    const initialEndMins = item.startMins + initialDuration;

    const minsToTimeStr = (mins) => {
      const clamped = Math.max(0, Math.min(1439, mins));
      const h = String(Math.floor(clamped / 60) % 24).padStart(2, '0');
      const m = String(clamped % 60).padStart(2, '0');
      return `${h}:${m}`;
    };

    const computeResize = (clientY) => {
      const deltaY = clientY - startY;
      const deltaMins = Math.round(((deltaY / hourHeight) * 60) / 15) * 15;
      if (edge === 'top') {
        const newStartMins = Math.max(0, Math.min(initialEndMins - 15, item.startMins + deltaMins));
        const newDuration = initialEndMins - newStartMins;
        return { newStartMins, newEndMins: initialEndMins, newDuration };
      }
      const newDuration = Math.max(15, Math.min(1440 - item.startMins, initialDuration + deltaMins));
      return { newStartMins: item.startMins, newEndMins: item.startMins + newDuration, newDuration };
    };

    const onMouseMove = (moveEvent) => {
      const { newStartMins, newDuration } = computeResize(moveEvent.clientY);
      setResizingItem({
        id: item.id,
        isEvent: item.isEvent,
        startMins: newStartMins,
        initialDuration,
        currentDurationMins: newDuration,
      });
    };

    const onMouseUp = (upEvent) => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);

      const { newStartMins, newEndMins, newDuration } = computeResize(upEvent.clientY);
      const newStartTime = minsToTimeStr(newStartMins);
      const newEndTime = minsToTimeStr(newEndMins);

      const patch = edge === 'top' ? { startTime: newStartTime } : { endTime: newEndTime };
      if (item.isEvent) {
        updateEvent(item.id, patch);
      } else {
        updateTask(item.id, patch);
      }

      showToast({
        type: 'success',
        title: 'Duration Updated',
        message: `${formatTime(newStartTime, is12Hour)} – ${formatTime(newEndTime, is12Hour)} (${newDuration} min)`,
      });

      setResizingItem(null);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const nowTopPosition = (currentTimeMinutes / 60) * hourHeight;

  // Format time label for hour axis
  const getHourLabel = (hour) => {
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
  };

  return (
    <div className="gcal-day-container">
      {/* 1. Google Calendar Header Bar (Timezone & Date Column Header) */}
      <div className="gcal-day-header-bar">
        {/* Timezone cell on left axis with Fit Screen toggle */}
        <div className="gcal-timezone-cell gcal-timezone-cell--styled">
          <span className="gcal-tz-label">
            GMT+05:30
          </span>
          <button
            type="button"
            className={`btn btn-ghost btn-xs gcal-fit-btn ${fitToScreen ? 'gcal-fit-btn--active' : ''}`}
            onClick={toggleFitToScreen}
            title={fitToScreen ? "Currently fit to screen without scrolling" : "Click to fit screen"}
          >
            {fitToScreen ? 'No Scroll' : 'Scroll'}
          </button>
        </div>

        {/* Date header with day of week & date badge */}
        <div className="gcal-date-column-header">
          <div className="gcal-date-header-left">
            <div className={`gcal-date-badge ${isToday ? 'gcal-date-badge--today' : ''}`}>
              <span className="gcal-date-badge-weekday">
                {formatDate(selectedDate, { weekday: 'short' })}
              </span>
              <span className="gcal-date-badge-day">
                {selectedDate.split('-')[2]}
              </span>
            </div>

            <div>
              <h2 className="gcal-date-title">
                {formatDate(selectedDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </h2>
              <span className="gcal-date-subtitle">
                {timedTasks.length + allDayTasks.length} scheduled items • Drag tasks to reschedule time slots
              </span>
            </div>
          </div>

          <div className="gcal-header-actions">
            {allDayTasks.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm gcal-allday-trigger-btn"
                onClick={() => setIsAllDayModalOpen(true)}
                title="View all-day tasks list"
              >
                <ListTodo size={15} />
                <span>All-day Tasks</span>
                <span className="gcal-allday-count">{allDayTasks.length}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openModal('task', { date: selectedDate })}
            >
              <Plus size={15} /> Add Task
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Hourly Grid Canvas */}
      <div className={`gcal-day-scroll-canvas ${fitToScreen ? 'no-scroll' : ''}`} ref={scrollRef}>
        {/* Time Axis Column */}
        <div className="gcal-time-axis" style={{ height: `${totalGridHeight}px` }}>
          {HOURS.map((hour) => (
            <div
              key={`hour-label-${hour}`}
              className="gcal-time-axis-hour"
              style={{ height: `${hourHeight}px` }}
            >
              <span>{getHourLabel(hour)}</span>
            </div>
          ))}
        </div>

        {/* Day Grid Canvas with Drop Target Slots */}
        <div className="gcal-grid-canvas" style={{ height: `${totalGridHeight}px` }}>
          {/* Red Current Time Line Indicator (Google Calendar Style) */}
          {isToday && (
            <div
              className="gcal-now-line"
              style={{ top: `${nowTopPosition}px` }}
              title={`Current time: ${formatTime(
                `${String(Math.floor(currentTimeMinutes / 60)).padStart(2, '0')}:${String(
                  currentTimeMinutes % 60
                ).padStart(2, '0')}`,
                is12Hour
              )}`}
            >
              <div className="gcal-now-circle" />
            </div>
          )}

          {/* 24 Hour Rows (each has :00 and :30 drop zones) */}
          {HOURS.map((hour) => {
            const isHoveredTop = dragOverSlot?.hour === hour && dragOverSlot?.minute === 0;
            const isHoveredBottom = dragOverSlot?.hour === hour && dragOverSlot?.minute === 30;

            return (
              <div
                key={`hour-row-${hour}`}
                className="gcal-hour-row"
                style={{ height: `${hourHeight}px` }}
              >
                {/* Half-Hour Dashed Divider */}
                <div className="gcal-half-hour-line" style={{ top: `${hourHeight / 2}px` }} />

                {/* Top Slot (:00) Drop Zone */}
                <div
                  className={`gcal-slot-drop-zone ${isHoveredTop ? 'drag-over' : ''}`}
                  onDragOver={(e) => handleDragOver(e, hour, 0)}
                  onDrop={(e) => handleDrop(e, hour, 0)}
                  onClick={() =>
                    openModal('task', {
                      date: selectedDate,
                      startTime: `${String(hour).padStart(2, '0')}:00`,
                      endTime: `${String((hour + 1) % 24).padStart(2, '0')}:00`,
                    })
                  }
                  title={`Click to schedule task at ${getHourLabel(hour)}`}
                />

                {/* Bottom Slot (:30) Drop Zone */}
                <div
                  className={`gcal-slot-drop-zone ${isHoveredBottom ? 'drag-over' : ''}`}
                  onDragOver={(e) => handleDragOver(e, hour, 30)}
                  onDrop={(e) => handleDrop(e, hour, 30)}
                  onClick={() =>
                    openModal('task', {
                      date: selectedDate,
                      startTime: `${String(hour).padStart(2, '0')}:30`,
                      endTime: `${String((hour + 1) % 24).padStart(2, '0')}:30`,
                    })
                  }
                  title={`Click to schedule task at ${hour % 12 || 12}:30 ${hour >= 12 ? 'PM' : 'AM'}`}
                />
              </div>
            );
          })}

          {/* Render Timed Task & Event Blocks (Google Calendar Style) */}
          {timedTasks.map((item) => {
            const isEvent = !!item.isEvent;
            const category = categories.find((c) => c.id === item.categoryId) || {
              color: isEvent ? '#8B5CF6' : '#2563EB',
              name: isEvent ? 'Event' : 'General',
            };

            const effectiveStatus = isEvent ? 'scheduled' : getEffectiveStatus(item);
            const isCompleted = !isEvent && effectiveStatus === 'completed';
            const isCancelled = !isEvent && effectiveStatus === 'cancelled';
            const isOverdue = !isEvent && effectiveStatus === 'overdue';
            const isRescheduledOut = !isEvent && (item.rescheduledToMappings?.length > 0);
            const hasRescheduleHistory = !isEvent && ((item.rescheduledToMappings?.length || 0) > 0 || (item.rescheduledFromMappings?.length || 0) > 0);

            const isBeingResized = resizingItem?.id === item.id;
            const activeStartMins = isBeingResized ? resizingItem.startMins : item.startMins;
            const activeDuration = isBeingResized
              ? resizingItem.currentDurationMins
              : item.durationMins;

            const topPos = (activeStartMins / 60) * hourHeight;
            const blockHeight = Math.max(
              fitToScreen ? 18 : 26,
              (activeDuration / 60) * hourHeight - 2
            );

            // Column width & left offset for overlapping items
            const widthPct = item.totalCols > 1 ? 100 / item.totalCols - 1.2 : 98;
            const leftPct = item.totalCols > 1 ? item.colIndex * (100 / item.totalCols) + 0.6 : 1;

            const timeDisplay = `${formatTime(item.startTime, is12Hour)} – ${formatTime(
              item.endTime,
              is12Hour
            )}`;

            const isDragging = draggingTaskId === item.id;
            const isShortBlock = blockHeight < 40 || activeDuration <= 30;

            // Google Calendar vibrant solid color palette (respects item.color)
            const baseColor = isCancelled
              ? '#475569'
              : item.color
              ? item.color
              : isCompleted
              ? '#059669' // rich emerald
              : isOverdue
              ? '#DC2626' // vibrant red
              : isEvent
              ? '#7C3AED' // vibrant purple
              : category.color || '#1A73E8'; // vibrant category or Google blue

            return (
              <div
                key={item.id}
                draggable={!isBeingResized && !isEvent && !isCancelled}
                onDragStart={(e) => handleDragStart(e, item)}
                onDragEnd={handleDragEnd}
                onClick={() => (isEvent ? openModal('event', item) : openModal('task', item))}
                className={`gcal-task-block gcal-task-block--styled ${isDragging ? 'is-dragging' : ''} ${
                  isBeingResized ? 'is-resizing' : ''
                } ${isShortBlock ? 'is-short-block' : ''} ${isCompleted ? 'gcal-task-block--completed' : ''}`}
                style={{
                  top: `${topPos}px`,
                  height: `${blockHeight}px`,
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: baseColor,
                  opacity: isCancelled ? 0.78 : undefined,
                  borderLeft: isCancelled ? '3px solid #EF4444' : undefined,
                }}
                title={isCancelled ? `${item.title} • Cancelled${item.cancelRemarks ? ` (${item.cancelRemarks})` : ''}` : `${item.title} • ${timeDisplay} • Drag to reschedule • Click to edit`}
              >
                {/* Top Resize Handle: Drag Up/Down to Adjust Start Time */}
                <div
                  className="gcal-resize-handle gcal-resize-handle--top"
                  onMouseDown={(e) => handleResizeStart(e, item, 'top')}
                  onClick={(e) => e.stopPropagation()}
                  title="Drag up/down to adjust start time"
                >
                  <div className="gcal-resize-bar" />
                </div>

                {/* Line 1: Checkbox + Full Width Title - Perfectly Centered */}
                <div className="gcal-block-header">
                  {!isEvent && !isRescheduledOut && !isCancelled && (
                    <button
                      type="button"
                      className={`gcal-card-check gcal-card-check--sized ${isCompleted ? 'checked' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTaskComplete(item.id);
                      }}
                      title={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                    >
                      {isCompleted && <Check size={10} strokeWidth={3.5} color="#FFFFFF" />}
                    </button>
                  )}
                  {isCancelled && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '15px',
                        height: '15px',
                        borderRadius: '4px',
                        background: 'rgba(239, 68, 68, 0.25)',
                        border: '1px solid rgba(239, 68, 68, 0.7)',
                        color: '#FCA5A5',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                      title="Cancelled"
                    >
                      ✕
                    </span>
                  )}

                  <span
                    className={`gcal-block-title ${isCompleted || isCancelled ? 'gcal-block-title--completed' : ''}`}
                  >
                    {item.title}
                  </span>

                  {hasRescheduleHistory && blockHeight < 52 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRescheduleInfoItem(item);
                      }}
                      title="View reschedule details"
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: '1px solid rgba(255, 255, 255, 0.75)',
                        background: 'rgba(15, 23, 42, 0.45)',
                        color: '#FFFFFF',
                        fontSize: '0.62rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                        padding: 0,
                      }}
                    >
                      R
                    </button>
                  )}

                  {!isEvent && !isCompleted && !isRescheduledOut && !isCancelled && (
                    <button
                      type="button"
                      className="gcal-reschedule-r-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        openModal('reschedule', item);
                      }}
                      title="Reschedule task"
                    >
                      R
                    </button>
                  )}
                </div>

                {/* Line 2: Time Range Display (Only when height allows) */}
                {!isShortBlock && blockHeight >= 42 && (
                  <div className="gcal-block-time">
                    {timeDisplay}
                  </div>
                )}

                {isCancelled && blockHeight >= 46 && (
                  <div className="gcal-reschedule-badge" style={{ background: 'rgba(239, 68, 68, 0.25)', color: '#FECACA', borderColor: 'rgba(239, 68, 68, 0.5)' }}>
                    Cancelled{item.cancelRemarks ? `: ${item.cancelRemarks}` : ''}
                  </div>
                )}

                {!isEvent && (item.rescheduledToMappings?.length > 0 || item.rescheduledFromMappings?.length > 0) && blockHeight >= 52 && (() => {
                  const toList = item.rescheduledToMappings || [];
                  const fromList = item.rescheduledFromMappings || [];
                  const latestTo = toList[toList.length - 1]?.reschedule;
                  const latestFrom = fromList[fromList.length - 1]?.reschedule;
                  return (
                    <>
                      {latestTo && (
                        <div className="gcal-reschedule-badge">
                          {toList.length > 1 ? `Rescheduled (${toList.length}×)` : 'Rescheduled'} → {latestTo.newDate}{latestTo.newStartTime ? ` ${formatTime(latestTo.newStartTime, true)}` : ''}
                        </div>
                      )}
                      {latestFrom && (
                        <div className="gcal-reschedule-badge">
                          Rescheduled from {latestFrom.previousDate}{latestFrom.previousStartTime ? ` ${formatTime(latestFrom.previousStartTime, true)}` : ''}
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Line 3: Category & Priority Badges */}
                {blockHeight >= 56 && (
                  <div className="gcal-block-badges">
                    {category.name && (
                      <span className="gcal-block-cat-badge">
                        {category.name}
                      </span>
                    )}

                    {!isEvent && item.priority && (
                      <span className="gcal-block-priority-badge">
                        {item.priority}
                      </span>
                    )}
                  </div>
                )}

                {/* Bottom Resize Handle: Drag to Increase/Decrease Task Duration */}
                <div
                  className="gcal-resize-handle"
                  onMouseDown={(e) => handleResizeStart(e, item, 'bottom')}
                  onClick={(e) => e.stopPropagation()}
                  title="Drag down to increase task duration, up to shorten"
                >
                  <div className="gcal-resize-bar" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* All-Day Tasks SM Modal */}
      {isAllDayModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsAllDayModalOpen(false)}>
          <div
            className="modal-card gcal-allday-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="gcal-allday-modal-title-wrap">
                <ListTodo size={18} className="gcal-allday-modal-icon" />
                <h3 className="modal-title">All-day Tasks ({allDayTasks.length})</h3>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsAllDayModalOpen(false)}
                aria-label="Close all-day tasks modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body gcal-allday-modal-body">
              {allDayTasks.length === 0 ? (
                <p className="gcal-allday-empty">No all-day tasks for this date.</p>
              ) : (
                <div className="gcal-allday-list">
                  {allDayTasks.map((item) => {
                    const effectiveStatus = !item.isEvent ? getEffectiveStatus(item) : null;
                    const isCompleted = effectiveStatus === 'completed';
                    const cat = categories.find((c) => c.id === item.categoryId);

                    return (
                      <div
                        key={item.id}
                        className={`gcal-allday-list-item ${isCompleted ? 'is-completed' : ''}`}
                        onClick={() => {
                          setIsAllDayModalOpen(false);
                          openModal(item.isEvent ? 'event' : 'task', item);
                        }}
                      >
                        {!item.isEvent && (
                          <button
                            type="button"
                            className={`gcal-allday-check ${isCompleted ? 'is-checked' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTaskComplete(item.id);
                            }}
                            title={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                          >
                            {isCompleted && <Check size={12} strokeWidth={3} />}
                          </button>
                        )}
                        <div className="gcal-allday-item-info">
                          <span className="gcal-allday-item-title">{item.title}</span>
                          <div className="gcal-allday-item-meta">
                            {item.isEvent ? (
                              <span className="gcal-allday-badge gcal-allday-badge--event">Event</span>
                            ) : (
                              <>
                                {cat?.name && (
                                  <span className="gcal-allday-badge">{cat.name}</span>
                                )}
                                {item.priority && (
                                  <span className={`gcal-allday-badge gcal-allday-badge--${String(item.priority).toLowerCase()}`}>
                                    {item.priority}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setIsAllDayModalOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setIsAllDayModalOpen(false);
                  openModal('task', { date: selectedDate });
                }}
              >
                <Plus size={14} /> Add Task
              </button>
            </div>
          </div>
        </div>
      )}

      <RescheduleInfoModal
        item={rescheduleInfoItem}
        onClose={() => setRescheduleInfoItem(null)}
      />
    </div>
  );
}

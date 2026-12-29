import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatTime, formatDate, getTodayDateString } from '../../utils/dateUtils';
import { getEffectiveStatus } from '../../utils/taskUtils';
import { cookieUtils } from '../../utils/cookieUtils';
import { RescheduleInfoModal } from '../tasks/RescheduleInfoModal';
import '../../styles/components/google-week-grid.css';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

// Helper to compute user's timezone formatted as GMT+XX:YY
const getTimezoneString = () => {
  try {
    const offset = -new Date().getTimezoneOffset();
    const sign = offset >= 0 ? '+' : '-';
    const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
    const mins = String(Math.abs(offset) % 60).padStart(2, '0');
    return `GMT${sign}${hours}:${mins}`;
  } catch {
    return 'GMT+05:30';
  }
};

export function GoogleWeekGrid({
  weekDays = [],
  selectedDate,
  onSelectDate,
  onOpenDayDetail,
}) {
  const {
    tasks,
    events,
    categories,
    updateTask,
    updateEvent,
    toggleTaskComplete,
    openModal,
    showToast,
    settings,
  } = useApp();

  const is12Hour = settings?.timeFormat !== '24h';
  const scrollRef = useRef(null);
  const [rescheduleInfoItem, setRescheduleInfoItem] = useState(null);
  const timezoneStr = useMemo(() => getTimezoneString(), []);
  const todayStr = getTodayDateString();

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
    return 96; // Spacious 96px per hour for clear separation between 2AM-3AM, 3AM-4AM, etc.
  }, [fitToScreen, canvasHeight]);

  const totalGridHeight = useMemo(() => {
    return fitToScreen ? Math.max(canvasHeight, 24 * hourHeight) : 24 * hourHeight;
  }, [fitToScreen, canvasHeight, hourHeight]);

  // Drag and drop states
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [dragOverSlot, setDragOverSlot] = useState(null); // { dateStr, hour, minute }

  // Resize duration state: { itemId, isEvent, startMins, initialDurationMins, currentDurationMins }
  const [resizingItem, setResizingItem] = useState(null);

  // Live timer for current red line
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMinutes(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Compute items by day for the 7 days
  const itemsByDay = useMemo(() => {
    const map = {};

    weekDays.forEach((day) => {
      const dayDate = day.dateStr;
      const dayTasks = tasks.filter((t) => t.date === dayDate);
      const dayEvents = events.filter((e) => e.date === dayDate);

      const timed = [];
      const allDay = [];

      dayTasks.forEach((t) => {
        if (t.startTime && t.startTime.includes(':')) {
          const [sh, sm] = t.startTime.split(':').map(Number);
          let [eh, em] =
            t.endTime && t.endTime.includes(':') ? t.endTime.split(':').map(Number) : [sh + 1, sm];
          let startMins = sh * 60 + sm;
          let endMins = eh * 60 + em;
          if (endMins <= startMins) endMins = startMins + 60;

          timed.push({
            ...t,
            isEvent: false,
            startMins,
            endMins,
            durationMins: Math.max(20, endMins - startMins),
          });
        } else {
          allDay.push({ ...t, isEvent: false });
        }
      });

      dayEvents.forEach((e) => {
        if (e.startTime && e.startTime.includes(':')) {
          const [sh, sm] = e.startTime.split(':').map(Number);
          let [eh, em] =
            e.endTime && e.endTime.includes(':') ? e.endTime.split(':').map(Number) : [sh + 1, sm];
          let startMins = sh * 60 + sm;
          let endMins = eh * 60 + em;
          if (endMins <= startMins) endMins = startMins + 60;

          timed.push({
            ...e,
            isEvent: true,
            startMins,
            endMins,
            durationMins: Math.max(20, endMins - startMins),
          });
        } else {
          allDay.push({ ...e, isEvent: true });
        }
      });

      // Sort timed items by start time
      timed.sort((a, b) => a.startMins - b.startMins || b.durationMins - a.durationMins);

      // Multi-column overlapping calculation
      for (let i = 0; i < timed.length; i++) {
        const itemA = timed[i];
        const overlapGroup = [itemA];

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

      map[dayDate] = { timed, allDay };
    });

    return map;
  }, [weekDays, tasks, events]);

  // Auto-scroll when in standard expanded mode
  useEffect(() => {
    if (!fitToScreen && scrollRef.current) {
      let scrollTargetMins = 420; // 7:00 AM
      const targetData = itemsByDay[todayStr] || itemsByDay[selectedDate];
      if (targetData && targetData.timed.length > 0) {
        scrollTargetMins = Math.max(0, targetData.timed[0].startMins - 45);
      }
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = (scrollTargetMins / 60) * hourHeight;
        }
      });
    }
  }, [fitToScreen, todayStr, selectedDate, itemsByDay, hourHeight]);

  // Drag and Drop handlers
  const handleDragStart = (e, item) => {
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ id: item.id, isEvent: item.isEvent, date: item.date })
    );
    e.dataTransfer.effectAllowed = 'move';
    setDraggingTaskId(item.id);
  };

  const handleDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverSlot(null);
  };

  const handleDragOver = (e, dateStr, hour, minute) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (
      !dragOverSlot ||
      dragOverSlot.dateStr !== dateStr ||
      dragOverSlot.hour !== hour ||
      dragOverSlot.minute !== minute
    ) {
      setDragOverSlot({ dateStr, hour, minute });
    }
  };

  const handleDrop = async (e, targetDateStr, hour, minute) => {
    e.preventDefault();
    let data;
    try {
      data = JSON.parse(e.dataTransfer.getData('text/plain'));
    } catch {
      data = { id: draggingTaskId, isEvent: false };
    }

    if (!data?.id) return;

    const item = data.isEvent
      ? events.find((ev) => ev.id === data.id)
      : tasks.find((t) => t.id === data.id);

    if (!item) return;

    // Calculate existing duration in minutes
    let origDuration = 60;
    if (item.startTime && item.endTime) {
      const [sh, sm] = item.startTime.split(':').map(Number);
      const [eh, em] = item.endTime.split(':').map(Number);
      const diff = eh * 60 + em - (sh * 60 + sm);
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

    if (data.isEvent) {
      updateEvent(item.id, {
        date: targetDateStr,
        startTime: newStartTime,
        endTime: newEndTime,
      });
    } else {
      const res = await updateTask(item.id, {
        date: targetDateStr,
        startTime: newStartTime,
        endTime: newEndTime,
      });
      if (res === false) {
        setDraggingTaskId(null);
        setDragOverSlot(null);
        return;
      }
    }

    showToast({
      type: 'success',
      title: 'Rescheduled Successfully',
      message: `"${item.title}" moved to ${formatDate(targetDateStr, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })} at ${formatTime(newStartTime, is12Hour)} – ${formatTime(newEndTime, is12Hour)}`,
    });

    setDraggingTaskId(null);
    setDragOverSlot(null);
  };

  // Resize duration handlers (drag to increase/decrease duration)
  const handleResizeStart = (e, item) => {
    e.preventDefault();
    e.stopPropagation();

    const startY = e.clientY;
    const initialDuration = item.durationMins || 60;

    const onMouseMove = (moveEvent) => {
      const deltaY = moveEvent.clientY - startY;
      // Convert pixels to minutes, snap to 15-minute intervals
      const deltaMins = Math.round(((deltaY / hourHeight) * 60) / 15) * 15;
      const newDuration = Math.max(15, Math.min(1440 - item.startMins, initialDuration + deltaMins));

      setResizingItem({
        id: item.id,
        isEvent: item.isEvent,
        startMins: item.startMins,
        initialDuration,
        currentDurationMins: newDuration,
      });
    };

    const onMouseUp = (upEvent) => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);

      const deltaY = upEvent.clientY - startY;
      const deltaMins = Math.round(((deltaY / hourHeight) * 60) / 15) * 15;
      const finalDuration = Math.max(15, Math.min(1440 - item.startMins, initialDuration + deltaMins));

      const newEndMins = item.startMins + finalDuration;
      const newEndH = String(Math.floor(newEndMins / 60) % 24).padStart(2, '0');
      const newEndM = String(newEndMins % 60).padStart(2, '0');
      const newEndTime = `${newEndH}:${newEndM}`;

      if (item.isEvent) {
        updateEvent(item.id, { endTime: newEndTime });
      } else {
        updateTask(item.id, { endTime: newEndTime });
      }

      showToast({
        type: 'info',
        title: 'Duration Updated',
        message: `"${item.title}" duration set to ${finalDuration} min (${formatTime(
          item.startTime,
          is12Hour
        )} – ${formatTime(newEndTime, is12Hour)})`,
      });

      setResizingItem(null);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const getHourLabel = (hour) => {
    if (hour === 0) return '12 AM';
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return '12 PM';
    return `${hour - 12} PM`;
  };

  const nowTopPosition = (currentTimeMinutes / 60) * hourHeight;

  // Check if any day has all-day items
  const hasAnyAllDay = weekDays.some((d) => (itemsByDay[d.dateStr]?.allDay.length || 0) > 0);

  return (
    <div className="gcal-week-container">
      {/* 1. Week View Header: Timezone + 7 Day Headers */}
      <div className="gcal-week-header-row">
        {/* Left top timezone cell with Fit Screen toggle */}
        <div className="gcal-week-tz-cell gcal-week-tz-stack">
          <span className="gcal-week-tz-label">
            {timezoneStr}
          </span>
          <button
            type="button"
            className={`btn btn-ghost btn-xs gcal-fit-toggle-btn ${fitToScreen ? 'is-fit' : ''}`}
            onClick={toggleFitToScreen}
            title={
              fitToScreen
                ? 'Currently fit to full screen (no scroll needed). Click for expanded scroll view.'
                : 'Scroll view. Click to fit all 24 hours on screen without scrolling.'
            }
          >
            {fitToScreen ? 'No Scroll' : 'Scroll'}
          </button>
        </div>

        {/* 7 Day Column Headers */}
        <div className="gcal-week-days-grid-header">
          {weekDays.map((day) => {
            const isToday = day.dateStr === todayStr;
            const isSelected = day.dateStr === selectedDate;
            const dayItems = itemsByDay[day.dateStr];
            const count = (dayItems?.timed.length || 0) + (dayItems?.allDay.length || 0);

            return (
              <div
                key={day.dateStr}
                className={`gcal-week-day-header-cell ${isToday ? 'is-today' : ''} ${
                  isSelected ? 'is-selected' : ''
                }`}
                onClick={() => {
                  onSelectDate(day.dateStr);
                  if (onOpenDayDetail) onOpenDayDetail(day.dateStr);
                }}
                title={`Click to view schedule details for ${day.dayName}, ${day.dateStr}`}
              >
                <span className="gcal-day-name-label">{day.dayName.toUpperCase()}</span>

                {/* Date Number Pill (Blue Circle if Today like Google Calendar) */}
                <div className={`gcal-day-num-circle ${isToday ? 'is-today-circle' : ''}`}>
                  {day.dayNumber}
                </div>

                {count > 0 && (
                  <span className="gcal-day-count-badge">
                    {count} {count === 1 ? 'item' : 'items'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. All-Day Strip (if any day has all-day items) */}
      {hasAnyAllDay && (
        <div className="gcal-all-day-row">
          <div className="gcal-all-day-label-cell">All-day</div>
          <div className="gcal-all-day-grid-columns">
            {weekDays.map((day) => {
              const allDayItems = itemsByDay[day.dateStr]?.allDay || [];
              return (
                <div key={`allday-${day.dateStr}`} className="gcal-all-day-cell">
                  {allDayItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() =>
                        item.isEvent ? openModal('event', item) : openModal('task', item)
                      }
                      className={`gcal-all-day-pill ${
                        item.isEvent ? 'gcal-all-day-pill--event' : 'gcal-all-day-pill--task'
                      }`}
                      title={`${item.title} (All day)`}
                    >
                      <span>{item.title}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 24-Hour Multi-Column Time Grid Canvas */}
      <div className={`gcal-week-scroll-canvas ${fitToScreen ? 'no-scroll' : ''}`} ref={scrollRef}>
        {/* Left Time Axis */}
        <div className="gcal-time-axis" style={{ height: `${totalGridHeight}px` }}>
          {HOURS.map((hour) => (
            <div
              key={`hour-axis-${hour}`}
              className="gcal-time-axis-hour"
              style={{ height: `${hourHeight}px` }}
            >
              <span>{getHourLabel(hour)}</span>
            </div>
          ))}
        </div>

        {/* 7 Columns Grid */}
        <div className="gcal-week-grid-canvas" style={{ height: `${totalGridHeight}px` }}>
          {/* Render 7 Day Columns */}
          {weekDays.map((day) => {
            const isToday = day.dateStr === todayStr;
            const dayData = itemsByDay[day.dateStr] || { timed: [], allDay: [] };

            return (
              <div
                key={`col-${day.dateStr}`}
                className={`gcal-week-day-column ${isToday ? 'is-today-column' : ''}`}
                style={{ height: `${totalGridHeight}px` }}
              >
                {/* Red Current Time Line across Today's Column */}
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

                {/* 24 Hour Rows for this column */}
                {HOURS.map((hour) => {
                  const isHoveredTop =
                    dragOverSlot?.dateStr === day.dateStr &&
                    dragOverSlot?.hour === hour &&
                    dragOverSlot?.minute === 0;

                  const isHoveredBottom =
                    dragOverSlot?.dateStr === day.dateStr &&
                    dragOverSlot?.hour === hour &&
                    dragOverSlot?.minute === 30;

                  return (
                    <div
                      key={`hour-${day.dateStr}-${hour}`}
                      className="gcal-hour-row"
                      style={{ height: `${hourHeight}px` }}
                    >
                      {/* 30-min dashed line */}
                      <div className="gcal-half-hour-line" style={{ top: `${hourHeight / 2}px` }} />

                      {/* Top slot (:00) drop zone */}
                      <div
                        className={`gcal-slot-drop-zone ${isHoveredTop ? 'drag-over' : ''}`}
                        onDragOver={(e) => handleDragOver(e, day.dateStr, hour, 0)}
                        onDrop={(e) => handleDrop(e, day.dateStr, hour, 0)}
                        onClick={() =>
                          openModal('task', {
                            date: day.dateStr,
                            startTime: `${String(hour).padStart(2, '0')}:00`,
                            endTime: `${String((hour + 1) % 24).padStart(2, '0')}:00`,
                          })
                        }
                        title={`Click to schedule task at ${day.dayName} ${getHourLabel(hour)}`}
                      />

                      {/* Bottom slot (:30) drop zone */}
                      <div
                        className={`gcal-slot-drop-zone ${isHoveredBottom ? 'drag-over' : ''}`}
                        onDragOver={(e) => handleDragOver(e, day.dateStr, hour, 30)}
                        onDrop={(e) => handleDrop(e, day.dateStr, hour, 30)}
                        onClick={() =>
                          openModal('task', {
                            date: day.dateStr,
                            startTime: `${String(hour).padStart(2, '0')}:30`,
                            endTime: `${String((hour + 1) % 24).padStart(2, '0')}:30`,
                          })
                        }
                        title={`Click to schedule task at ${day.dayName} ${hour % 12 || 12}:30 ${
                          hour >= 12 ? 'PM' : 'AM'
                        }`}
                      />
                    </div>
                  );
                })}

                {/* Render Timed Task & Event Cards in this day column (Google Calendar Solid Style) */}
                {dayData.timed.map((item) => {
                  const isEvent = !!item.isEvent;
                  const category = categories.find((c) => c.id === item.categoryId) || {
                    color: isEvent ? '#7C3AED' : '#1A73E8',
                    name: isEvent ? 'Event' : 'General',
                  };

                  const effectiveStatus = isEvent ? 'scheduled' : getEffectiveStatus(item);
                  const isCompleted = !isEvent && effectiveStatus === 'completed';
                  const isCancelled = !isEvent && effectiveStatus === 'cancelled';
                  const isOverdue = !isEvent && effectiveStatus === 'overdue';
                  const isRescheduledOut = !isEvent && (item.rescheduledToMappings?.length > 0);
                  const hasRescheduleHistory = !isEvent && ((item.rescheduledToMappings?.length || 0) > 0 || (item.rescheduledFromMappings?.length || 0) > 0);

                  // Dynamic duration if actively resizing this item
                  const isBeingResized = resizingItem?.id === item.id;
                  const activeDuration = isBeingResized
                    ? resizingItem.currentDurationMins
                    : item.durationMins;

                  const topPos = (item.startMins / 60) * hourHeight;
                  const blockHeight = Math.max(
                    fitToScreen ? 18 : 24,
                    (activeDuration / 60) * hourHeight - 2
                  );

                  // Calculate column width & left offset for overlapping items
                  const widthPct = item.totalCols > 1 ? 100 / item.totalCols - 1.5 : 98;
                  const leftPct =
                    item.totalCols > 1 ? item.colIndex * (100 / item.totalCols) + 0.6 : 1;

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

                  const timeDisplay = `${formatTime(item.startTime, is12Hour)} – ${formatTime(
                    item.endTime,
                    is12Hour
                  )}`;

                  return (
                    <div
                      key={item.id}
                      draggable={!isBeingResized && !isCancelled}
                      onDragStart={(e) => handleDragStart(e, item)}
                      onDragEnd={handleDragEnd}
                      onClick={() => (isEvent ? openModal('event', item) : openModal('task', item))}
                      className={`gcal-task-block gcal-week-task-block ${isDragging ? 'is-dragging' : ''} ${
                        isBeingResized ? 'is-resizing' : ''
                      } ${isShortBlock ? 'is-short-block' : ''} ${isCompleted ? 'is-completed' : ''}`}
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
                      {/* Line 1: Checkbox + Full Width Title - Centered */}
                      <div className={`gcal-week-task-row ${isShortBlock ? 'is-short' : ''}`}>
                        {!isEvent && !isRescheduledOut && !isCancelled && (
                          <button
                            type="button"
                            className={`gcal-card-check gcal-week-card-check ${isCompleted ? 'checked' : ''}`}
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
                          className={`gcal-week-task-title ${isShortBlock ? 'is-short' : ''} ${
                            isCompleted || isCancelled ? 'is-completed' : ''
                          }`}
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

                      {/* Line 2: Time Range Display (Hidden for short 30m blocks) */}
                      {!isShortBlock && blockHeight >= 42 && (
                        <div className="gcal-week-task-time">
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

                      {/* Line 3: Category & Priority Badges (shown if card height >= 56px) */}
                      {blockHeight >= 56 && (
                        <div className="gcal-week-task-badges">
                          {category.name && (
                            <span className="gcal-week-task-cat-badge">
                              {category.name}
                            </span>
                          )}

                          {!isEvent && item.priority && (
                            <span className="gcal-week-task-priority-badge">
                              {item.priority}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Bottom Resize Handle: Drag to Increase/Decrease Task Duration */}
                      <div
                        className="gcal-resize-handle"
                        onMouseDown={(e) => handleResizeStart(e, item)}
                        title="Drag down to increase task duration, up to shorten"
                      >
                        <div className="gcal-resize-bar" />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <RescheduleInfoModal
        item={rescheduleInfoItem}
        onClose={() => setRescheduleInfoItem(null)}
      />
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Play, Square, ExternalLink, Timer, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateString } from '../../utils/dateUtils';
import '../../styles/components/work-hours-clock.css';

export function WorkHoursClock({ tasks = [], selectedDate }) {
  const navigate = useNavigate();
  const {
    activeWorkSession,
    startWorkSession,
    requestStopWorkSession,
    workSessions = [],
    currentLiveWorkSeconds = 0,
  } = useApp();

  const todayStr = getTodayDateString();
  const targetDate = selectedDate || todayStr;

  // Calculate total tracked seconds from recorded sessions for this date
  const todaySessions = workSessions.filter((s) => s.date === targetDate);
  const totalRecordedSeconds = todaySessions.reduce(
    (acc, s) => acc + (Number(s.durationSeconds) || 0),
    0
  );

  // If session is active right now, use single source of truth from AppContext
  const isRunning = Boolean(activeWorkSession?.isRunning);

  // Display mode: Strictly show actual tracked working time in 00:00:00 format
  // When active: shows live tracked session duration (synchronized lock-step across web & mobile)
  // When stopped: shows total recorded work time for today (or 00:00:00 if no work tracked yet)
  const displayTotalSeconds = isRunning
    ? Math.max(totalRecordedSeconds, currentLiveWorkSeconds)
    : totalRecordedSeconds;

  const displayHours = Math.floor(displayTotalSeconds / 3600);
  const displayMins = Math.floor((displayTotalSeconds % 3600) / 60);
  const displaySecs = displayTotalSeconds % 60;

  const hrsStr = String(displayHours).padStart(2, '0');
  const minsStr = String(displayMins).padStart(2, '0');
  const secsStr = String(displaySecs).padStart(2, '0');

  return (
    <div
      className={`card work-hours-clock ${isRunning ? 'work-hours-clock--running' : ''}`}
    >
      {/* Left: Title, Status & Navigation Button */}
      <div className="work-hours-clock__left">
        <div
          className={`work-hours-clock__icon ${isRunning ? 'work-hours-clock__icon--running' : ''}`}
        >
          {isRunning ? (
            <Timer size={18} color="#10B981" className="animate-spin-slow" />
          ) : (
            <Clock size={18} color="var(--primary-color, #1769FF)" />
          )}
        </div>
        <div>
          <div className="work-hours-clock__title-row">
            <span className="work-hours-clock__title">
              Today's Work Tracker
            </span>
            {/* Live Indicator Pill */}
            {isRunning ? (
              <span className="work-hours-clock__live-pill">
                <span className="work-hours-clock__live-dot" />
                LIVE TRACKING
              </span>
            ) : (
              <span className="work-hours-clock__standby-pill">
                {todaySessions.length > 0 ? `${todaySessions.length} SESSIONS LOGGED` : 'STANDBY'}
              </span>
            )}
          </div>
          <div className="work-hours-clock__subtitle">
            {isRunning
              ? activeWorkSession?.taskTitle
                ? `Focus: ${activeWorkSession.taskTitle}`
                : `Started at ${activeWorkSession?.startTime || 'now'}`
              : totalRecordedSeconds > 0
              ? `Total logged: ${hrsStr}h ${minsStr}m today`
              : 'Click Start to track work time and log reasons'}
          </div>
        </div>
      </div>

      {/* Center: Digital LED Timer (Adapts to Light, Dark & OLED themes) */}
      <div className="work-hours-clock__timer">
        {/* Hours */}
        <div className="work-hours-clock__unit">
          <div
            className={`work-hours-clock__digit-box ${isRunning ? 'work-hours-clock__digit-box--running' : ''}`}
          >
            <span
              className={`work-hours-clock__digit-value ${isRunning ? 'work-hours-clock__digit-value--running' : ''}`}
            >
              {hrsStr}
            </span>
          </div>
          <span className="work-hours-clock__unit-label">
            HRS
          </span>
        </div>

        {/* Colon */}
        <div
          className={`work-hours-clock__colon ${isRunning ? 'work-hours-clock__colon--running' : ''}`}
        >
          :
        </div>

        {/* Minutes */}
        <div className="work-hours-clock__unit">
          <div
            className={`work-hours-clock__digit-box ${isRunning ? 'work-hours-clock__digit-box--running' : ''}`}
          >
            <span
              className={`work-hours-clock__digit-value ${isRunning ? 'work-hours-clock__digit-value--running' : ''}`}
            >
              {minsStr}
            </span>
          </div>
          <span className="work-hours-clock__unit-label">
            MINS
          </span>
        </div>

        {/* Colon */}
        <div
          className={`work-hours-clock__colon ${isRunning ? 'work-hours-clock__colon--running' : ''}`}
        >
          :
        </div>

        {/* Seconds */}
        <div className="work-hours-clock__unit">
          <div
            className={`work-hours-clock__digit-box ${isRunning ? 'work-hours-clock__digit-box--running' : ''}`}
          >
            <span
              className={`work-hours-clock__digit-value ${isRunning ? 'work-hours-clock__digit-value--running' : ''}`}
            >
              {secsStr}
            </span>
          </div>
          <span className="work-hours-clock__unit-label">
            SECS
          </span>
        </div>
      </div>

      {/* Right Controls: Start/Stop Buttons + Module Link + Analog Dial */}
      <div className="work-hours-clock__controls">
        {/* START or STOP BUTTON */}
        {!isRunning ? (
          <button
            type="button"
            onClick={() => startWorkSession()}
            id="btn-work-timer-start"
            className="work-hours-clock__btn-start"
            title="Start tracking active work time"
          >
            <Play size={14} fill="#FFFFFF" />
            <span>Start Work</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={requestStopWorkSession}
            id="btn-work-timer-stop"
            className="work-hours-clock__btn-stop"
            title="Stop timer and record remarks"
          >
            <Square size={13} fill="#FFFFFF" />
            <span>Stop Work</span>
          </button>
        )}

        {/* View Module Button */}
        <button
          type="button"
          onClick={() => navigate('/work-tracker')}
          className="work-hours-clock__btn-logs"
          title="Open Today's Work Tracker & Sessions Log"
        >
          <span>Work Logs</span>
          <ExternalLink size={13} />
        </button>
      </div>
    </div>
  );
}

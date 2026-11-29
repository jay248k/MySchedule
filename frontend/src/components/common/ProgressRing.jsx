import React, { useState, useEffect } from 'react';
import '../../styles/components/progress-ring.css';

export function ProgressRing({
  radius = 48,
  stroke = 7,
  progress = 0,
  color = '#1769FF',
  gradientColors,
  trackColor = 'var(--border-color, rgba(255, 255, 255, 0.08))',
  label = '',
  subtitle = '',
  animateOnMount = true,
  showPercentageInCenter = true, // New prop to show percentage in center
}) {
  const [currentProgress, setCurrentProgress] = useState(animateOnMount ? 0 : progress);
  const gradId = React.useId ? React.useId().replace(/:/g, '') : `ring-grad-${Math.random().toString(36).substr(2, 9)}`;

  useEffect(() => {
    let startTimestamp = null;
    const duration = 1000;
    const target = Math.min(100, Math.max(0, progress));
    let animationFrameId;

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progressRatio = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progressRatio, 3);
      setCurrentProgress(easeOut * target);

      if (progressRatio < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setCurrentProgress(target);
      }
    };

    animationFrameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationFrameId);
  }, [progress]);

  // Proper radius so circle fills the SVG without clipping
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (currentProgress / 100) * circumference;

  const strokeColor = gradientColors && gradientColors.length >= 2 ? `url(#${gradId})` : color;

  return (
    <div className="progress-ring-wrapper">
      <div className="progress-ring-circle-box" style={{ width: radius * 2, height: radius * 2 }}>
        <svg className="progress-ring-svg" height={radius * 2} width={radius * 2}>
          {gradientColors && gradientColors.length >= 2 && (
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={gradientColors[0]} />
                <stop offset="100%" stopColor={gradientColors[1]} />
              </linearGradient>
            </defs>
          )}
          {/* Background Track */}
          <circle
            stroke={trackColor}
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          {/* Animated Value Arc with subtle glow */}
          <circle
            className="progress-ring-arc"
            stroke={strokeColor}
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={`${circumference} ${circumference}`}
            style={{
              strokeDashoffset,
              filter: currentProgress > 0 ? `drop-shadow(0 0 5px ${gradientColors ? gradientColors[0] : color}55)` : 'none',
            }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
        </svg>

        {/* Center Readout - Percentage in Circle */}
        {showPercentageInCenter && (
          <div className="progress-ring-center">
            <span
              className="progress-ring-percent"
              style={{ fontSize: `${Math.round(radius * 0.44)}px` }}
            >
              {Math.round(currentProgress)}%
            </span>
            {subtitle && (
              <span
                className="progress-ring-subtitle"
                style={{ fontSize: `${Math.max(11, Math.round(radius * 0.22))}px` }}
              >
                {subtitle}
              </span>
            )}
          </div>
        )}
      </div>
      {label && (
        <span className="progress-ring-label">
          {label}
        </span>
      )}
    </div>
  );
}

export function ProgressBar({ progress = 0, height = 8, color = '#1769FF', showLabel = false, animateOnMount = true }) {
  const target = Math.min(100, Math.max(0, progress));
  const [currentWidth, setCurrentWidth] = useState(animateOnMount ? 0 : target);

  useEffect(() => {
    let startTimestamp = null;
    const duration = 1000;
    let animationFrameId;

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const elapsed = timestamp - startTimestamp;
      const progressRatio = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progressRatio, 3);
      setCurrentWidth(easeOut * target);

      if (progressRatio < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setCurrentWidth(target);
      }
    };

    animationFrameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationFrameId);
  }, [progress, target]);

  return (
    <div className="progress-bar-wrapper">
      {showLabel && (
        <div className="progress-bar-header">
          <span className="progress-bar-title">Progress</span>
          <span className="progress-bar-value">{Math.round(currentWidth)}%</span>
        </div>
      )}
      <div className="progress-bar-track" style={{ height: `${height}px` }}>
        <div
          className="progress-bar-fill"
          style={{
            width: `${currentWidth}%`,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
}

/**
 * reportUtils.js
 * Comprehensive Daily Work Report & Standup generator.
 * Produces structured, informative, professional reports with completed deliverables,
 * active pending pipeline, work timers, category breakdown, deviations, and next actions.
 */

export function formatComprehensiveDailyReport({
  targetDate,
  tasks = [],
  categories = [],
  workSessions = [],
  activeWorkSession = null,
  deviations = [],
  formattedDateStr = '',
}) {
  const dayTasks = (tasks || []).filter((t) => t.date === targetDate);
  const doneTasks = dayTasks.filter((t) => t.status === 'completed' || t.completed);
  const inProgressTasks = dayTasks.filter((t) => t.status === 'in_progress');
  const pendingTasks = dayTasks.filter((t) => t.status !== 'completed' && !t.completed);

  // 1. Work Timer Sessions
  const daySessions = (workSessions || []).filter(
    (s) => s.date === targetDate || s.startTime?.startsWith(targetDate)
  );

  let totalSessionMins = 0;
  const sessionLines = [];
  if (daySessions.length > 0) {
    daySessions.forEach((s, idx) => {
      const start = s.startTime
        ? (s.startTime.includes('T') ? s.startTime.split('T')[1].substring(0, 5) : s.startTime)
        : 'Start';
      const end = s.endTime
        ? (s.endTime.includes('T') ? s.endTime.split('T')[1].substring(0, 5) : s.endTime)
        : 'Now';
      const durationMins = s.durationMinutes || (s.durationSeconds ? Math.round(s.durationSeconds / 60) : 60);
      totalSessionMins += durationMins;

      const taskTitle = s.taskTitle || (s.taskId ? (tasks.find((t) => t.id === s.taskId)?.title) : null);
      const taskSuffix = taskTitle ? ` — Focus: ${taskTitle}` : '';
      sessionLines.push(`• Timer #${idx + 1}: ${start} – ${end} (${Math.floor(durationMins / 60)}h ${durationMins % 60}m)${taskSuffix}`);
    });
  }

  if (activeWorkSession?.isRunning) {
    const start = activeWorkSession.startTime || 'Active';
    sessionLines.push(`• Live Focus Session: Running since ${start}`);
  }

  // 2. Realistic Hours Calculation
  let calculatedHours = 0;
  if (totalSessionMins > 0) {
    calculatedHours = Number((totalSessionMins / 60).toFixed(1));
  } else if (doneTasks.length > 0) {
    const est = doneTasks.reduce((acc, t) => {
      if (!t.startTime || !t.endTime) return acc + 1.0;
      const [sh, sm] = t.startTime.split(':').map(Number);
      const [eh, em] = t.endTime.split(':').map(Number);
      const diff = eh * 60 + em - (sh * 60 + sm);
      return acc + (diff > 0 ? diff / 60 : 1.0);
    }, 0);
    calculatedHours = Number(Math.max(1, est).toFixed(1));
  } else if (dayTasks.length > 0) {
    const est = dayTasks.reduce((acc, t) => {
      if (!t.startTime || !t.endTime) return acc + 0.8;
      const [sh, sm] = t.startTime.split(':').map(Number);
      const [eh, em] = t.endTime.split(':').map(Number);
      const diff = eh * 60 + em - (sh * 60 + sm);
      return acc + (diff > 0 ? diff / 60 : 0.8);
    }, 0);
    calculatedHours = Number(Math.min(8.0, Math.max(1.0, est)).toFixed(1));
  } else {
    calculatedHours = 0;
  }

  // 3. Category Distribution
  const catMap = {};
  dayTasks.forEach((t) => {
    const cat = categories.find((c) => c.id === t.categoryId)?.name || 'General';
    catMap[cat] = (catMap[cat] || 0) + 1;
  });
  const categoryLines = Object.entries(catMap).map(
    ([name, count]) => `• ${name}: ${count} work${count > 1 ? 's' : ''} (${Math.round((count / (dayTasks.length || 1)) * 100)}% of agenda)`
  );

  // 4. Schedule Deviations / Mistakes (short & sweet)
  const dayDeviations = (deviations || []).filter((d) => d.date === targetDate);
  const deviationLines = dayDeviations.map((d) => {
    const mins = d.divertedMinutes ? ` (${d.divertedMinutes}m)` : '';
    const cause = d.rootCause ? ` — ${d.rootCause}` : '';
    return `• ${d.reasonCategory || d.actualActivity || 'Deviation'}${mins}${cause}`;
  });

  const completionRate = dayTasks.length > 0 ? Math.round((doneTasks.length / dayTasks.length) * 100) : (doneTasks.length > 0 ? 100 : 0);
  const dateHeader = formattedDateStr || targetDate;

  const formatTaskLine = (t) => {
    const cat = categories.find((c) => c.id === t.categoryId)?.name;
    const catSuffix = cat ? ` [${cat}]` : '';
    const time = t.startTime ? ` (${t.startTime}${t.endTime ? `–${t.endTime}` : ''})` : '';
    return `• ${t.title}${time}${catSuffix}`;
  };

  // 5. Completed & Pending Bullets
  const completedBullets = dayTasks.length === 0
    ? '• No tasks for today.'
    : doneTasks.length > 0
      ? doneTasks.map(formatTaskLine).join('\n')
      : '• No tasks completed yet.';

  const pendingBullets = pendingTasks.length > 0
    ? pendingTasks.map(formatTaskLine).join('\n')
    : '';

  // 6. Build Structured Daily Report Body
  let autoReportText = '';
  if (dayTasks.length === 0) {
    const noTaskSections = [
      `📊 Daily Work Report — ${dateHeader}`,
      `No tasks scheduled for today.`,
      sessionLines.length > 0 ? `\n⏱️ Work Timer (${calculatedHours} hrs):\n${sessionLines.join('\n')}` : null,
      deviationLines.length > 0 ? `\n⚠️ Deviations (${deviationLines.length}):\n${deviationLines.join('\n')}` : null,
    ];
    autoReportText = noTaskSections.filter(Boolean).join('\n');
  } else {
    const sections = [
      `📊 Daily Summary — ${dateHeader}`,
      `Done: ${doneTasks.length}/${dayTasks.length} (${completionRate}%) | Pending: ${pendingTasks.length} | Focus: ${calculatedHours} hrs`,
      `\n✅ Completed (${doneTasks.length}):\n${completedBullets}`,
      pendingBullets ? `\n⏳ Pending (${pendingTasks.length}):\n${pendingBullets}` : null,
      sessionLines.length > 0 ? `\n⏱️ Work Timer (${calculatedHours} hrs):\n${sessionLines.join('\n')}` : null,
      deviationLines.length > 0 ? `\n⚠️ Deviations (${deviationLines.length}):\n${deviationLines.join('\n')}` : null,
    ];
    autoReportText = sections.filter(Boolean).join('\n');
  }

  return {
    autoReportText,
    calculatedHours,
    completedBullets,
    doneCount: doneTasks.length,
    totalCount: dayTasks.length,
    pendingCount: pendingTasks.length,
    completionRate,
    highlights: dayTasks.length === 0
      ? 'No tasks for today.'
      : doneTasks.length > 0
        ? `Completed ${doneTasks.length}/${dayTasks.length} tasks (${completionRate}%).`
        : `${pendingTasks.length} task(s) in queue.`,
    blockers: deviationLines.length > 0 ? `${deviationLines.length} deviation(s) logged.` : 'None.',
    mood: doneTasks.length >= Math.ceil(dayTasks.length * 0.7) && dayTasks.length > 0 ? 'fire' : 'rocket',
  };
}


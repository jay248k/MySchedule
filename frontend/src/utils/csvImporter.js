/**
 * CSV & JSON Bulk Import Utility for MySchedule
 * Handles parsing, validation, template generation, and download
 */

// Robust RFC 4180-compliant CSV parser
export function parseCSV(text) {
  if (!text || !text.trim()) return [];

  const lines = [];
  let row = [''];
  let inQuotes = false;
  let char = '';

  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < cleanText.length; i++) {
    char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        row[row.length - 1] += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push('');
    } else if (char === '\n' && !inQuotes) {
      lines.push(row);
      row = [''];
    } else {
      row[row.length - 1] += char;
    }
  }

  // Push last row if non-empty
  if (row.length > 1 || (row.length === 1 && row[0].trim() !== '')) {
    lines.push(row);
  }

  if (lines.length < 2) return [];

  const rawHeaders = lines[0].map((h) =>
    h.toLowerCase().trim().replace(/['"]/g, '').replace(/[\s-_]+/g, '')
  );

  const results = [];
  for (let r = 1; r < lines.length; r++) {
    const values = lines[r];
    // skip completely empty rows
    if (values.every((v) => !v || v.trim() === '')) continue;

    const entry = {};
    rawHeaders.forEach((header, idx) => {
      const val = values[idx] ? values[idx].trim() : '';
      entry[header] = val;
    });
    results.push(entry);
  }

  return results;
}

// Parse either CSV or JSON text
export function parseImportText(text, formatHint = 'auto') {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Check if it's JSON
  if (formatHint === 'json' || (formatHint === 'auto' && (trimmed.startsWith('[') || trimmed.startsWith('{')))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (parsed.categories && Array.isArray(parsed.categories)) return parsed.categories;
      if (parsed.goals && Array.isArray(parsed.goals)) return parsed.goals;
      if (parsed.tasks && Array.isArray(parsed.tasks)) return parsed.tasks;
      if (parsed.data && Array.isArray(parsed.data)) return parsed.data;
      if (parsed.items && Array.isArray(parsed.items)) return parsed.items;
      return [parsed];
    } catch (e) {
      if (formatHint === 'json') throw new Error(`Invalid JSON format: ${e.message}`);
    }
  }

  return parseCSV(trimmed);
}

const todayStr = new Date().toISOString().split('T')[0];

// Templates definition
export const TEMPLATES = {
  categories: {
    headers: ['name', 'color', 'icon', 'description'],
    csv: `name,color,icon,description
Deep Work,#1769FF,Code,Focused programming and technical development
Health & Fitness,#10B981,Heart,Daily workouts and nutrition
Learning & Books,#F59E0B,BookOpen,Reading technical books and courses
Meetings & Syncs,#8B5CF6,Users,Sprint reviews and client calls
Personal & Admin,#EC4899,Smile,Personal finances and errands`,
    json: [
      {
        name: 'Deep Work',
        color: '#1769FF',
        icon: 'Code',
        description: 'Focused programming and technical development',
      },
      {
        name: 'Health & Fitness',
        color: '#10B981',
        icon: 'Heart',
        description: 'Daily workouts and nutrition',
      },
      {
        name: 'Learning & Books',
        color: '#F59E0B',
        icon: 'BookOpen',
        description: 'Reading technical books and courses',
      },
    ],
  },
  goals: {
    headers: ['title', 'targetDate', 'progress', 'status', 'category', 'description'],
    csv: `title,targetDate,progress,status,category,description
Launch Full-Stack Web App,2026-11-30,45,in-progress,Deep Work,Deploy completed frontend and backend services
Complete 10km Marathon,2026-12-15,100,completed,Health & Fitness,Cardio training and long runs
Master System Architecture,2026-12-31,0,pending,Learning & Books,Finish microservices design patterns`,
    json: [
      {
        title: 'Launch Full-Stack Web App',
        targetDate: '2026-11-30',
        progress: 45,
        status: 'in-progress',
        category: 'Deep Work',
        description: 'Deploy completed frontend and backend services',
      },
      {
        title: 'Complete 10km Marathon',
        targetDate: '2026-12-15',
        progress: 100,
        status: 'completed',
        category: 'Health & Fitness',
        description: 'Cardio training and long runs',
      },
      {
        title: 'Master System Architecture',
        targetDate: '2026-12-31',
        progress: 0,
        status: 'pending',
        category: 'Learning & Books',
        description: 'Finish microservices design patterns',
      },
    ],
  },
  tasks: {
    headers: ['title', 'date', 'startTime', 'endTime', 'category', 'goal', 'priority', 'status', 'description'],
    csv: `title,date,startTime,endTime,category,goal,priority,status,description
Architecture Review & Planning,${todayStr},09:00,10:30,Deep Work,Launch Full-Stack Web App,High,pending,Review database schemas and endpoints
Implement Bulk Import UI,${todayStr},11:00,12:30,Deep Work,Launch Full-Stack Web App,Medium,in-progress,Add modal and Excel/CSV import
Evening Gym Workout,${todayStr},18:00,19:15,Health & Fitness,Complete 10km Marathon,Low,completed,Leg day and cardio warmup`,
    json: [
      {
        title: 'Architecture Review & Planning',
        date: todayStr,
        startTime: '09:00',
        endTime: '10:30',
        category: 'Deep Work',
        goal: 'Launch Full-Stack Web App',
        priority: 'High',
        status: 'pending',
        description: 'Review database schemas and endpoints',
      },
      {
        title: 'Implement Bulk Import UI',
        date: todayStr,
        startTime: '11:00',
        endTime: '12:30',
        category: 'Deep Work',
        goal: 'Launch Full-Stack Web App',
        priority: 'Medium',
        status: 'in-progress',
        description: 'Add modal and Excel/CSV import',
      },
      {
        title: 'Evening Gym Workout',
        date: todayStr,
        startTime: '18:00',
        endTime: '19:15',
        category: 'Health & Fitness',
        goal: 'Complete 10km Marathon',
        priority: 'Low',
        status: 'completed',
        description: 'Leg day and cardio warmup',
      },
    ],
  },
};

// Download template file trigger
export function downloadTemplate(type, format = 'csv') {
  const config = TEMPLATES[type];
  if (!config) return;

  let content = '';
  let mimeType = '';
  let filename = `myschedule_${type}_template.${format}`;

  if (format === 'json') {
    content = JSON.stringify(config.json, null, 2);
    mimeType = 'application/json';
  } else {
    content = config.csv;
    mimeType = 'text/csv;charset=utf-8;';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Normalization & Validation Helper (with DB existence & duplicate checks)
export function validateAndPrepareImport(type, rawRows, context = {}) {
  const { categories = [], goals = [] } = context;
  const nowLocal = new Date();
  const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

  const categoryMap = new Map();
  const categoryNameById = new Map();
  categories.forEach((c) => {
    categoryMap.set(String(c.name || '').toLowerCase().trim(), c.id);
    categoryMap.set(String(c.id), c.id);
    categoryNameById.set(String(c.id), c.name);
  });

  const goalMap = new Map();
  const goalTitleById = new Map();
  goals.forEach((g) => {
    goalMap.set(String(g.title || '').toLowerCase().trim(), g.id);
    goalMap.set(String(g.id), g.id);
    goalTitleById.set(String(g.id), g.title);
  });

  const validItems = [];
  const invalidItems = [];
  const previewRows = [];
  const seenCategoryNames = new Set();
  const seenGoalTitles = new Set();

  const isValidDateStr = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '').trim());
  const isValidTimeStr = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '').trim());

  rawRows.forEach((row, index) => {
    const rowNum = index + 1;
    const errors = [];
    const fieldErrors = {};

    const addError = (field, msg) => {
      errors.push(msg);
      if (field && !fieldErrors[field]) {
        fieldErrors[field] = msg;
      }
    };

    // Clean keys: normalize standard keys
    const item = {};
    Object.keys(row).forEach((k) => {
      const cleanKey = k.toLowerCase().replace(/[\s-_]+/g, '');
      item[cleanKey] = row[k];
    });

    if (type === 'categories') {
      const name = String(item.name || item.title || item.categoryname || '').trim();
      if (!name) {
        addError('name', 'Category Name is required');
      } else {
        const lowerName = name.toLowerCase();
        if (categoryMap.has(lowerName)) {
          addError('name', `Category "${name}" already exists in DB`);
        } else if (seenCategoryNames.has(lowerName)) {
          addError('name', `Duplicate category "${name}" in file`);
        }
        seenCategoryNames.add(lowerName);
      }

      let color = String(item.color || item.colour || '#1769FF').trim();
      if (color && !color.startsWith('#')) {
        color = `#${color}`;
      }
      if (color && !/^#[0-9A-Fa-f]{3,8}$/.test(color)) {
        addError('color', `Invalid hex color "${color}"`);
      }

      const icon = String(item.icon || 'Tag').trim();
      const description = String(item.description || item.desc || '').trim();

      const validRecord = {
        name,
        color: color || '#1769FF',
        icon,
        description: description || null,
      };

      const isValid = errors.length === 0;
      if (isValid) validItems.push(validRecord);
      else invalidItems.push({ rowNum, raw: row, errors, fieldErrors });

      previewRows.push({
        rowNum,
        valid: isValid,
        record: validRecord,
        raw: row,
        errors,
        fieldErrors,
      });
    } else if (type === 'goals') {
      const title = String(item.title || item.name || item.goaltitle || '').trim();
      if (!title) {
        addError('title', 'Goal Title is required');
      } else {
        const lowerTitle = title.toLowerCase();
        if (goalMap.has(lowerTitle)) {
          addError('title', `Goal "${title}" already exists in DB`);
        } else if (seenGoalTitles.has(lowerTitle)) {
          addError('title', `Duplicate goal "${title}" in file`);
        }
        seenGoalTitles.add(lowerTitle);
      }

      let targetDate = String(item.targetdate || item.date || item.duedate || '').trim();
      if (!targetDate) {
        const d = new Date();
        d.setDate(d.getDate() + 30);
        targetDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      } else if (!isValidDateStr(targetDate)) {
        addError('targetDate', `Invalid date "${targetDate}" (expected YYYY-MM-DD)`);
      }

      const progressVal = Number(item.progress ?? 0);
      if (item.progress !== undefined && item.progress !== '' && (isNaN(progressVal) || progressVal < 0 || progressVal > 100)) {
        addError('progress', 'Progress must be 0–100');
      }
      const progress = isNaN(progressVal) ? 0 : Math.min(100, Math.max(0, Math.round(progressVal)));

      let status = String(item.status || '').toLowerCase().trim();
      if (!['in-progress', 'completed', 'behind'].includes(status)) {
        status = progress >= 100 ? 'completed' : 'in-progress';
      }

      const rawCat = String(item.category || item.categoryname || '').trim();
      if (rawCat && !categoryMap.has(rawCat.toLowerCase())) {
        addError('category', `Category "${rawCat}" not found in DB`);
      }

      const description = String(item.description || item.desc || '').trim();

      const validRecord = {
        title,
        targetDate,
        progress,
        status,
        category: rawCat || null,
        description: description || null,
        relatedTaskIds: [],
      };

      const isValid = errors.length === 0;
      if (isValid) validItems.push(validRecord);
      else invalidItems.push({ rowNum, raw: row, errors, fieldErrors });

      previewRows.push({
        rowNum,
        valid: isValid,
        record: validRecord,
        raw: row,
        errors,
        fieldErrors,
      });
    } else if (type === 'tasks') {
      const title = String(item.title || item.taskname || item.name || '').trim();
      if (!title) {
        addError('title', 'Task Title is required');
      }

      let date = String(item.date || item.taskdate || item.duedate || todayStr).trim();
      if (date && date.includes('/')) {
        const parts = date.split('/');
        if (parts.length === 3) {
          if (parts[0].length === 4) {
            date = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
          } else {
            date = `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
          }
        }
      }
      if (!isValidDateStr(date)) {
        addError('date', `Invalid date "${date}" (expected YYYY-MM-DD)`);
      }

      let priority = 'Medium';
      const rawPriority = String(item.priority || '').toLowerCase();
      if (rawPriority.includes('hi')) priority = 'High';
      else if (rawPriority.includes('lo')) priority = 'Low';

      let status = 'pending';
      const rawStatus = String(item.status || '').toLowerCase().trim();
      if (rawStatus === 'completed' || rawStatus === 'done' || rawStatus === 'true') {
        status = 'completed';
      } else if (rawStatus === 'in-progress' || rawStatus === 'working') {
        status = 'in-progress';
      } else if (rawStatus === 'overdue') {
        status = 'overdue';
      }

      const formatTime = (t) => {
        if (!t) return null;
        const str = String(t).trim();
        if (/^\d{1,2}:\d{2}$/.test(str)) {
          const [h, m] = str.split(':');
          return `${h.padStart(2, '0')}:${m}`;
        }
        return str;
      };

      const startTime = formatTime(item.starttime || item.start || '09:00');
      const endTime = formatTime(item.endtime || item.end || '10:00');

      if (startTime && !isValidTimeStr(startTime)) {
        addError('startTime', `Invalid start time "${startTime}" (HH:mm)`);
      }
      if (endTime && !isValidTimeStr(endTime)) {
        addError('endTime', `Invalid end time "${endTime}" (HH:mm)`);
      }
      if (startTime && endTime && isValidTimeStr(startTime) && isValidTimeStr(endTime)) {
        const [sh, sm] = startTime.split(':').map(Number);
        const [eh, em] = endTime.split(':').map(Number);
        const startMins = sh * 60 + sm;
        const endMins = eh * 60 + em;
        if (endMins <= startMins) {
          addError('endTime', 'End time must be after start time');
        } else {
          const conflict = validItems.find((existing) => {
            if (existing.date !== date || !existing.startTime || !existing.endTime) return false;
            const [esh, esm] = existing.startTime.split(':').map(Number);
            const [eeh, eem] = existing.endTime.split(':').map(Number);
            return startMins < eeh * 60 + eem && endMins > esh * 60 + esm;
          });
          if (conflict) {
            addError('startTime', `Time conflict with "${conflict.title}" (${conflict.startTime}–${conflict.endTime})`);
          }
        }
      }

      // Resolve & validate Category against DB
      let categoryId = item.categoryid || null;
      const rawCat = String(item.category || item.categoryname || '').trim();
      const catKey = rawCat.toLowerCase();
      if (categoryId) {
        if (!categoryMap.has(String(categoryId))) {
          addError('category', `Category ID "${categoryId}" not found in DB`);
        }
      } else if (rawCat) {
        if (categoryMap.has(catKey)) {
          categoryId = categoryMap.get(catKey);
        } else {
          addError('category', `Category "${rawCat}" not found in DB`);
        }
      } else if (categories.length > 0) {
        categoryId = categories[0].id;
      }

      // Resolve & validate Goal against DB
      let goalId = item.goalid || null;
      const rawGoal = String(item.goal || item.goaltitle || '').trim();
      const goalKey = rawGoal.toLowerCase();
      if (goalId) {
        if (!goalMap.has(String(goalId))) {
          addError('goal', `Goal ID "${goalId}" not found in DB`);
        }
      } else if (rawGoal && rawGoal.toLowerCase() !== 'none' && rawGoal !== '-') {
        if (goalMap.has(goalKey)) {
          goalId = goalMap.get(goalKey);
        } else {
          addError('goal', `Goal "${rawGoal}" not found in DB`);
        }
      }

      const description = String(item.description || item.desc || '').trim();

      const validRecord = {
        title,
        date,
        startTime,
        endTime,
        categoryId,
        categoryDisplay: rawCat || (categoryId ? categoryNameById.get(String(categoryId)) : '') || 'Default',
        goalId,
        goalDisplay: rawGoal || (goalId ? goalTitleById.get(String(goalId)) : '') || '—',
        priority,
        status,
        description: description || null,
      };

      const isValid = errors.length === 0;
      if (isValid) validItems.push(validRecord);
      else invalidItems.push({ rowNum, raw: row, errors, fieldErrors });

      previewRows.push({
        rowNum,
        valid: isValid,
        record: validRecord,
        raw: row,
        errors,
        fieldErrors,
      });
    }
  });

  return {
    validItems,
    invalidItems,
    previewRows,
    total: rawRows.length,
    validCount: validItems.length,
    invalidCount: invalidItems.length,
  };
}

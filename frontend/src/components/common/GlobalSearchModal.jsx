import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  CheckSquare,
  Target,
  Folder,
  Calendar,
  FileText,
  Eye,
  Clock,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Table as TableIcon,
  Lightbulb,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/dateUtils';
import { api } from '../../services/api';
import { cookieUtils } from '../../utils/cookieUtils';
import '../../styles/components/global-search-modal.css';

const RECENT_SEARCHES_KEY = 'myschedule_recent_searches';
const RECENTLY_VIEWED_KEY = 'myschedule_recently_viewed';

const INITIAL_RECENT_SEARCHES = ['dashboard', 'react project', 'workout', 'client sync', 'lab report'];

// Highlight matching query text with distinct color & pill background
function highlightMatch(text, query) {
  if (!text || !query || !query.trim()) return text;
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = String(text).split(regex);

  if (parts.length === 1) return text;

  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <span
        key={i}
        className="global-search-highlight"
      >
        {part}
      </span>
    ) : (
      part
    )
  );
}

export function GlobalSearchModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const {
    tasks = [],
    categories = [],
    events = [],
    goals = [],
    dailyReports = [],
    workSessions = [],
    deviations = [],
    requests = [],
    settings = {},
    openModal,
  } = useApp();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'tasks', 'knowledge', 'thoughts', 'goals', 'categories', 'events', 'reports'
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [knowledgeItems, setKnowledgeItems] = useState([]);
  const [thoughtsList, setThoughtsList] = useState([]);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = cookieUtils.getJSON(RECENT_SEARCHES_KEY);
      return saved ? saved : INITIAL_RECENT_SEARCHES;
    } catch {
      return INITIAL_RECENT_SEARCHES;
    }
  });

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const saved = cookieUtils.getJSON(RECENTLY_VIEWED_KEY);
      return saved ? saved : [];
    } catch {
      return [];
    }
  });

  const inputRef = useRef(null);
  const resultsListRef = useRef(null);

  // Focus input and fetch knowledge & thoughts when modal opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 50);

      // Pre-fetch knowledge items
      api.getKnowledgeItems().then((res) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setKnowledgeItems(list);
      }).catch((err) => {
        console.warn('Search: failed to load knowledge items', err);
      });

      // Pre-fetch thoughts
      api.getThoughts().then((res) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setThoughtsList(list);
      }).catch((err) => {
        console.warn('Search: failed to load thoughts', err);
      });
    }
  }, [isOpen]);

  // Persist recent searches
  const addRecentSearch = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 6);
      try {
        cookieUtils.setJSON(RECENT_SEARCHES_KEY, updated, 30);
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  const removeRecentSearch = (e, text) => {
    e.stopPropagation();
    setRecentSearches((prev) => {
      const updated = prev.filter((item) => item !== text);
      try {
        cookieUtils.setJSON(RECENT_SEARCHES_KEY, updated, 30);
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  const clearAllRecentSearches = () => {
    setRecentSearches([]);
    try {
      cookieUtils.remove(RECENT_SEARCHES_KEY);
    } catch (err) {
      console.error(err);
    }
  };

  // Persist recently viewed items
  const addRecentlyViewed = (item) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((i) => !(i.id === item.id && i.type === item.type));
      const updated = [item, ...filtered].slice(0, 5);
      try {
        cookieUtils.setJSON(RECENTLY_VIEWED_KEY, updated, 30);
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [dbResults, setDbResults] = useState(null);
  const [isSearchingDb, setIsSearchingDb] = useState(false);

  // Debounced API search across database
  useEffect(() => {
    const qTrim = query.trim();
    if (!qTrim || qTrim.length < 2) {
      setDbResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearchingDb(true);
      try {
        const res = await api.search(qTrim);
        if (res && res.success && res.results) {
          setDbResults(res.results);
        }
      } catch (err) {
        console.warn('DB search failed:', err);
      } finally {
        setIsSearchingDb(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  // Calculate search matches across entities (combining DB results if available)
  const q = query.trim().toLowerCase();

  const matchingTasks = useMemo(() => {
    if (!q) return tasks.slice(0, 6);
    if (dbResults?.tasks) return dbResults.tasks;
    return tasks.filter((t) => {
      const titleMatch = t.title?.toLowerCase().includes(q);
      const descMatch = t.description?.toLowerCase().includes(q);
      const cat = categories.find((c) => c.id === t.categoryId);
      const catMatch = cat?.name?.toLowerCase().includes(q);
      return titleMatch || descMatch || catMatch;
    });
  }, [tasks, categories, q, dbResults]);

  const matchingWorkSessions = useMemo(() => {
    if (!q) return workSessions.slice(0, 6);
    if (dbResults?.workSessions) return dbResults.workSessions;
    return workSessions.filter((s) => {
      const titleMatch = s.taskTitle?.toLowerCase().includes(q);
      const dateMatch = s.date?.toLowerCase().includes(q);
      const startTimeMatch = s.startTime?.toLowerCase().includes(q);
      const endTimeMatch = s.endTime?.toLowerCase().includes(q);
      return titleMatch || dateMatch || startTimeMatch || endTimeMatch;
    });
  }, [workSessions, q, dbResults]);

  const matchingDeviations = useMemo(() => {
    if (!q) return deviations.slice(0, 6);
    if (dbResults?.deviations) return dbResults.deviations;
    return deviations.filter((d) => {
      const titleMatch = d.plannedAction?.toLowerCase().includes(q);
      const actualActionMatch = d.actualAction?.toLowerCase().includes(q);
      const reasonMatch = d.reasonCategory?.toLowerCase().includes(q);
      const dateMatch = d.date?.toLowerCase().includes(q);
      return titleMatch || actualActionMatch || reasonMatch || dateMatch;
    });
  }, [deviations, q, dbResults]);

  const matchingRequests = useMemo(() => {
    if (!q) return requests.slice(0, 6);
    if (dbResults?.requests) return dbResults.requests;
    return requests.filter((r) => {
      const titleMatch = r.title?.toLowerCase().includes(q);
      const reasonMatch = r.reason?.toLowerCase().includes(q);
      const dateMatch = r.date?.toLowerCase().includes(q);
      const startTimeMatch = r.startTime?.toLowerCase().includes(q);
      const endTimeMatch = r.endTime?.toLowerCase().includes(q);
      return titleMatch || reasonMatch || dateMatch || startTimeMatch || endTimeMatch;
    });
  }, [requests, q, dbResults]);

  const matchingSettings = useMemo(() => {
    if (!q) return [];
    return Object.keys(settings).filter((key) => {
      const value = settings[key];
      const keyMatch = key.toLowerCase().includes(q);
      const valueMatch = typeof value === 'string' && value.toLowerCase().includes(q);
      return keyMatch || valueMatch;
    });
  }, [settings, q]);

  const matchingKnowledge = useMemo(() => {
    if (!knowledgeItems || knowledgeItems.length === 0) return [];
    if (!q) return knowledgeItems.slice(0, 6);
    if (dbResults?.knowledge) return dbResults.knowledge;

    const isFolderKeyword = q === 'folder' || q === 'folders' || q === 'directory' || q === 'dir';
    const isLessonKeyword = q === 'lesson' || q === 'lessons' || q === 'note' || q === 'notes' || q === 'guide';
    const isTableKeyword = q === 'table' || q === 'tables' || q === 'sheet' || q === 'sheets' || q === 'csv' || q === 'excel';

    return knowledgeItems.filter((k) => {
      const titleMatch = (k.title || '').toLowerCase().includes(q);
      const contentMatch = (k.content || '').toLowerCase().includes(q);
      const tagsMatch = (k.tags || '').toLowerCase().includes(q);
      const typeMatch = (k.type || '').toLowerCase().includes(q);

      const keywordMatch =
        (isFolderKeyword && k.type === 'folder') ||
        (isLessonKeyword && k.type === 'lesson') ||
        (isTableKeyword && k.type === 'table');

      return titleMatch || contentMatch || tagsMatch || typeMatch || keywordMatch;
    });
  }, [knowledgeItems, q, dbResults]);

  const matchingThoughts = useMemo(() => {
    if (!thoughtsList || thoughtsList.length === 0) return [];
    if (!q) return thoughtsList.slice(0, 6);
    if (dbResults?.thoughts) return dbResults.thoughts;

    const isThoughtKeyword =
      q === 'thought' ||
      q === 'thoughts' ||
      q === 'quote' ||
      q === 'quotes' ||
      q === 'motivation' ||
      q === 'discipline' ||
      q === 'mindset';

    return thoughtsList.filter((t) => {
      const textMatch = (t.text || '').toLowerCase().includes(q);
      const authorMatch = (t.author || '').toLowerCase().includes(q);
      const catMatch = (t.category || '').toLowerCase().includes(q);
      const tagsMatch = (t.tags || '').toLowerCase().includes(q);

      return textMatch || authorMatch || catMatch || tagsMatch || isThoughtKeyword;
    });
  }, [thoughtsList, q, dbResults]);

  const matchingGoals = useMemo(() => {
    if (!q) return goals.slice(0, 4);
    if (dbResults?.goals) return dbResults.goals;
    return goals.filter((g) => {
      const titleMatch = g.title?.toLowerCase().includes(q);
      const descMatch = g.description?.toLowerCase().includes(q);
      const catMatch = g.category?.toLowerCase().includes(q);
      return titleMatch || descMatch || catMatch;
    });
  }, [goals, q, dbResults]);

  const matchingCategories = useMemo(() => {
    if (!q) return categories.slice(0, 4);
    if (dbResults?.categories) return dbResults.categories;
    return categories.filter((c) => {
      const nameMatch = c.name?.toLowerCase().includes(q);
      const descMatch = c.description?.toLowerCase().includes(q);
      return nameMatch || descMatch;
    });
  }, [categories, q, dbResults]);

  const matchingEvents = useMemo(() => {
    if (!q) return events.slice(0, 4);
    if (dbResults?.events) return dbResults.events;
    return events.filter((e) => {
      const titleMatch = e.title?.toLowerCase().includes(q);
      const descMatch = e.description?.toLowerCase().includes(q);
      return titleMatch || descMatch;
    });
  }, [events, q, dbResults]);

  const matchingReports = useMemo(() => {
    if (!q) return dailyReports.slice(0, 4);
    if (dbResults?.reports) return dbResults.reports;
    return dailyReports.filter((r) => {
      const dateMatch = r.date?.toLowerCase().includes(q);
      const accMatch = r.accomplishments?.toLowerCase().includes(q);
      const hlMatch = r.highlights?.toLowerCase().includes(q);
      const blMatch = r.blockers?.toLowerCase().includes(q);
      return dateMatch || accMatch || hlMatch || blMatch;
    });
  }, [dailyReports, q, dbResults]);

  // Unified items list based on active tab
  const displayedItems = useMemo(() => {
    const list = [];

    if (activeTab === 'all' || activeTab === 'tasks') {
      matchingTasks.forEach((t) => {
        const cat = categories.find((c) => c.id === t.categoryId);
        list.push({
          id: t.id,
          type: 'task',
          raw: t,
          title: t.title,
          subtitle: `${t.date || 'Today'} ${t.startTime ? `• ${t.startTime} - ${t.endTime}` : ''} ${cat ? `• ${cat.name}` : ''}`,
          badgeText: t.status === 'completed' ? 'Completed' : t.status === 'pending' ? 'Pending' : t.status,
          badgeColor: t.status === 'completed' ? '#10B981' : t.status === 'pending' ? '#F59E0B' : 'var(--text-muted)',
          badgeBg: t.status === 'completed' ? 'rgba(16, 185, 129, 0.12)' : t.status === 'pending' ? 'rgba(245, 158, 11, 0.12)' : 'var(--card-hover)',
          icon: CheckSquare,
          iconColor: '#10B981',
          iconBg: 'rgba(16, 185, 129, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'knowledge') {
      matchingKnowledge.forEach((k) => {
        const isFolder = k.type === 'folder';
        const isTable = k.type === 'table';
        const itemType = isFolder ? 'knowledge-folder' : isTable ? 'knowledge-table' : 'knowledge-lesson';
        const IconComp = isFolder ? Folder : isTable ? TableIcon : BookOpen;
        const iconColor = isFolder ? '#F59E0B' : isTable ? '#10B981' : '#3B82F6';
        const iconBg = isFolder
          ? 'rgba(245, 158, 11, 0.14)'
          : isTable
          ? 'rgba(16, 185, 129, 0.14)'
          : 'rgba(59, 130, 246, 0.14)';
        const badgeText = isFolder ? 'Folder' : isTable ? 'Table' : 'Lesson';

        list.push({
          id: `knowledge-${k.id}`,
          type: itemType,
          raw: k,
          title: k.title,
          subtitle: isFolder
            ? `Folder ${k.tags ? `• ${k.tags}` : '• Knowledge Base'}`
            : isTable
            ? `Table ${k.tags ? `• ${k.tags}` : '• Structured data'}`
            : `Lesson ${k.tags ? `• ${k.tags}` : '• Knowledge lesson'}`,
          badgeText,
          badgeColor: iconColor,
          badgeBg: iconBg,
          icon: IconComp,
          iconColor,
          iconBg,
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'thoughts') {
      matchingThoughts.forEach((t) => {
        list.push({
          id: `thought-${t.id}`,
          type: 'thought',
          raw: t,
          title: t.text ? (t.text.length > 75 ? `${t.text.slice(0, 75)}...` : t.text) : 'Motivational Thought',
          subtitle: `— ${t.author || 'Anonymous'} ${t.category ? `• ${t.category}` : ''}`,
          badgeText: t.category || 'Thought',
          badgeColor: '#A855F7',
          badgeBg: 'rgba(168, 85, 247, 0.14)',
          icon: Lightbulb,
          iconColor: '#A855F7',
          iconBg: 'rgba(168, 85, 247, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'goals') {
      matchingGoals.forEach((g) => {
        list.push({
          id: g.id,
          type: 'goal',
          raw: g,
          title: g.title,
          subtitle: `${g.category || 'General'} • Target: ${g.targetDate || 'Ongoing'}`,
          badgeText: `${g.progress || 0}%`,
          badgeColor: '#3B82F6',
          badgeBg: 'rgba(59, 130, 246, 0.12)',
          icon: Target,
          iconColor: '#3B82F6',
          iconBg: 'rgba(59, 130, 246, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'categories') {
      matchingCategories.forEach((c) => {
        list.push({
          id: c.id,
          type: 'category',
          raw: c,
          title: c.name,
          subtitle: c.description || 'Category workspace',
          badgeText: 'Category',
          badgeColor: c.color || 'var(--primary-color)',
          badgeBg: `${c.color || 'var(--primary-color)'}22`,
          icon: Folder,
          iconColor: c.color || 'var(--primary-color)',
          iconBg: `${c.color || 'var(--primary-color)'}22`,
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'events') {
      matchingEvents.forEach((e) => {
        list.push({
          id: e.id,
          type: 'event',
          raw: e,
          title: e.title,
          subtitle: `${e.date || ''} ${e.startTime ? `• ${e.startTime}` : ''}`,
          badgeText: 'Event',
          badgeColor: '#8B5CF6',
          badgeBg: 'rgba(139, 92, 246, 0.12)',
          icon: Calendar,
          iconColor: '#8B5CF6',
          iconBg: 'rgba(139, 92, 246, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'reports') {
      matchingReports.forEach((r) => {
        list.push({
          id: r.id || r.date,
          type: 'report',
          raw: r,
          title: `Daily Work Report (${formatDate(r.date, { month: 'short', day: 'numeric', year: 'numeric' })})`,
          subtitle: `${r.hoursLogged || '7.0'} hrs logged • ${r.mood || 'productive'}`,
          badgeText: `${r.hoursLogged || '7.0'} hrs`,
          badgeColor: '#F59E0B',
          badgeBg: 'rgba(245, 158, 11, 0.12)',
          icon: FileText,
          iconColor: '#F59E0B',
          iconBg: 'rgba(245, 158, 11, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'workSessions') {
      matchingWorkSessions.forEach((s) => {
        list.push({
          id: s.id,
          type: 'workSession',
          raw: s,
          title: s.taskTitle || 'Work Session',
          subtitle: `${s.date} • ${s.startTime} - ${s.endTime}`,
          badgeText: `${Math.round(s.durationSeconds / 60)} mins`,
          badgeColor: '#6366F1',
          badgeBg: 'rgba(99, 102, 241, 0.12)',
          icon: Clock,
          iconColor: '#6366F1',
          iconBg: 'rgba(99, 102, 241, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'deviations') {
      matchingDeviations.forEach((d) => {
        list.push({
          id: d.id,
          type: 'deviation',
          raw: d,
          title: d.plannedAction || 'Deviation',
          subtitle: `${d.date} • ${d.startTime} - ${d.endTime}`,
          badgeText: d.reasonCategory,
          badgeColor: '#F59E0B',
          badgeBg: 'rgba(245, 158, 11, 0.12)',
          icon: AlertTriangle,
          iconColor: '#F59E0B',
          iconBg: 'rgba(245, 158, 11, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'requests') {
      matchingRequests.forEach((r) => {
        list.push({
          id: r.id,
          type: 'request',
          raw: r,
          title: r.title || 'Request',
          subtitle: `${r.date} • ${r.startTime} - ${r.endTime}`,
          badgeText: r.status,
          badgeColor: r.status === 'completed' ? '#10B981' : r.status === 'pending' ? '#F59E0B' : '#8B5CF6',
          badgeBg: r.status === 'completed' ? 'rgba(16, 185, 129, 0.12)' : r.status === 'pending' ? 'rgba(245, 158, 11, 0.12)' : 'rgba(139, 92, 246, 0.12)',
          icon: FileText,
          iconColor: r.status === 'completed' ? '#10B981' : r.status === 'pending' ? '#F59E0B' : '#8B5CF6',
          iconBg: r.status === 'completed' ? 'rgba(16, 185, 129, 0.14)' : r.status === 'pending' ? 'rgba(245, 158, 11, 0.14)' : 'rgba(139, 92, 246, 0.14)',
        });
      });
    }

    if (activeTab === 'all' || activeTab === 'settings') {
      matchingSettings.forEach((key) => {
        list.push({
          id: `setting-${key}`,
          type: 'setting',
          raw: { key, value: settings[key] },
          title: key,
          subtitle: typeof settings[key] === 'string' ? settings[key] : JSON.stringify(settings[key]),
          badgeText: 'Setting',
          badgeColor: '#6B7280',
          badgeBg: 'rgba(107, 114, 128, 0.12)',
          icon: ShieldCheck,
          iconColor: '#6B7280',
          iconBg: 'rgba(107, 114, 128, 0.14)',
        });
      });
    }

    return list;
  }, [activeTab, matchingTasks, matchingKnowledge, matchingThoughts, matchingGoals, matchingCategories, matchingEvents, matchingReports, matchingWorkSessions, matchingDeviations, matchingRequests, matchingSettings, categories]);

  // Handle Item Execution (Open/Navigate)
  const handleSelectItem = (item) => {
    if (query.trim()) {
      addRecentSearch(query.trim());
    }

    addRecentlyViewed({
      id: item.id,
      type: item.type,
      title: item.title,
      badgeText: item.badgeText,
      badgeColor: item.badgeColor,
      badgeBg: item.badgeBg,
      raw: item.raw,
    });

    onClose();

    // Route or open modal
    if (item.type === 'task') {
      openModal('task', item.raw);
    } else if (item.type === 'goal') {
      navigate(`/goals?goal=${item.raw.id}&t=${Date.now()}`);
      openModal('goal', item.raw);
    } else if (item.type === 'category') {
      navigate(`/categories?category=${item.raw.id}&t=${Date.now()}`);
    } else if (item.type === 'event') {
      openModal('event', item.raw);
    } else if (item.type === 'report') {
      navigate('/reports');
    } else if (item.type === 'knowledge-folder') {
      navigate(`/knowledge?folder=${item.raw.id}`);
    } else if (item.type === 'knowledge-lesson' || item.type === 'knowledge-table') {
      navigate(`/knowledge?item=${item.raw.id}`);
    } else if (item.type === 'thought') {
      navigate(`/thoughts?thought=${item.raw.id}`);
    } else if (item.type === 'workSession') {
      navigate(`/work-tracker?session=${item.raw.id}`);
    } else if (item.type === 'deviation') {
      navigate(`/deviations?deviation=${item.raw.id}`);
    } else if (item.type === 'request') {
      navigate(`/requests?request=${item.raw.id}`);
    } else if (item.type === 'setting') {
      navigate(`/settings`);
    }
  };

  // Keyboard navigation
  const tabsList = ['all', 'tasks', 'knowledge', 'thoughts', 'goals', 'categories', 'events', 'reports', 'workSessions', 'deviations', 'requests', 'settings'];

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      // Shift + ArrowLeft/Right to switch tab
      if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        const currentIdx = tabsList.indexOf(activeTab);
        let nextIdx = e.key === 'ArrowRight' ? currentIdx + 1 : currentIdx - 1;
        if (nextIdx >= tabsList.length) nextIdx = 0;
        if (nextIdx < 0) nextIdx = tabsList.length - 1;
        setActiveTab(tabsList[nextIdx]);
        setSelectedIndex(0);
        return;
      }

      // Arrow navigation inside results list
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < displayedItems.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : displayedItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (displayedItems[selectedIndex]) {
          handleSelectItem(displayedItems[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, displayedItems, selectedIndex, activeTab, tabsList]);

  // Keep selected item in view
  useEffect(() => {
    if (resultsListRef.current) {
      const activeEl = resultsListRef.current.querySelector('.global-search-item.active');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const totalResults =
    matchingTasks.length +
    matchingKnowledge.length +
    matchingThoughts.length +
    matchingGoals.length +
    matchingCategories.length +
    matchingEvents.length +
    matchingReports.length +
    matchingWorkSessions.length +
    matchingDeviations.length +
    matchingRequests.length +
    matchingSettings.length;

  return (
    <div className="modal-backdrop global-search-backdrop" onClick={onClose}>
      <div
        className="global-search-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Input Bar */}
        <div className="global-search-input-bar">
          <Search size={20} color="var(--primary-color)" className="global-search-input-icon" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search tasks, lessons, folders, thoughts, goals, reports, work sessions, deviations, requests, settings..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="global-search-input"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                if (inputRef.current) inputRef.current.focus();
              }}
              className="global-search-clear-btn"
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="btn-icon global-search-close-btn"
            title="Close (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Category Tabs */}
        <div className="global-search-tabs">
          {[
            { id: 'all', label: `All (${totalResults})` },
            { id: 'tasks', label: `Tasks (${matchingTasks.length})` },
            { id: 'knowledge', label: `Lessons (${matchingKnowledge.length})` },
            { id: 'thoughts', label: `Thoughts (${matchingThoughts.length})` },
            { id: 'goals', label: `Goals (${matchingGoals.length})` },
            { id: 'categories', label: `Categories (${matchingCategories.length})` },
            { id: 'events', label: `Events (${matchingEvents.length})` },
            { id: 'reports', label: `Reports (${matchingReports.length})` },
            { id: 'workSessions', label: `Work Sessions (${matchingWorkSessions.length})` },
            { id: 'deviations', label: `Deviations (${matchingDeviations.length})` },
            { id: 'requests', label: `Requests (${matchingRequests.length})` },
            { id: 'settings', label: `Settings (${matchingSettings.length})` },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedIndex(0);
                }}
                className={`global-search-tab-btn ${isActive ? 'global-search-tab-btn--active' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 2-Column Content Body */}
        <div className="global-search-body">
          {/* Left Column: Matching Search Results */}
          <div
            ref={resultsListRef}
            className="global-search-results"
          >
            {/* Group Header */}
            <div className="global-search-group-header">
              {activeTab === 'all' ? `All Results (${displayedItems.length})` : `${activeTab.toUpperCase()} (${displayedItems.length})`}
            </div>

            {displayedItems.length === 0 ? (
              <div className="global-search-empty">
                <Search size={28} className="global-search-empty-icon" />
                <div className="global-search-empty-title">No results found</div>
                <div className="global-search-empty-subtitle">
                  No matching {activeTab === 'all' ? 'items' : activeTab} for "{query}"
                </div>
              </div>
            ) : (
              displayedItems.map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const IconComp = item.icon;

                return (
                  <div
                    key={`${item.type}-${item.id}`}
                    className={`global-search-item ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                  >
                    <div className="global-search-item-left">
                      {/* Icon */}
                      <div
                        className="global-search-item-icon"
                        style={{
                          background: item.iconBg,
                          color: item.iconColor,
                        }}
                      >
                        <IconComp size={16} />
                      </div>

                      {/* Title & Subtitle */}
                      <div className="global-search-item-content">
                        <div className="global-search-item-title">
                          {highlightMatch(item.title, query)}
                        </div>
                        <div className="global-search-item-subtitle">
                          {highlightMatch(item.subtitle, query)}
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <span
                      className="global-search-item-badge"
                      style={{
                        background: item.badgeBg,
                        color: item.badgeColor,
                      }}
                    >
                      {item.badgeText}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Recent Searches & Recently Viewed */}
          <div className="global-search-sidebar">
            {/* Recent Searches */}
            <div>
              <div className="global-search-sidebar-header">
                <span className="global-search-sidebar-title">
                  Recent Searches
                </span>
                {recentSearches.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllRecentSearches}
                    className="global-search-clear-all-btn"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {recentSearches.length === 0 ? (
                <div className="global-search-sidebar-empty">No recent searches.</div>
              ) : (
                <div className="global-search-subitems-list">
                  {recentSearches.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        setQuery(item);
                        if (inputRef.current) inputRef.current.focus();
                      }}
                      className="global-search-subitem global-search-recent-item"
                    >
                      <div className="global-search-subitem-left">
                        <Search size={13} color="var(--text-muted)" className="global-search-subitem-icon" />
                        <span className="global-search-subitem-text">
                          {item}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => removeRecentSearch(e, item)}
                        className="global-search-remove-recent-btn"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Viewed */}
            <div>
              <div className="global-search-sidebar-title--mb">
                Recently Viewed
              </div>

              {recentlyViewed.length === 0 ? (
                <div className="global-search-sidebar-empty">
                  Items you inspect or open will appear here for fast access.
                </div>
              ) : (
                <div className="global-search-subitems-list">
                  {recentlyViewed.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleSelectItem(item)}
                      className="global-search-subitem global-search-viewed-item"
                    >
                      <div className="global-search-viewed-left">
                        <Eye size={13} color="var(--text-muted)" className="global-search-subitem-icon" />
                        <span className="global-search-viewed-text">
                          {item.title}
                        </span>
                      </div>
                      <span
                        className="global-search-viewed-badge"
                        style={{
                          background: item.badgeBg || 'var(--card-hover)',
                          color: item.badgeColor || 'var(--text-secondary)',
                        }}
                      >
                        {item.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Tip / Keyboard Shortcuts Footer */}
        <div className="global-search-footer">
          <div className="global-search-tips">
            <span>
              <strong className="global-search-tip-strong">Tip:</strong>
            </span>
            <span className="global-search-tip-item">
              <kbd className="kbd-shortcut">↑</kbd> <kbd className="kbd-shortcut">↓</kbd> navigate
            </span>
            <span className="global-search-tip-item">
              <kbd className="kbd-shortcut">Shift</kbd> + <kbd className="kbd-shortcut">←</kbd> <kbd className="kbd-shortcut">→</kbd> switch tab
            </span>
            <span className="global-search-tip-item">
              <kbd className="kbd-shortcut">Enter</kbd> select
            </span>
            <span className="global-search-tip-item">
              <kbd className="kbd-shortcut">Esc</kbd> close
            </span>
          </div>

          <div className="global-search-powered">
            <Sparkles size={12} color="var(--primary-color)" />
            <span>Instant workspace search</span>
          </div>
        </div>
      </div>
    </div>
  );
}

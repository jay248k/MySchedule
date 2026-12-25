import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Folder,
  FileText,
  Table as TableIcon,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  Edit2,
  Search,
  Upload,
  ArrowLeft,
  Sparkles,
  Download,
  BookOpen,
  Eye,
  Check,
  Calendar,
  Layers,
  Pin,
  Link as LinkIcon,
  ArrowRight,
  LayoutGrid,
  List,
  GitBranch,
  X,
  MoreVertical,
  Clipboard,
  Maximize2,
  Minimize2,
  ArrowUpDown,
  Link2,
  Play,
  Tag,
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import {
  WordRichTextEditor,
  isHtmlContent,
  stripHtmlToText,
  sanitizeLessonHtml,
} from '../components/knowledge/WordRichTextEditor';
import { FolderTreeChart } from '../components/knowledge/FolderTreeChart';
import '../styles/pages/knowledge.css';

export function KnowledgePage() {
  const { showToast } = useApp();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentFolder, setCurrentFolder] = useState(null); // null = root
  const [breadcrumbs, setBreadcrumbs] = useState([]); // [{ id, title }]
  const [searchQuery, setSearchQuery] = useState('');
  const [activeItem, setActiveItem] = useState(null); // Previewing item (lesson or table)
  const [isTableFullPage, setIsTableFullPage] = useState(true); // Default to fullpage for tables
  const [tableSearchQuery, setTableSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('chain'); // Default to sequential lesson chain view ('chain' | 'pc-grid' | 'cards')
  const [sortBy, setSortBy] = useState(() => {
    return localStorage.getItem('knowledge_sort_by') || 'created-asc';
  });

  // Creation Modals
  const [modalMode, setModalMode] = useState(null); // 'folder' | 'lesson' | 'table'
  const [createTitle, setCreateTitle] = useState('');
  const [createContent, setCreateContent] = useState('');
  const [createTags, setCreateTags] = useState('');
  const [createIsPinned, setCreateIsPinned] = useState(false);
  const [createNextLessonId, setCreateNextLessonId] = useState('');
  const [chainParentId, setChainParentId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleOpenCreateModal = (mode = 'lesson', chainFromLessonId = null) => {
    setModalMode(mode);
    setCreateTitle('');
    setCreateContent('');
    setCreateTags('');
    setCreateIsPinned(false);
    setCreateNextLessonId('');
    setChainParentId(chainFromLessonId);
  };

  // Table creation state
  const [tableData, setTableData] = useState({
    headers: ['Step', 'Topic', 'Description', 'Status'],
    rows: [
      ['1', 'Setup & Environment', 'Initialize repository and install dependencies', 'Done'],
      ['2', 'Core Architecture', 'Design models, routes, and database schema', 'In Progress'],
    ],
  });
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Edit Modal State
  const [editModalItem, setEditModalItem] = useState(null); // item object being edited
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editIsPinned, setEditIsPinned] = useState(false);
  const [editNextLessonId, setEditNextLessonId] = useState('');
  const [editTableData, setEditTableData] = useState({ headers: ['Column 1'], rows: [['']] });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [showEditPasteBox, setShowEditPasteBox] = useState(false);
  const [editPasteText, setEditPasteText] = useState('');

  // 3-Dots Action Dropdown Menu State
  const [menuOpenId, setMenuOpenId] = useState(null);

  useEffect(() => {
    const handleDocClick = (e) => {
      if (e.target.closest('.knowledge-card-menu-wrap, .knowledge-tile-menu-wrap')) return;
      setMenuOpenId(null);
    };
    if (menuOpenId) {
      document.addEventListener('mousedown', handleDocClick);
      return () => document.removeEventListener('mousedown', handleDocClick);
    }
  }, [menuOpenId]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await api.getKnowledgeItems();
      const itemsList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setItems(itemsList);
    } catch (err) {
      console.warn('Failed to load knowledge items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  // Deep linking from Global Search (?folder=<id> or ?item=<id> / ?lesson=<id>)
  useEffect(() => {
    if (!items || items.length === 0) return;
    const folderId = searchParams.get('folder');
    const itemId = searchParams.get('item') || searchParams.get('lesson');

    if (folderId) {
      const folder = items.find((it) => String(it.id) === String(folderId));
      if (folder) {
        // Build breadcrumb trail back to root
        const trail = [folder];
        let curr = folder;
        while (curr.parentId) {
          const parent = items.find((it) => String(it.id) === String(curr.parentId));
          if (parent) {
            trail.unshift(parent);
            curr = parent;
          } else {
            break;
          }
        }
        setCurrentFolder(folder);
        setBreadcrumbs(trail);
        setActiveItem(null);
      }
    } else if (itemId) {
      const item = items.find((it) => String(it.id) === String(itemId));
      if (item) {
        if (item.type === 'folder') {
          const trail = [item];
          let curr = item;
          while (curr.parentId) {
            const parent = items.find((it) => String(it.id) === String(curr.parentId));
            if (parent) {
              trail.unshift(parent);
              curr = parent;
            } else {
              break;
            }
          }
          setCurrentFolder(item);
          setBreadcrumbs(trail);
          setActiveItem(null);
        } else {
          // If item is inside a folder, open that folder and select active item preview
          if (item.parentId) {
            const parent = items.find((it) => String(it.id) === String(item.parentId));
            if (parent) {
              const trail = [parent];
              let curr = parent;
              while (curr.parentId) {
                const p = items.find((it) => String(it.id) === String(curr.parentId));
                if (p) {
                  trail.unshift(p);
                  curr = p;
                } else {
                  break;
                }
              }
              setCurrentFolder(parent);
              setBreadcrumbs(trail);
            }
          } else {
            setCurrentFolder(null);
            setBreadcrumbs([]);
          }
          setActiveItem(item);
        }
      }
    }
  }, [items, searchParams]);

  // Filter items in the current folder, sorting pinned items first, then by selected sortBy
  const currentItems = useMemo(() => {
    let list;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = items.filter(
        (it) =>
          (it.title || '').toLowerCase().includes(q) ||
          (it.content || '').toLowerCase().includes(q) ||
          (it.tags || '').toLowerCase().includes(q)
      );
    } else {
      const parentId = currentFolder ? currentFolder.id : null;
      list = items.filter((it) => (it.parentId || null) === parentId);
    }

    return [...list].sort((a, b) => {
      // 1. Pinned items always come first
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;

      // 2. Sort by user selected criteria
      switch (sortBy) {
        case 'name-asc':
          return (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' });

        case 'name-desc':
          return (b.title || '').localeCompare(a.title || '', undefined, { numeric: true, sensitivity: 'base' });

        case 'date-desc': {
          const tA = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const tB = new Date(b.updatedAt || b.createdAt || 0).getTime();
          if (tA !== tB) return tB - tA;
          return (a.title || '').localeCompare(b.title || '');
        }

        case 'date-asc': {
          const tA = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const tB = new Date(b.updatedAt || b.createdAt || 0).getTime();
          if (tA !== tB) return tA - tB;
          return (a.title || '').localeCompare(b.title || '');
        }

        case 'time-desc': {
          const tA = new Date(a.createdAt || a.updatedAt || 0).getTime();
          const tB = new Date(b.createdAt || b.updatedAt || 0).getTime();
          if (tA !== tB) return tB - tA;
          return (a.title || '').localeCompare(b.title || '');
        }

        case 'time-asc': {
          const tA = new Date(a.createdAt || a.updatedAt || 0).getTime();
          const tB = new Date(b.createdAt || b.updatedAt || 0).getTime();
          if (tA !== tB) return tA - tB;
          return (a.title || '').localeCompare(b.title || '');
        }

        case 'created-asc':
        default: {
          // Default: Creation order (A created 1st, B created 2nd, C created 3rd -> A, B, C)
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          if (tA && tB && tA !== tB) {
            return tA - tB;
          }
          if (a.orderIndex !== undefined && b.orderIndex !== undefined && a.orderIndex !== b.orderIndex) {
            return a.orderIndex - b.orderIndex;
          }
          return items.indexOf(a) - items.indexOf(b);
        }
      }
    });
  }, [items, currentFolder, searchQuery, sortBy]);

  // Lessons available for chaining: in current folder, or all lessons if at root
  const chainableItemsInFolder = useMemo(() => {
    if (currentFolder) {
      // Include both lessons and folders in current folder
      return items.filter((it) => it.parentId === currentFolder.id && (it.type === 'lesson' || it.type === 'folder'));
    }
    const rootItems = items.filter((it) => !it.parentId && (it.type === 'lesson' || it.type === 'folder'));
    const allItems = items.filter((it) => it.type === 'lesson' || it.type === 'folder');
    return rootItems.length > 0 ? rootItems : allItems;
  }, [items, currentFolder]);

  // Chain Sequence Builder - supports both lessons and folders
  const chainSequence = useMemo(() => {
    const chainableItems = chainableItemsInFolder;
    if (chainableItems.length === 0) return [];

    const map = new Map(chainableItems.map((l) => [l.id, l]));
    const targetedIds = new Set(chainableItems.map((l) => l.nextLessonId).filter(Boolean));

    // Find starter items (not targeted by any nextLessonId)
    let starters = chainableItems.filter((l) => !targetedIds.has(l.id));
    if (starters.length === 0) starters = [chainableItems[0]];

    const chains = [];
    const visited = new Set();

    starters.forEach((start) => {
      const chain = [];
      let curr = start;
      while (curr && !visited.has(curr.id)) {
        visited.add(curr.id);
        chain.push(curr);
        curr = curr.nextLessonId ? map.get(curr.nextLessonId) : null;
      }
      if (chain.length > 0) chains.push(chain);
    });

    // Add any remaining unchained items
    chainableItems.forEach((l) => {
      if (!visited.has(l.id)) {
        chains.push([l]);
      }
    });

    // When inside an open folder, keep all items in one unified sequential chain
    if (currentFolder && chains.length > 1) {
      return [chains.flat()];
    }

    return chains;
  }, [chainableItemsInFolder, currentFolder]);

  // Current active lesson's sequential pathway details (position, prev, next)
  const currentChainInfo = useMemo(() => {
    if (!activeItem || activeItem.type !== 'lesson') return null;
    for (let cIdx = 0; cIdx < chainSequence.length; cIdx++) {
      const chain = chainSequence[cIdx];
      const sIdx = chain.findIndex((l) => l.id === activeItem.id);
      if (sIdx !== -1) {
        return {
          chain,
          chainIndex: cIdx,
          stepIndex: sIdx,
          totalSteps: chain.length,
          prevLesson: sIdx > 0 ? chain[sIdx - 1] : null,
          nextLesson: sIdx < chain.length - 1 ? chain[sIdx + 1] : (items.find((it) => it.id === activeItem.nextLessonId) || null),
        };
      }
    }
    if (activeItem.nextLessonId) {
      const nextL = items.find((it) => it.id === activeItem.nextLessonId);
      return {
        chain: [activeItem],
        chainIndex: 0,
        stepIndex: 0,
        totalSteps: 1,
        prevLesson: null,
        nextLesson: nextL || null,
      };
    }
    return null;
  }, [activeItem, chainSequence, items]);

  const handleOpenFolder = (folder) => {
    setCurrentFolder(folder);
    setBreadcrumbs((prev) => [...prev, folder]);
    setActiveItem(null);
  };

  const handleNavigateBreadcrumb = (index) => {
    if (index === -1) {
      setCurrentFolder(null);
      setBreadcrumbs([]);
      setActiveItem(null);
      return;
    }
    const target = breadcrumbs[index];
    setCurrentFolder(target);
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
    setActiveItem(null);
  };

  const handleTogglePin = async (item, e) => {
    if (e) e.stopPropagation();
    try {
      const nextPin = !item.isPinned;
      await api.updateKnowledgeItem(item.id, { isPinned: nextPin });
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, isPinned: nextPin } : it))
      );
      if (activeItem?.id === item.id) {
        setActiveItem((prev) => ({ ...prev, isPinned: nextPin }));
      }
      showToast({
        type: 'success',
        title: nextPin ? 'Item Pinned' : 'Item Unpinned',
        message: nextPin ? 'Pinned to top of list.' : 'Unpinned from top.',
      });
    } catch (err) {
      showToast({ type: 'danger', title: 'Error', message: 'Could not toggle pin.' });
    }
  };

  const [draggedChainNode, setDraggedChainNode] = useState(null);
  const [dragOverChainNode, setDragOverChainNode] = useState(null);
  const dragInsertRef = React.useRef(null);

  const handleReorderChain = async (chain, fromIdx, toIdx) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= chain.length || toIdx >= chain.length) return;
    const reordered = [...chain];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const updates = reordered.map((node, i) => ({
      id: node.id,
      nextLessonId: reordered[i + 1]?.id || null,
      orderIndex: i,
    }));

    const updateMap = new Map(updates.map((u) => [u.id, u]));

    // Optimistic state update (both nextLessonId & orderIndex)
    setItems((prev) =>
      prev.map((it) =>
        updateMap.has(it.id)
          ? { ...it, nextLessonId: updateMap.get(it.id).nextLessonId, orderIndex: updateMap.get(it.id).orderIndex }
          : it
      )
    );
    if (activeItem && updateMap.has(activeItem.id)) {
      setActiveItem((prev) => ({
        ...prev,
        nextLessonId: updateMap.get(prev.id).nextLessonId,
        orderIndex: updateMap.get(prev.id).orderIndex,
      }));
    }

    try {
      await api.reorderKnowledgeChain(updates);
      showToast({
        type: 'success',
        title: 'Sequence Updated',
        message: 'Pathway step order saved successfully.',
      });
    } catch (err) {
      showToast({ type: 'danger', title: 'Error', message: 'Failed to save new sequence.' });
    }
  };

  const handleSetNextLesson = async (currentLessonId, nextLessonId) => {
    try {
      await api.updateKnowledgeItem(currentLessonId, {
        nextLessonId: nextLessonId || null,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === currentLessonId ? { ...it, nextLessonId: nextLessonId || null } : it
        )
      );
      if (activeItem?.id === currentLessonId) {
        setActiveItem((prev) => ({ ...prev, nextLessonId: nextLessonId || null }));
      }
      showToast({
        type: 'success',
        title: 'Lesson Chained',
        message: 'Sequential progression updated successfully.',
      });
    } catch (err) {
      showToast({ type: 'danger', title: 'Error', message: 'Failed to update lesson chain.' });
    }
  };

  const handleCreateItem = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    let itemTitle = createTitle.trim();
    if (!itemTitle) {
      if (modalMode === 'table') {
        itemTitle = (tableData.headers && tableData.headers[0] && tableData.headers[0] !== 'Step')
          ? `${tableData.headers[0]} Table`
          : 'Data Table';
      } else {
        itemTitle = modalMode === 'folder' ? 'New Folder' : 'New Knowledge Lesson';
      }
    }

    const itemType = modalMode;
    const tempId = `temp-know-${Date.now()}`;

    // Clean table data if creating table
    let formattedContent = createContent;
    if (itemType === 'table') {
      const cleanHeaders = tableData.headers.map((h, i) => (h && h.trim()) || `Col ${i + 1}`);
      const cleanRows = tableData.rows.map((row) =>
        cleanHeaders.map((_, cI) => (row[cI] !== undefined && row[cI] !== null ? String(row[cI]) : ''))
      );
      formattedContent = JSON.stringify({ headers: cleanHeaders, rows: cleanRows });
    }

    let appendFromId = chainParentId;
    if (!appendFromId && currentFolder && (itemType === 'lesson' || itemType === 'folder') && chainSequence.length > 0) {
      const folderChain = chainSequence[chainSequence.length - 1];
      if (folderChain && folderChain.length > 0) {
        appendFromId = folderChain[folderChain.length - 1].id;
      }
    }
    const payload = {
      title: itemTitle,
      type: itemType,
      parentId: currentFolder ? currentFolder.id : null,
      content: formattedContent,
      tags: createTags.trim() || null,
      isPinned: Boolean(createIsPinned),
      orderIndex: appendFromId ? chainableItemsInFolder.length : 0,
      appendFromId: appendFromId || null,
      nextLessonId: itemType === 'lesson' && createNextLessonId ? createNextLessonId : null,
    };

    // ⚡ Optimistic UI: Immediately display item in view & link in chain
    const optimisticItem = {
      id: tempId,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setItems((prev) => [
      optimisticItem,
      ...prev.map((it) => (appendFromId && it.id === appendFromId ? { ...it, nextLessonId: tempId } : it)),
    ]);
    if (appendFromId) {
      setChainParentId(null);
    }
    setModalMode(null);
    setCreateTitle('');
    setCreateContent('');
    setCreateTags('');
    setCreateIsPinned(false);
    setCreateNextLessonId('');
    setShowPasteBox(false);
    setPasteText('');

    showToast({
      type: 'success',
      title: 'Created Successfully',
      message: `${itemTitle} added.`,
    });

    try {
      setSubmitting(true);
      const res = await api.createKnowledgeItem(payload);
      const serverItem = res?.data || res;
      if (serverItem && serverItem.id) {
        setItems((prev) =>
          prev.map((it) => {
            if (it.id === tempId) return serverItem;
            if (it.nextLessonId === tempId) return { ...it, nextLessonId: serverItem.id };
            return it;
          })
        );
        if (appendFromId) {
          await api.updateKnowledgeItem(appendFromId, { nextLessonId: serverItem.id });
        }
      }
    } catch (err) {
      // Rollback on failure
      setItems((prev) => prev.filter((it) => it.id !== tempId));
      if (appendFromId) {
        setItems((prev) =>
          prev.map((it) => (it.id === appendFromId ? { ...it, nextLessonId: null } : it))
        );
      }
      showToast({
        type: 'danger',
        title: 'Creation Failed',
        message: err?.response?.data?.message || err?.message || 'Error saving item to database.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditModal = (item) => {
    if (!item) return;
    setEditModalItem(item);
    setEditTitle(item.title || '');
    setEditTags(item.tags || '');
    setEditIsPinned(Boolean(item.isPinned));

    if (item.type === 'lesson') {
      setEditContent(item.content || '');
      setEditNextLessonId(item.nextLessonId || '');
    } else if (item.type === 'table') {
      try {
        const parsed = typeof item.content === 'string' ? JSON.parse(item.content) : item.content;
        if (parsed && Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
          setEditTableData(parsed);
        } else {
          setEditTableData({ headers: ['Column 1'], rows: [['']] });
        }
      } catch {
        setEditTableData({ headers: ['Column 1'], rows: [['']] });
      }
    }
  };

  const handleSaveEdit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editModalItem) return;

    let updatedTitle = editTitle.trim();
    if (!updatedTitle) {
      updatedTitle = editModalItem.title || (editModalItem.type === 'table' ? 'Data Table' : 'Untitled');
    }

    const targetId = editModalItem.id;
    const targetType = editModalItem.type;

    let formattedContent = editContent;
    if (targetType === 'table') {
      const cleanHeaders = editTableData.headers.map((h, i) => (h && h.trim()) || `Col ${i + 1}`);
      const cleanRows = editTableData.rows.map((row) =>
        cleanHeaders.map((_, cI) => (row[cI] !== undefined ? String(row[cI]) : ''))
      );
      formattedContent = JSON.stringify({ headers: cleanHeaders, rows: cleanRows });
    }

    const payload = {
      title: updatedTitle,
      tags: editTags.trim() || null,
      isPinned: Boolean(editIsPinned),
      ...(targetType === 'lesson' && {
        content: formattedContent,
        nextLessonId: editNextLessonId || null,
      }),
      ...(targetType === 'table' && {
        content: formattedContent,
      }),
    };

    // ⚡ Optimistic UI update
    setItems((prev) =>
      prev.map((it) => (it.id === targetId ? { ...it, ...payload } : it))
    );
    if (activeItem?.id === targetId) {
      setActiveItem((prev) => ({ ...prev, ...payload }));
    }

    setEditModalItem(null);
    setShowEditPasteBox(false);
    setEditPasteText('');
    showToast({
      type: 'success',
      title: 'Changes Saved',
      message: `${updatedTitle} updated successfully.`,
    });

    try {
      setEditSubmitting(true);
      await api.updateKnowledgeItem(targetId, payload);
    } catch (err) {
      showToast({
        type: 'danger',
        title: 'Update Error',
        message: err.message || 'Failed to update item.',
      });
      fetchItems();
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteItem = async (id, e) => {
    if (e) e.stopPropagation();
    const itemToDelete = items.find((it) => it.id === id);
    const itemName = itemToDelete?.title || 'Item';

    // Optimistic removal
    setItems((prev) => prev.filter((it) => it.id !== id));
    if (activeItem?.id === id) setActiveItem(null);

    showToast({
      type: 'info',
      title: 'Item Deleted',
      message: `${itemName} removed.`,
    });

    try {
      await api.deleteKnowledgeItem(id);
    } catch (err) {
      // Rollback
      if (itemToDelete) {
        setItems((prev) => [itemToDelete, ...prev]);
      }
      showToast({ type: 'danger', title: 'Error', message: 'Could not delete item.' });
    }
  };

  const handleAddColumn = () => {
    const colName = `Column ${tableData.headers.length + 1}`;
    setTableData((prev) => ({
      headers: [...prev.headers, colName],
      rows: prev.rows.map((row) => [...row, '']),
    }));
  };

  const handleDeleteColumn = (colIdx) => {
    if (tableData.headers.length <= 1) return;
    setTableData((prev) => ({
      headers: prev.headers.filter((_, i) => i !== colIdx),
      rows: prev.rows.map((row) => row.filter((_, i) => i !== colIdx)),
    }));
  };

  const handleHeaderChange = (colIdx, val) => {
    setTableData((prev) => {
      const newHeaders = [...prev.headers];
      newHeaders[colIdx] = val;
      return { ...prev, headers: newHeaders };
    });
  };

  const handleAddRow = () => {
    setTableData((prev) => ({
      ...prev,
      rows: [...prev.rows, new Array(prev.headers.length).fill('')],
    }));
  };

  const handleDeleteRow = (rowIdx) => {
    if (tableData.rows.length <= 1) return;
    setTableData((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));
  };

  const handleCellChange = (rowIdx, colIdx, val) => {
    setTableData((prev) => {
      const newRows = prev.rows.map((r, rI) => {
        if (rI !== rowIdx) return r;
        const newR = [...r];
        newR[colIdx] = val;
        return newR;
      });
      return { ...prev, rows: newRows };
    });
  };

  const handleResetTable = () => {
    setTableData({
      headers: ['Step', 'Topic', 'Description', 'Status'],
      rows: [
        ['1', 'Setup & Environment', 'Initialize repository and install dependencies', 'Done'],
        ['2', 'Core Architecture', 'Design models, routes, and database schema', 'In Progress'],
      ],
    });
  };

  const handleDownloadCSV = (title, tableContent) => {
    try {
      const parsed = typeof tableContent === 'string' ? JSON.parse(tableContent) : tableContent;
      const headers = parsed?.headers || [];
      const rows = parsed?.rows || [];
      const csvLines = [
        headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
        ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
      ];
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${(title || 'table').replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast({ type: 'success', title: 'Exported', message: 'Table exported to CSV file.' });
    } catch (e) {
      showToast({ type: 'danger', title: 'Export Error', message: 'Could not export table to CSV.' });
    }
  };

  const handleDownloadExcel = (title, tableContent) => {
    try {
      const parsed = typeof tableContent === 'string' ? JSON.parse(tableContent) : tableContent;
      const headers = parsed?.headers || [];
      const rows = parsed?.rows || [];
      const sheetData = [headers, ...rows];
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, (title || 'Data').slice(0, 31));
      const filename = `${(title || 'table').replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`;
      XLSX.writeFile(workbook, filename);
      showToast({ type: 'success', title: 'Excel Exported', message: `Exported to ${filename}` });
    } catch (e) {
      showToast({ type: 'danger', title: 'Export Error', message: 'Could not export table to Excel.' });
    }
  };

  const parseSpreadsheetFile = async (file) => {
    const filename = file.name || '';
    const ext = filename.split('.').pop().toLowerCase();
    let headers = [];
    let rows = [];
    let detectedTitle = '';

    const cleanFilename = filename.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ').trim();
    if (cleanFilename) {
      detectedTitle = cleanFilename.charAt(0).toUpperCase() + cleanFilename.slice(1);
    }

    if (ext === 'xlsx' || ext === 'xls') {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (firstSheetName && firstSheetName.toLowerCase() !== 'sheet1') {
        detectedTitle = firstSheetName;
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      let headerIdx = 0;
      while (headerIdx < rawData.length && (!rawData[headerIdx] || rawData[headerIdx].every((c) => !String(c).trim()))) {
        headerIdx++;
      }

      if (headerIdx < rawData.length) {
        const headerRow = rawData[headerIdx];
        headers = headerRow.map((h, i) => (h !== undefined && String(h).trim() ? String(h).trim() : `Col ${i + 1}`));
        rows = rawData.slice(headerIdx + 1)
          .filter((r) => r && r.some((c) => c !== undefined && String(c).trim() !== ''))
          .map((r) => headers.map((_, i) => (r[i] !== undefined && r[i] !== null ? String(r[i]).trim() : '')));
      }
    } else {
      const text = await file.text();
      const parsed = parseRawTextTable(text, detectedTitle);
      headers = parsed.headers;
      rows = parsed.rows;
      if (parsed.detectedTitle) detectedTitle = parsed.detectedTitle;
    }

    return { headers, rows, detectedTitle, filename };
  };

  const parseRawTextTable = (text, fallbackTitle = '') => {
    let headers = [];
    let rows = [];
    let detectedTitle = fallbackTitle;

    if (!text || !text.trim()) return { headers, rows, detectedTitle };

    try {
      const workbook = XLSX.read(text, { type: 'string' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      let headerIdx = 0;
      while (headerIdx < rawData.length && (!rawData[headerIdx] || rawData[headerIdx].every((c) => !String(c).trim()))) {
        headerIdx++;
      }

      if (headerIdx < rawData.length) {
        const headerRow = rawData[headerIdx];
        headers = headerRow.map((h, i) => (h !== undefined && String(h).trim() ? String(h).trim() : `Col ${i + 1}`));
        rows = rawData.slice(headerIdx + 1)
          .filter((r) => r && r.some((c) => c !== undefined && String(c).trim() !== ''))
          .map((r) => headers.map((_, i) => (r[i] !== undefined && r[i] !== null ? String(r[i]).trim() : '')));
      }
    } catch {
      const isTab = text.includes('\t');
      const separator = isTab ? '\t' : ',';
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length > 0) {
        headers = lines[0].split(separator).map((h, i) => h.replace(/^["']|["']$/g, '').trim() || `Col ${i + 1}`);
        rows = lines.slice(1).map((l) => {
          const cells = l.split(separator).map((c) => c.replace(/^["']|["']$/g, '').trim());
          return headers.map((_, i) => cells[i] || '');
        });
      }
    }

    return { headers, rows, detectedTitle };
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { headers, rows, detectedTitle, filename } = await parseSpreadsheetFile(file);
      if (headers.length > 0) {
        setTableData({
          headers,
          rows: rows.length > 0 ? rows : [new Array(headers.length).fill('')],
        });
        if (!createTitle.trim() && detectedTitle) {
          setCreateTitle(detectedTitle);
        }
        showToast({
          type: 'success',
          title: 'File Parsed',
          message: `Loaded ${rows.length} rows & ${headers.length} columns from "${filename}".`,
        });
      } else {
        showToast({
          type: 'warning',
          title: 'Empty File',
          message: 'The file has no valid tabular rows.',
        });
      }
    } catch (err) {
      console.error('File import error:', err);
      showToast({
        type: 'danger',
        title: 'Import Failed',
        message: 'Could not parse Excel or CSV file. Please verify file format.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyPasteText = () => {
    if (!pasteText.trim()) return;
    const { headers, rows } = parseRawTextTable(pasteText);
    if (headers.length > 0) {
      setTableData({
        headers,
        rows: rows.length > 0 ? rows : [new Array(headers.length).fill('')],
      });
      if (!createTitle.trim() && headers[0]) {
        setCreateTitle(`${headers[0]} Table`);
      }
      setShowPasteBox(false);
      setPasteText('');
      showToast({
        type: 'success',
        title: 'Data Imported',
        message: `Parsed ${rows.length} rows & ${headers.length} columns from pasted text.`,
      });
    } else {
      showToast({
        type: 'warning',
        title: 'Empty Data',
        message: 'Could not detect table columns in pasted text.',
      });
    }
  };

  // Edit Table Data Handlers
  const handleEditAddColumn = () => {
    const colName = `Column ${editTableData.headers.length + 1}`;
    setEditTableData((prev) => ({
      headers: [...prev.headers, colName],
      rows: prev.rows.map((row) => [...row, '']),
    }));
  };

  const handleEditDeleteColumn = (colIdx) => {
    if (editTableData.headers.length <= 1) return;
    setEditTableData((prev) => ({
      headers: prev.headers.filter((_, i) => i !== colIdx),
      rows: prev.rows.map((row) => row.filter((_, i) => i !== colIdx)),
    }));
  };

  const handleEditHeaderChange = (colIdx, val) => {
    setEditTableData((prev) => {
      const newHeaders = [...prev.headers];
      newHeaders[colIdx] = val;
      return { ...prev, headers: newHeaders };
    });
  };

  const handleEditAddRow = () => {
    setEditTableData((prev) => ({
      ...prev,
      rows: [...prev.rows, new Array(prev.headers.length).fill('')],
    }));
  };

  const handleEditDeleteRow = (rowIdx) => {
    if (editTableData.rows.length <= 1) return;
    setEditTableData((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));
  };

  const handleEditCellChange = (rowIdx, colIdx, val) => {
    setEditTableData((prev) => {
      const newRows = prev.rows.map((r, rI) => {
        if (rI !== rowIdx) return r;
        const newR = [...r];
        newR[colIdx] = val;
        return newR;
      });
      return { ...prev, rows: newRows };
    });
  };

  const handleEditFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { headers, rows, detectedTitle, filename } = await parseSpreadsheetFile(file);
      if (headers.length > 0) {
        setEditTableData({
          headers,
          rows: rows.length > 0 ? rows : [new Array(headers.length).fill('')],
        });
        if (!editTitle.trim() && detectedTitle) {
          setEditTitle(detectedTitle);
        }
        showToast({
          type: 'success',
          title: 'File Loaded',
          message: `Loaded ${rows.length} rows & ${headers.length} columns into editor from "${filename}".`,
        });
      } else {
        showToast({
          type: 'warning',
          title: 'Empty File',
          message: 'The file has no valid tabular rows.',
        });
      }
    } catch (err) {
      showToast({
        type: 'danger',
        title: 'Import Failed',
        message: 'Could not parse Excel or CSV file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyEditPasteText = () => {
    if (!editPasteText.trim()) return;
    const { headers, rows } = parseRawTextTable(editPasteText);
    if (headers.length > 0) {
      setEditTableData({
        headers,
        rows: rows.length > 0 ? rows : [new Array(headers.length).fill('')],
      });
      if (!editTitle.trim() && headers[0]) {
        setEditTitle(`${headers[0]} Table`);
      }
      setShowEditPasteBox(false);
      setEditPasteText('');
      showToast({
        type: 'success',
        title: 'Data Imported',
        message: `Parsed ${rows.length} rows & ${headers.length} columns into editor.`,
      });
    } else {
      showToast({
        type: 'warning',
        title: 'Empty Data',
        message: 'Could not detect table columns in pasted text.',
      });
    }
  };

  const renderTableContent = (tData, isFullPage = false) => {
    try {
      const parsed = typeof tData === 'string' ? JSON.parse(tData) : tData;
      const headers = parsed?.headers || [];
      const rawRows = parsed?.rows || [];

      // Filter rows if user typed in search query
      const query = (tableSearchQuery || '').trim().toLowerCase();
      const filteredRows = query
        ? rawRows.filter((r) => r.some((c) => String(c).toLowerCase().includes(query)))
        : rawRows;

      return (
        <div className={`knowledge-table-wrapper ${isFullPage ? 'is-fullpage' : ''}`}>
          {isFullPage && (
            <div className="knowledge-table-toolbar">
              <div className="knowledge-table-meta-pills">
                <span className="knowledge-table-pill count">
                  <TableIcon size={12} />
                  <span>
                    {query ? `${filteredRows.length} of ${rawRows.length} rows` : `${rawRows.length} rows`}
                  </span>
                </span>
                <span className="knowledge-table-pill cols">
                  <span>{headers.length} columns</span>
                </span>
              </div>

              <div className="knowledge-table-search-box">
                <Search size={13} className="text-secondary" />
                <input
                  type="text"
                  placeholder="Filter table rows"
                  value={tableSearchQuery}
                  onChange={(e) => setTableSearchQuery(e.target.value)}
                  className="knowledge-table-search-input"
                />
                {tableSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setTableSearchQuery('')}
                    className="btn-icon kb-clear-filter-btn"
                    title="Clear filter"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="knowledge-table-scroll-container">
            <table className="knowledge-table-element">
              <thead className="knowledge-table-head">
                <tr>
                  <th className="knowledge-th-idx">#</th>
                  {headers.map((h, i) => (
                    <th key={i} className="knowledge-th-cell">
                      <span>{h}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="knowledge-table-body">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={headers.length + 1}
                      className="kb-table-empty-cell"
                    >
                      {query ? `No rows match "${query}"` : 'This table has no rows.'}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="knowledge-table-row"
                    >
                      <td className="knowledge-table-cell-idx">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="knowledge-table-cell">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {isFullPage && filteredRows.length > 0 && (
            <div className="knowledge-table-footer-status">
              <span>Showing {filteredRows.length} {filteredRows.length === 1 ? 'row' : 'rows'} across {headers.length} columns</span>
              {query && <span>Filtered by &ldquo;{query}&rdquo;</span>}
            </div>
          )}
        </div>
      );
    } catch {
      return <pre className="kb-table-fallback-pre">{String(tData)}</pre>;
    }
  };

  const isLessonEditorOpen = modalMode === 'lesson' || editModalItem?.type === 'lesson';
  if (isLessonEditorOpen) {
    const isEditing = editModalItem?.type === 'lesson';
    const currentTitle = isEditing ? editTitle : createTitle;
    const setCurrentTitle = isEditing ? setEditTitle : setCreateTitle;
    const currentContent = isEditing ? editContent : createContent;
    const setCurrentContent = isEditing ? setEditContent : setCreateContent;
    const currentTags = isEditing ? editTags : createTags;
    const setCurrentTags = isEditing ? setEditTags : setCreateTags;
    const currentPinned = isEditing ? editIsPinned : createIsPinned;
    const setCurrentPinned = isEditing ? setEditIsPinned : setCreateIsPinned;
    const currentNextId = isEditing ? editNextLessonId : createNextLessonId;
    const setCurrentNextId = isEditing ? setEditNextLessonId : setCreateNextLessonId;
    const isSaving = isEditing ? editSubmitting : submitting;
    const availableChainTargets = isEditing
      ? chainableItemsInFolder.filter((l) => l.id !== editModalItem.id)
      : chainableItemsInFolder;

    const handleCloseLessonEditor = () => {
      if (isEditing) setEditModalItem(null);
      else setModalMode(null);
    };

    const handleLessonFormSubmit = (e) => {
      if (isEditing) {
        handleSaveEdit(e);
      } else {
        handleCreateItem(e);
      }
    };

    return (
      <form onSubmit={handleLessonFormSubmit} className="kb-fullpage-editor">
        {/* Sticky Full-Page Editor Topbar */}
        <div className="kb-editor-topbar">
          <div className="kb-editor-topbar-left">
            <button
              type="button"
              onClick={handleCloseLessonEditor}
              className="btn btn-ghost btn-sm"
              title="Back to Knowledge Base"
            >
              <ArrowLeft size={16} /> Back
            </button>
            <div className="kb-modal-type-icon kb-modal-type-icon--lesson">
              <BookOpen size={18} color="#3B82F6" />
            </div>
            <div>
              <h2 className="kb-editor-topbar-title">
                {isEditing ? 'Edit Knowledge Lesson' : 'Create Knowledge Lesson'}
              </h2>
              <p className="kb-editor-topbar-sub">
                {currentFolder ? `Folder: ${currentFolder.title}` : 'Root Knowledge Base'} · Word Rich Text Editor
              </p>
            </div>
          </div>

          <div className="kb-editor-topbar-actions">
            <button
              type="button"
              onClick={() => setCurrentPinned((p) => !p)}
              className={`kb-editor-pin-toggle ${currentPinned ? 'is-pinned' : ''}`}
              title="Pin this lesson to top of folder"
            >
              <Pin size={14} fill={currentPinned ? '#F59E0B' : 'none'} />
              <span>{currentPinned ? 'Pinned' : 'Pin Lesson'}</span>
            </button>

            <button
              type="button"
              onClick={handleCloseLessonEditor}
              className="btn btn-ghost btn-sm"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="btn btn-primary btn-sm"
            >
              <Check size={15} />
              <span>{isSaving ? 'Saving...' : isEditing ? 'Save Lesson' : 'Create Lesson'}</span>
            </button>
          </div>
        </div>

        {/* Title, Chain & Tags Strip */}
        <div className="kb-editor-meta-strip">
          <div>
            <label className="kb-editor-field-label">Lesson Title<span className="required-star">*</span></label>
            <input
              type="text"
              required
              value={currentTitle}
              onChange={(e) => setCurrentTitle(e.target.value)}
              className="form-input"
              placeholder="Enter lesson title..."
            />
          </div>

          <div>
            <label className="kb-editor-field-label">Chain to Next Lesson / Folder</label>
            <select
              value={currentNextId}
              onChange={(e) => setCurrentNextId(e.target.value)}
              className="form-input"
            >
              <option value="">(None - Standalone Lesson)</option>
              {availableChainTargets.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} {l.type === 'folder' ? '📁' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="kb-editor-field-label">Tags (comma-separated)</label>
            <input
              type="text"
              value={currentTags}
              onChange={(e) => setCurrentTags(e.target.value)}
              className="form-input"
              placeholder="react, architecture, notes..."
            />
          </div>
        </div>

        {/* Full Word Rich Text Editor */}
        <WordRichTextEditor
          value={currentContent}
          onChange={setCurrentContent}
          placeholder="Write your lesson notes with full formatting, font colors, highlight backgrounds, tables, lists, and callouts..."
        />
      </form>
    );
  }

  return (
    <div className="knowledge-container">
      {/* Banner */}
      <div className="knowledge-banner-card card">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="knowledge-badge-emerald">
              Lessons & Knowledge Management
            </span>
          </div>
          <h1 className="knowledge-banner-title">
            <BookOpen size={22} color="#10B981" /> Knowledge Base & Lessons
          </h1>
          <p className="knowledge-banner-subtitle">
            Explorer folder view, sequential lesson chaining, text notes, and Excel tables.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="knowledge-banner-actions">
          <button
            onClick={() => {
              setModalMode('folder');
              setCreateTitle('');
              setCreateContent('');
              setCreateTags('');
              setCreateIsPinned(false);
            }}
            className="btn btn-ghost knowledge-banner-btn-ghost"
          >
            <Folder size={15} color="#F59E0B" /> New Folder
          </button>
          <button
            onClick={() => {
              setModalMode('lesson');
              setCreateTitle('');
              setCreateContent('');
              setCreateTags('');
              setCreateIsPinned(false);
              setCreateNextLessonId('');
            }}
            className="btn btn-ghost knowledge-banner-btn-ghost"
          >
            <FileText size={15} color="#3B82F6" /> New Lesson
          </button>
          <button
            onClick={() => {
              setModalMode('table');
              setCreateTitle('');
              setCreateContent('');
              setCreateTags('');
              setCreateIsPinned(false);
            }}
            className="btn btn-primary knowledge-banner-btn-primary"
          >
            <TableIcon size={15} /> New Table / Excel
          </button>
        </div>
      </div>

      {/* Navigation Breadcrumbs, View Switcher & Search Bar */}
      <div className="knowledge-nav-bar card">
        {/* Breadcrumb Path */}
        <div className="knowledge-breadcrumb-path">
          <button
            onClick={() => handleNavigateBreadcrumb(-1)}
            className={`knowledge-breadcrumb-root-btn ${
              breadcrumbs.length === 0 ? 'kb-breadcrumb-btn-active' : 'kb-breadcrumb-btn-inactive'
            }`}
          >
            <Layers size={14} /> Root Base
          </button>
          {breadcrumbs.map((b, idx) => (
            <React.Fragment key={b.id}>
              <ChevronRight size={14} color="var(--text-muted)" />
              <button
                onClick={() => handleNavigateBreadcrumb(idx)}
                className={`knowledge-breadcrumb-btn ${
                  idx === breadcrumbs.length - 1 ? 'kb-breadcrumb-btn-active' : 'kb-breadcrumb-btn-inactive'
                }`}
              >
                {b.title}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* View Mode Switcher: PC Grid / Detailed Cards / Chain View */}
        <div className="knowledge-view-switcher">
          <div className="knowledge-view-pill-group">
            <button
              onClick={() => setViewMode('pc-grid')}
              title="PC Desktop & Folder Explorer View"
              className={`knowledge-view-btn ${viewMode === 'pc-grid' ? 'active' : ''}`}
            >
              <LayoutGrid size={13} /> PC Explorer
            </button>
            <button
              onClick={() => setViewMode('cards')}
              title="Detailed Card List View"
              className={`knowledge-view-btn ${viewMode === 'cards' ? 'active' : ''}`}
            >
              <List size={13} /> Cards
            </button>
            <button
              onClick={() => setViewMode('chain')}
              title="Sequential Lesson Chain View"
              className={`knowledge-view-btn ${viewMode === 'chain' ? 'active' : ''}`}
            >
              <GitBranch size={13} /> Chain View
            </button>
            <button
              onClick={() => setViewMode('tree')}
              title="Visual Folder Structure Chart View"
              className={`knowledge-view-btn ${viewMode === 'tree' ? 'active' : ''}`}
            >
              <Layers size={13} /> Chart View
            </button>
          </div>

          {viewMode === 'chain' && (
            <button
              type="button"
              onClick={() => {
                setChainAppendFromId(null);
                setModalMode('lesson');
              }}
              className="btn btn-sm btn-primary shrink-0 kb-new-chain-btn"
              title="Create a new sequential lesson chain"
            >
              <Plus size={13} /> New Lesson Chain
            </button>
          )}

          {/* Sort Position Selector: A-Z, Z-A, By Date, By Time, Default Created (A, B, C) */}
          <div className="knowledge-sort-wrap">
            <div className="knowledge-sort-pill">
              <ArrowUpDown size={13} className="text-secondary" />
              <span className="knowledge-sort-label">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  localStorage.setItem('knowledge_sort_by', e.target.value);
                }}
                className="knowledge-sort-select"
                title="Sort order for files & folders"
              >
                <option value="created-asc">Default (Created Sequence: A, B, C)</option>
                <option value="name-asc">A → Z (Alphabetical)</option>
                <option value="name-desc">Z → A (Alphabetical)</option>
                <option value="date-desc">By Date (Newest First)</option>
                <option value="date-asc">By Date (Oldest First)</option>
                <option value="time-desc">By Time (Latest First)</option>
                <option value="time-asc">By Time (Earliest First)</option>
              </select>
            </div>
          </div>

          {/* Search Box */}
          <div className="knowledge-search-wrap">
            <Search size={14} color="var(--text-muted)" className="knowledge-search-icon" />
            <input
              type="text"
              placeholder="Search knowledge"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="knowledge-search-input"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {activeItem && isTableFullPage ? (
        /* ========================================================================= */
        /* FULLPAGE VIEW: Dedicated, Spacious Full Width Viewer with Back to Folder  */
        /* ========================================================================= */
        <div className="knowledge-fullpage-container card">
          {/* Top Bar: Back Button, Breadcrumbs, & Actions */}
          <div className="knowledge-fullpage-topbar">
            <div className="knowledge-fullpage-nav">
              <button
                type="button"
                onClick={() => {
                  setActiveItem(null);
                  setTableSearchQuery('');
                }}
                className="knowledge-fullpage-back-btn"
                title="Go back to folder view"
              >
                <ArrowLeft size={16} />
                <span>Back to {currentFolder ? currentFolder.title : 'Folder'}</span>
              </button>

              <div className="knowledge-fullpage-breadcrumbs">
                <span
                  onClick={() => {
                    setActiveItem(null);
                    handleNavigateBreadcrumb(-1);
                  }}
                  className="breadcrumb-step link"
                >
                  Knowledge Base
                </span>
                {breadcrumbs.map((b, i) => (
                  <React.Fragment key={b.id || i}>
                    <ChevronRight size={13} className="breadcrumb-chevron" />
                    <span
                      onClick={() => {
                        setActiveItem(null);
                        handleNavigateBreadcrumb(i);
                      }}
                      className="breadcrumb-step link"
                    >
                      {b.title}
                    </span>
                  </React.Fragment>
                ))}
                <ChevronRight size={13} className="breadcrumb-chevron" />
                <span className="breadcrumb-step current">
                  {activeItem.title}
                </span>
              </div>
            </div>

            {/* Action Buttons Right */}
            <div className="knowledge-fullpage-actions">
              {activeItem.type === 'table' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleDownloadExcel(activeItem.title, activeItem.content)}
                    className="btn btn-secondary btn-sm"
                    title="Download table as Microsoft Excel (.xlsx)"
                  >
                    <Download size={14} /> Export Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadCSV(activeItem.title, activeItem.content)}
                    className="btn btn-ghost btn-sm"
                    title="Download table as CSV"
                  >
                    <Download size={14} /> CSV
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsTableFullPage(false)}
                className="btn btn-ghost btn-sm"
                title="Switch to Split View"
              >
                <Minimize2 size={14} /> Split View
              </button>

              <button
                type="button"
                onClick={() => handleTogglePin(activeItem)}
                className={`btn btn-ghost btn-sm kb-pin-btn ${activeItem.isPinned ? 'is-pinned' : ''}`}
                title={activeItem.isPinned ? 'Unpin' : 'Pin to top'}
              >
                <Pin size={14} fill={activeItem.isPinned ? '#F59E0B' : 'none'} />
              </button>

              <button
                type="button"
                onClick={() => handleOpenEditModal(activeItem)}
                className="btn btn-ghost btn-sm text-primary"
                title="Edit item"
              >
                <Edit2 size={14} /> Edit
              </button>

              <button
                type="button"
                onClick={(e) => {
                  handleDeleteItem(activeItem.id, e);
                  setActiveItem(null);
                }}
                className="btn btn-ghost btn-sm text-red-500 hover:text-red-400"
                title="Delete item"
              >
                <Trash2 size={14} /> Delete
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveItem(null);
                  setTableSearchQuery('');
                }}
                className="btn btn-ghost btn-sm"
                title="Close viewer"
              >
                <X size={16} /> Close
              </button>
            </div>
          </div>

          {/* Unified Reading Article Container for Lessons */}
          {activeItem.type === 'lesson' ? (
            <div className={`lesson-reader-shell ${currentChainInfo ? 'has-pathway' : 'standalone'}`}>
              {/* Left Pathway Outline Rail (when part of a lesson sequence) */}
              {currentChainInfo && (
                <aside className="lesson-pathway-rail">
                  <div className="pathway-rail-header">
                    <div className="pathway-rail-title-row">
                      <span className="pathway-badge-chip">
                        <Layers size={11} /> Pathway #{currentChainInfo.chainIndex + 1}
                      </span>
                      <span className="pathway-step-count">
                        {currentChainInfo.stepIndex + 1} / {currentChainInfo.totalSteps}
                      </span>
                    </div>
                    <div className="pathway-progress-track" aria-hidden="true">
                      <div
                        className="pathway-progress-fill"
                        style={{
                          width: `${Math.round(((currentChainInfo.stepIndex + 1) / currentChainInfo.totalSteps) * 100)}%`
                        }}
                      />
                    </div>
                  </div>

                  <nav className="pathway-rail-steps" aria-label="Pathway steps">
                    {currentChainInfo.chain.map((l, sIdx) => {
                      const isCurrent = l.id === activeItem.id;
                      const isPassed = sIdx < currentChainInfo.stepIndex;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          className={`pathway-rail-step ${isCurrent ? 'current' : isPassed ? 'completed' : 'upcoming'}`}
                          onClick={() => setActiveItem(l)}
                          title={`Step ${sIdx + 1}: ${l.title}`}
                        >
                          <span className="rail-step-num">{String(sIdx + 1).padStart(2, '0')}</span>
                          <span className="rail-step-title">{l.title}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {/* Compact Sequence Linker */}
                  <div className="pathway-rail-linker">
                    <label className="rail-linker-label">
                      <Link2 size={11} />
                      <span>Next in sequence</span>
                    </label>
                    <select
                      value={activeItem.nextLessonId || ''}
                      onChange={(e) => handleSetNextLesson(activeItem.id, e.target.value)}
                      className="pathway-rail-select"
                    >
                      <option value="">End of pathway</option>
                      {chainableItemsInFolder
                        .filter((l) => l.id !== activeItem.id)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.title}
                          </option>
                        ))}
                    </select>
                  </div>
                </aside>
              )}

              {/* Centered Editorial Reading Canvas */}
              <article className="lesson-article-canvas">
                <div className="lesson-article-inner">
                  {/* Document Header */}
                  <header className="lesson-article-header">
                    <div className="lesson-article-meta-row">
                      <span className="lesson-type-badge">
                        <BookOpen size={11} /> Lesson
                      </span>
                      {currentChainInfo && (
                        <span className="lesson-meta-chip">
                          Step {currentChainInfo.stepIndex + 1} of {currentChainInfo.totalSteps}
                        </span>
                      )}
                      {currentFolder && (
                        <span className="lesson-meta-chip">
                          <Folder size={11} /> {currentFolder.title}
                        </span>
                      )}
                      {(() => {
                        const plain = stripHtmlToText(activeItem.content || '');
                        const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
                        const readMins = Math.max(1, Math.ceil(words / 200));
                        return (
                          <span className="lesson-meta-chip word-count">
                            <FileText size={11} /> {words} words · {readMins} min read
                          </span>
                        );
                      })()}
                    </div>

                    <h1 className="lesson-article-title">{activeItem.title}</h1>

                    {activeItem.tags && (
                      <div className="lesson-tags-row">
                        {activeItem.tags
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .map((tag, idx) => (
                            <span key={idx} className="lesson-tag-pill">
                              #{tag}
                            </span>
                          ))}
                      </div>
                    )}
                  </header>

                  {/* Document Body Content */}
                  <div className="lesson-article-body">
                    {activeItem.content ? (
                      isHtmlContent(activeItem.content) ? (
                        <div
                          className="lesson-prose-content lesson-rich-html"
                          dangerouslySetInnerHTML={{ __html: sanitizeLessonHtml(activeItem.content) }}
                        />
                      ) : (
                        <div className="lesson-prose-content">
                          {activeItem.content}
                        </div>
                      )
                    ) : (
                      <div className="lesson-empty-content-state">
                        <BookOpen size={28} className="empty-state-icon" />
                        <h4>No lesson content recorded yet</h4>
                        <p>Document concepts, guides, protocols, or study notes for this lesson.</p>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(activeItem)}
                          className="btn btn-primary btn-sm"
                        >
                          <Edit2 size={13} /> Write Lesson Content
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Minimalist Prev / Next Step Cards */}
                  {currentChainInfo ? (
                    <footer className="lesson-nav-cards">
                      {currentChainInfo.prevLesson ? (
                        <button
                          type="button"
                          className="lesson-nav-card prev"
                          onClick={() => setActiveItem(currentChainInfo.prevLesson)}
                        >
                          <span className="nav-card-eyebrow">
                            <ChevronLeft size={13} /> Previous
                          </span>
                          <span className="nav-card-title">{currentChainInfo.prevLesson.title}</span>
                        </button>
                      ) : (
                        <div className="lesson-nav-card placeholder" aria-hidden="true" />
                      )}

                      {currentChainInfo.nextLesson ? (
                        <button
                          type="button"
                          className="lesson-nav-card next"
                          onClick={() => setActiveItem(currentChainInfo.nextLesson)}
                        >
                          <span className="nav-card-eyebrow">
                            Next Milestone <ArrowRight size={13} />
                          </span>
                          <span className="nav-card-title">{currentChainInfo.nextLesson.title}</span>
                        </button>
                      ) : (
                        <div className="lesson-nav-card completed-end">
                          <span className="nav-card-eyebrow">Pathway Complete</span>
                          <span className="nav-card-title">Final Step Reached</span>
                        </div>
                      )}
                    </footer>
                  ) : (
                    <footer className="lesson-standalone-footer">
                      <div className="footer-link-label">
                        <Link2 size={13} />
                        <span>Chain into a pathway:</span>
                      </div>
                      <select
                        value={activeItem.nextLessonId || ''}
                        onChange={(e) => handleSetNextLesson(activeItem.id, e.target.value)}
                        className="pathway-rail-select inline"
                      >
                        <option value="">Standalone lesson (no next step)</option>
                        {chainableItemsInFolder
                          .filter((l) => l.id !== activeItem.id)
                          .map((l) => (
                            <option key={l.id} value={l.id}>
                              Next: {l.title}
                            </option>
                          ))}
                      </select>
                    </footer>
                  )}
                </div>
              </article>
            </div>
          ) : (
            /* Structured Data Table View */
            <div className="knowledge-fullpage-content">
              {renderTableContent(activeItem.content, true)}
            </div>
          )}
        </div>
      ) : (
        /* STANDARD EXPLORER / SPLIT VIEW */
        <div className={`knowledge-main-grid ${activeItem ? 'with-preview' : 'no-preview'}`}>
        <div className="knowledge-left-pane">
          {currentFolder && (
            <button
              onClick={() => handleNavigateBreadcrumb(breadcrumbs.length - 2)}
              className="btn btn-ghost btn-sm knowledge-btn-back"
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}

          {/* Chart View (Full Recursive Folder & Lesson Structure) */}
          {viewMode === 'tree' ? (
            <FolderTreeChart
              items={items}
              currentFolder={currentFolder}
              activeItem={activeItem}
              onSelectFolder={(folder) => handleOpenFolder(folder)}
              onSelectItem={(item) => setActiveItem(item)}
              onCreateInFolder={(folder) => {
                if (folder && (!currentFolder || folder.id !== currentFolder.id)) {
                  handleOpenFolder(folder);
                }
                setModalMode('folder');
              }}
            />
          ) : currentItems.length === 0 ? (
            <div className="knowledge-empty-card card">
              <Folder size={36} color="var(--primary-color)" className="knowledge-empty-icon" />
              <h3 className="knowledge-empty-title">
                Folder is empty
              </h3>
              <p className="knowledge-empty-desc">
                Get started by creating a folder, lesson, or structured table.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setModalMode('folder')}
                >
                  <Plus size={14} /> New Folder
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setModalMode('lesson')}
                >
                  <BookOpen size={14} /> New Lesson
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setModalMode('table')}
                >
                  <TableIcon size={14} /> New Table
                </button>
              </div>
            </div>
          ) : viewMode === 'pc-grid' ? (
            /* ========================================================================= */
            /* VIEW 1: PC EXPLORER TILES (Short icon with filename underneath)           */
            /* ========================================================================= */
            <div className="knowledge-pc-grid">
              {currentItems.map((item) => {
                const isFolder = item.type === 'folder';
                const isTable = item.type === 'table';
                const isLesson = item.type === 'lesson';
                const isSelected = activeItem?.id === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (isFolder) {
                        handleOpenFolder(item);
                      } else {
                        setActiveItem(item);
                      }
                    }}
                    className={`knowledge-pc-tile ${isSelected ? 'is-selected' : ''} ${item.isPinned ? 'is-pinned' : ''} ${menuOpenId === item.id ? 'is-menu-open' : ''}`}
                  >
                    {/* Top-Left: Pin Indicator if pinned */}
                    {item.isPinned && (
                      <div className="knowledge-tile-pin-indicator" title="Pinned to top">
                        <Pin size={11} fill="#F59E0B" color="#F59E0B" />
                      </div>
                    )}

                    {/* Top-Right: 3-Dots Button & Options Dropdown (Pin/Unpin, Edit, Delete) */}
                    <div className="knowledge-tile-menu-wrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`knowledge-tile-more-btn ${menuOpenId === item.id ? 'is-active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === item.id ? null : item.id);
                        }}
                        title="More options"
                      >
                        <MoreVertical size={14} />
                      </button>

                      {menuOpenId === item.id && (
                        <div className="knowledge-tile-menu-dropdown" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="knowledge-menu-item"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(null);
                              handleTogglePin(item, e);
                            }}
                          >
                            <Pin size={13} fill={item.isPinned ? '#F59E0B' : 'none'} color={item.isPinned ? '#F59E0B' : 'currentColor'} />
                            <span>{item.isPinned ? 'Unpin' : 'Pin to top'}</span>
                          </button>

                          <button
                            type="button"
                            className="knowledge-menu-item"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(null);
                              handleOpenEditModal(item);
                            }}
                          >
                            <Edit2 size={13} />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            className="knowledge-menu-item is-delete"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(null);
                              handleDeleteItem(item.id, e);
                            }}
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Icon Container (Folder, Document, Spreadsheet) */}
                    <div className={`knowledge-tile-icon-box ${item.type}`}>
                      {isFolder ? (
                        <Folder size={26} color="#F59E0B" fill="#F59E0B" fillOpacity={0.25} />
                      ) : isTable ? (
                        <TableIcon size={24} color="#10B981" />
                      ) : (
                        <FileText size={24} color="#3B82F6" />
                      )}
                    </div>

                    {/* File / Folder Name Underneath */}
                    <div title={item.title} className="knowledge-tile-name">
                      {item.title}
                    </div>

                    {/* Mini Type Tag */}
                    <span className="knowledge-tile-type-tag">
                      {isFolder ? 'Folder' : isTable ? 'Table' : 'Lesson'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : viewMode === 'chain' ? (
            /* ========================================================================= */
            /* VIEW 2: LESSON CHAIN VIEW (Sequential Curriculum Flow: A ➔ B ➔ C)         */
            /* ========================================================================= */
            <div className={`curriculum-flow-container ${activeItem ? 'has-preview' : ''}`}>
              {chainSequence.length === 0 ? (
                <div className="card kb-chain-empty-card">
                  <div className="kb-chain-empty-icon">
                    <GitBranch size={32} color="#10B981" />
                  </div>
                  <h4 className="kb-chain-empty-title">
                    No Sequential Learning Pathways Yet
                  </h4>
                  <p className="kb-chain-empty-desc">
                    Create your first lesson, then link sequential milestones to build structured curriculums and learning pathways.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setChainAppendFromId(null);
                      setModalMode('lesson');
                    }}
                    className="btn-new-curriculum kb-chain-empty-cta"
                  >
                    <Plus size={15} /> Create First Curriculum Lesson
                  </button>
                </div>
              ) : (
                chainSequence.map((chain, chainIdx) => (
                  <div key={chainIdx} className="kb-v2-pathway-card">
                    {/* Clean Single-Line Pathway Header */}
                    <div className="kb-v2-pathway-head">
                      <div className="kb-pathway-head-left">
                        <span className="curriculum-flow-badge">
                          <Layers size={13} /> Pathway #{chainIdx + 1}
                        </span>
                        <span className="curriculum-steps-badge">
                          {chain.length} {chain.length === 1 ? 'Step' : 'Steps'}
                        </span>
                        <span className="kb-pathway-range-label">
                          {chain[0]?.title} {chain.length > 1 ? `→ ${chain[chain.length - 1]?.title}` : ''}
                        </span>
                      </div>

                      <div className="kb-pathway-head-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm kb-pathway-add-step-btn"
                          onClick={() => {
                            const lastLesson = chain[chain.length - 1];
                            handleOpenCreateModal('lesson', lastLesson ? lastLesson.id : null);
                          }}
                        >
                          <Plus size={13} /> Add Step
                        </button>
                        <button
                          type="button"
                          className="btn-start-curriculum"
                          onClick={() => setActiveItem(chain[0])}
                          title="Start / Read from Step 1"
                        >
                          <Play size={12} fill="currentColor" />
                          <span>Start</span>
                        </button>
                      </div>
                    </div>

                    {/* Clean Vertical Roadmap Stepper Rows (Drag & Drop to Reorder) */}
                    <div className="kb-v2-pathway-list">
                      {chain.map((lesson, idx) => {
                        const isSelected = activeItem?.id === lesson.id;
                        const parsedTags = lesson.tags
                          ? lesson.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 4)
                          : [];
                        const showLineBefore =
                          dragOverChainNode?.chainIdx === chainIdx && dragOverChainNode?.insertIdx === idx;
                        const showLineAfter =
                          idx === chain.length - 1 &&
                          dragOverChainNode?.chainIdx === chainIdx &&
                          dragOverChainNode?.insertIdx === chain.length;

                        return (
                          <div
                            key={lesson.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'move';
                              dragInsertRef.current = null;
                              setDraggedChainNode({ chainIdx, fromIdx: idx });
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (!draggedChainNode || draggedChainNode.chainIdx !== chainIdx) return;
                              const rect = e.currentTarget.getBoundingClientRect();
                              const isUpperHalf = e.clientY < rect.top + rect.height / 2;
                              const insertIdx = isUpperHalf ? idx : idx + 1;
                              if (insertIdx === draggedChainNode.fromIdx || insertIdx === draggedChainNode.fromIdx + 1) {
                                dragInsertRef.current = null;
                                if (dragOverChainNode) setDragOverChainNode(null);
                              } else {
                                dragInsertRef.current = { chainIdx, insertIdx };
                                if (
                                  dragOverChainNode?.chainIdx !== chainIdx ||
                                  dragOverChainNode?.insertIdx !== insertIdx
                                ) {
                                  setDragOverChainNode({ chainIdx, insertIdx });
                                }
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const target = dragInsertRef.current || dragOverChainNode;
                              if (draggedChainNode && draggedChainNode.chainIdx === chainIdx && target) {
                                const { fromIdx } = draggedChainNode;
                                const { insertIdx } = target;
                                const toIdx = fromIdx < insertIdx ? insertIdx - 1 : insertIdx;
                                handleReorderChain(chain, fromIdx, toIdx);
                              }
                              dragInsertRef.current = null;
                              setDraggedChainNode(null);
                              setDragOverChainNode(null);
                            }}
                            onDragEnd={() => {
                              dragInsertRef.current = null;
                              setDraggedChainNode(null);
                              setDragOverChainNode(null);
                            }}
                            className={`kb-v2-step-row kb-v2-step-row-pos ${isSelected ? 'is-selected' : ''} ${
                              draggedChainNode?.chainIdx === chainIdx && draggedChainNode?.fromIdx === idx
                                ? 'is-dragging'
                                : ''
                            }`}
                            onClick={() => {
                              if (lesson.type === 'folder') {
                                handleOpenFolder(lesson);
                              } else {
                                setActiveItem(lesson);
                              }
                            }}
                          >
                            {showLineBefore && (
                              <div className="kb-drag-drop-line kb-drag-drop-line--before" />
                            )}
                            {showLineAfter && (
                              <div className="kb-drag-drop-line kb-drag-drop-line--after" />
                            )}
                            <div className="kb-chain-node-rail">
                              {idx > 0 && <span className="kb-chain-connector kb-chain-connector--top" aria-hidden="true" />}
                              <div className="kb-v2-step-num">{idx + 1}</div>
                              {idx < chain.length - 1 && <span className="kb-chain-connector kb-chain-connector--bottom" aria-hidden="true" />}
                            </div>

                            <div className="kb-step-card-box">
                              <div className="kb-step-row-main">
                                <span className="kb-step-drag-handle" title="Drag to reorder">⋮⋮</span>
                                <div className="kb-step-title-wrap">
                                  <div className="kb-step-title-row">
                                    <span className={`kb-step-type-icon ${lesson.type === 'folder' ? 'is-folder' : lesson.type === 'table' ? 'is-table' : 'is-lesson'}`}>
                                      {lesson.type === 'folder' ? (
                                        <Folder size={13} />
                                      ) : lesson.type === 'table' ? (
                                        <TableIcon size={13} />
                                      ) : (
                                        <FileText size={13} />
                                      )}
                                    </span>
                                    <span className="kb-step-title-text">
                                      {lesson.title}
                                    </span>
                                  </div>
                                  {(lesson.type === 'folder' || lesson.type === 'table' || parsedTags.length > 0) && (
                                    <div className="kb-step-meta-row">
                                      <span className="curriculum-meta-pill">
                                        {lesson.type === 'folder' ? 'Folder' : lesson.type === 'table' ? 'Table' : 'Lesson'}
                                      </span>
                                      {parsedTags.map((tag, tIdx) => (
                                        <span key={tIdx} className="curriculum-meta-pill">
                                          #{tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="curriculum-node-actions" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEditModal(lesson);
                                  }}
                                  className="node-action-btn edit"
                                  title="Edit Lesson"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteItem(lesson.id, e)}
                                  className="node-action-btn delete"
                                  title="Delete Lesson"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      className="kb-v2-pathway-foot-add"
                      onClick={() => {
                        const lastLesson = chain[chain.length - 1];
                        handleOpenCreateModal('lesson', lastLesson ? lastLesson.id : null);
                      }}
                    >
                      <Plus size={13} />
                      <span>Append Step #{chain.length + 1}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            /* ========================================================================= */
            /* VIEW 3: DETAILED CARDS VIEW                                               */
            /* ========================================================================= */
            <div className={`knowledge-cards-list kb-cards-list-grid ${activeItem ? 'has-preview' : ''}`}>
              {currentItems.map((item) => {
                const isFolder = item.type === 'folder';
                const isTable = item.type === 'table';
                const isLesson = item.type === 'lesson';
                const isSelected = activeItem?.id === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (isFolder) {
                        handleOpenFolder(item);
                      } else {
                        setActiveItem(item);
                      }
                    }}
                    className={`knowledge-item-card card ${isSelected ? 'is-selected' : ''} ${item.isPinned ? 'is-pinned' : ''} ${menuOpenId === item.id ? 'is-menu-open' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`knowledge-card-avatar ${
                          isFolder
                            ? 'kb-card-avatar--folder'
                            : isTable
                            ? 'kb-card-avatar--table'
                            : 'kb-card-avatar--lesson'
                        }`}
                      >
                        {isFolder ? <Folder size={18} color="#F59E0B" /> : isTable ? <TableIcon size={18} color="#10B981" /> : <FileText size={18} color="#3B82F6" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-primary truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-secondary mt-0.5">
                          {isFolder ? 'Folder' : isTable ? 'Data Table' : 'Text Lesson'}
                          {item.tags && ` • ${item.tags}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 relative">
                      {item.isPinned && (
                        <span title="Pinned to top" className="text-amber-500">
                          <Pin size={13} fill="#F59E0B" />
                        </span>
                      )}

                      <div className="knowledge-card-menu-wrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`btn-icon p-1 ${menuOpenId === item.id ? 'text-primary' : 'text-secondary'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId(menuOpenId === item.id ? null : item.id);
                          }}
                          title="More options"
                        >
                          <MoreVertical size={14} />
                        </button>

                        {menuOpenId === item.id && (
                          <div className="knowledge-tile-menu-dropdown" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="knowledge-menu-item"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenId(null);
                                handleTogglePin(item, e);
                              }}
                            >
                              <Pin size={13} fill={item.isPinned ? '#F59E0B' : 'none'} color={item.isPinned ? '#F59E0B' : 'currentColor'} />
                              <span>{item.isPinned ? 'Unpin' : 'Pin to top'}</span>
                            </button>

                            <button
                              type="button"
                              className="knowledge-menu-item"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenId(null);
                                handleOpenEditModal(item);
                              }}
                            >
                              <Edit2 size={13} />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              className="knowledge-menu-item is-delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpenId(null);
                                handleDeleteItem(item.id, e);
                              }}
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Item Viewer (Lesson or Table) */}
        {activeItem && (
          <div className="knowledge-preview-pane card">
            <div className="knowledge-preview-header">
              <div>
                <span className={`knowledge-preview-type-badge ${activeItem.type}`}>
                  {activeItem.type === 'table' ? (
                    <>
                      <TableIcon size={12} /> Structured Data Table
                    </>
                  ) : (
                    <>
                      <BookOpen size={12} /> Knowledge Lesson
                    </>
                  )}
                </span>
                <h2 className="m-0 text-base font-extrabold text-primary mt-1">
                  {activeItem.title}
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsTableFullPage(true)}
                  className="btn btn-secondary btn-sm"
                  title="Expand to Full Page"
                >
                  <Maximize2 size={13} /> Full Page
                </button>
                {activeItem.type === 'table' && (
                  <>
                    <button
                      onClick={() => handleDownloadExcel(activeItem.title, activeItem.content)}
                      className="btn btn-secondary btn-sm"
                      title="Export table as Excel (.xlsx) file"
                    >
                      <Download size={14} /> Export Excel
                    </button>
                    <button
                      onClick={() => handleDownloadCSV(activeItem.title, activeItem.content)}
                      className="btn btn-ghost btn-sm"
                      title="Export table as CSV file"
                    >
                      <Download size={14} /> CSV
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleTogglePin(activeItem)}
                  className={`btn btn-ghost btn-sm kb-pin-btn ${activeItem.isPinned ? 'is-pinned' : ''}`}
                  title={activeItem.isPinned ? 'Unpin' : 'Pin to top'}
                >
                  <Pin size={14} fill={activeItem.isPinned ? '#F59E0B' : 'none'} />
                </button>
                <button
                  onClick={() => handleOpenEditModal(activeItem)}
                  className="btn btn-ghost btn-sm text-primary"
                  title="Edit item"
                >
                  <Edit2 size={14} /> Edit
                </button>
                <button
                  onClick={(e) => handleDeleteItem(activeItem.id, e)}
                  className="btn btn-ghost btn-sm text-red-500 hover:text-red-400"
                  title="Delete item"
                >
                  <Trash2 size={14} /> Delete
                </button>
                <button onClick={() => setActiveItem(null)} className="btn btn-ghost btn-sm">
                  Close
                </button>
              </div>
            </div>

            {/* Optional Lesson Chaining Selector */}
            {activeItem.type === 'lesson' && (
              <div className="knowledge-chain-picker">
                <LinkIcon size={14} color="#10B981" />
                <span className="text-xs font-bold text-secondary">
                  Chain to next lesson/folder:
                </span>
                <select
                  value={activeItem.nextLessonId || ''}
                  onChange={(e) => handleSetNextLesson(activeItem.id, e.target.value)}
                  className="form-input text-xs py-1 px-2"
                >
                  <option value="">(None - End of chain)</option>
                  {chainableItemsInFolder
                    .filter((l) => l.id !== activeItem.id)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} {l.type === 'folder' ? '📁' : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Content Display */}
            {activeItem.type === 'table' ? (
              renderTableContent(activeItem.content, false)
            ) : isHtmlContent(activeItem.content) ? (
              <div
                className="knowledge-lesson-notes-content lesson-rich-html"
                dangerouslySetInnerHTML={{ __html: sanitizeLessonHtml(activeItem.content) }}
              />
            ) : (
              <div className="knowledge-lesson-notes-content">
                {activeItem.content || 'No content notes written for this lesson.'}
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Creation Modal */}
      {modalMode && (
        <div
          className="modal-backdrop kb-modal-backdrop"
          onClick={() => setModalMode(null)}
        >
          <div
            className={`modal-card kb-modal-card ${modalMode === 'table' ? 'kb-modal-card--table' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="modal-header">
              <div className="flex items-center gap-2.5">
                <div
                  className={`kb-modal-type-icon ${
                    modalMode === 'folder'
                      ? 'kb-modal-type-icon--folder'
                      : modalMode === 'table'
                      ? 'kb-modal-type-icon--table'
                      : 'kb-modal-type-icon--lesson'
                  }`}
                >
                  {modalMode === 'folder' ? (
                    <Folder size={20} color="#F59E0B" />
                  ) : modalMode === 'table' ? (
                    <TableIcon size={20} color="#10B981" />
                  ) : (
                    <BookOpen size={20} color="#3B82F6" />
                  )}
                </div>
                <div>
                  <h3 className="modal-title text-base font-extrabold m-0">
                    {modalMode === 'folder'
                      ? 'Create New Folder'
                      : modalMode === 'table'
                      ? 'Create Table or Import Excel / CSV'
                      : 'Create Knowledge Lesson'}
                  </h3>
                  <p className="text-xs text-secondary mt-0.5 m-0">
                    {modalMode === 'folder'
                      ? 'Group your related lessons and tables together.'
                      : modalMode === 'table'
                      ? 'Structured data grid with Excel (.xlsx, .xls), CSV import & instant editing.'
                      : 'Document practical guides, SOPs, and learning notes.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="btn-icon"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateItem}>
              <div className="modal-body flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-secondary mb-1">
                    {modalMode === 'folder' ? 'Folder Name' : modalMode === 'table' ? 'Table Name' : 'Lesson Title'}
                    {modalMode !== 'table' && <span className="required-star">*</span>}
                  </label>
                  <input
                    type="text"
                    required={modalMode !== 'table'}
                    placeholder={
                      modalMode === 'folder'
                        ? 'Enter folder name'
                        : modalMode === 'table'
                        ? 'Enter table name'
                        : 'Enter lesson title'
                    }
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    className="form-input"
                  />
                </div>

                {modalMode === 'lesson' && (
                  <div>
                    <label className="block text-xs font-bold text-secondary mb-1">
                      Lesson Content / Notes <span className="required-star">*</span>
                    </label>
                    <textarea
                      rows={7}
                      required
                      placeholder="Enter comprehensive notes, key takeaways, or summary"
                      value={createContent}
                      onChange={(e) => setCreateContent(e.target.value)}
                      className="form-textarea"
                    />
                  </div>
                )}

                {modalMode === 'table' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-border">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-secondary uppercase tracking-wider">
                          Table Columns & Data
                        </label>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          {tableData.rows.length} rows × {tableData.headers.length} cols
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <label
                          className="btn btn-secondary btn-sm kb-table-import-label"
                          title="Import from Excel (.xlsx, .xls) or CSV / TSV"
                        >
                          <Upload size={13} /> Import Excel / CSV
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.tsv,.txt"
                            onChange={handleFileUpload}
                            className="kb-hidden-input"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPasteBox((prev) => !prev)}
                          className={`btn btn-sm kb-table-tool-btn ${showPasteBox ? 'btn-primary' : 'btn-secondary'}`}
                          title="Paste CSV or copied spreadsheet rows"
                        >
                          <Clipboard size={13} /> {showPasteBox ? 'Hide Paste' : 'Paste Data'}
                        </button>
                        <button
                          type="button"
                          onClick={handleAddColumn}
                          className="btn btn-ghost btn-sm kb-table-tool-btn--compact"
                          title="Add column"
                        >
                          <Plus size={12} /> Col
                        </button>
                        <button
                          type="button"
                          onClick={handleAddRow}
                          className="btn btn-ghost btn-sm kb-table-tool-btn--compact"
                          title="Add row"
                        >
                          <Plus size={12} /> Row
                        </button>
                        <button
                          type="button"
                          onClick={handleResetTable}
                          className="btn btn-ghost btn-sm text-secondary kb-table-reset-btn"
                          title="Reset table structure"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    {/* Optional Inline Paste Box */}
                    {showPasteBox && (
                      <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                            <Clipboard size={13} /> Paste Spreadsheet / CSV Data
                          </span>
                          <span className="text-[11px] text-secondary">
                            Tab-separated (Excel / Sheets copy) or Comma-separated (CSV)
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={pasteText}
                          onChange={(e) => setPasteText(e.target.value)}
                          placeholder="Paste rows from Excel, Google Sheets, or CSV"
                          className="form-input text-xs font-mono kb-paste-textarea"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => { setShowPasteBox(false); setPasteText(''); }}
                            className="btn btn-ghost btn-sm text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleApplyPasteText}
                            className="btn btn-primary btn-sm text-xs font-bold"
                          >
                            Parse & Load Into Grid
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Interactive Table Grid */}
                    <div className="knowledge-table-editor-container">
                      <table className="knowledge-table-element">
                        <thead className="knowledge-table-head">
                          <tr>
                            <th className="kb-editor-th-idx">
                              #
                            </th>
                            {tableData.headers.map((h, cIdx) => (
                              <th key={cIdx} className="kb-editor-th">
                                <div className="kb-editor-th-inner">
                                  <input
                                    type="text"
                                    value={h}
                                    onChange={(e) => handleHeaderChange(cIdx, e.target.value)}
                                    className="knowledge-table-header-input"
                                    placeholder={`Column ${cIdx + 1}`}
                                  />
                                  {tableData.headers.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteColumn(cIdx)}
                                      className="btn-icon kb-editor-del-col-btn"
                                      title="Delete column"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </th>
                            ))}
                            <th className="kb-editor-th-actions"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {tableData.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="kb-editor-row">
                              <td className="kb-editor-td-idx">
                                {rIdx + 1}
                              </td>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="kb-editor-td">
                                  <input
                                    type="text"
                                    value={cell}
                                    onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                    className="knowledge-table-cell-input"
                                    placeholder="Enter data"
                                  />
                                </td>
                              ))}
                              <td className="kb-editor-td-actions">
                                {tableData.rows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRow(rIdx)}
                                    className="btn-icon kb-editor-del-row-btn"
                                    title="Delete row"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="btn btn-ghost btn-sm kb-editor-add-row-btn"
                    >
                      <Plus size={13} /> Add Row
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-secondary mb-1">
                    Tags
                  </label>
                  <input
                    type="text"
                    placeholder="Enter tags (comma-separated)"
                    value={createTags}
                    onChange={(e) => setCreateTags(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="checkbox"
                    id="pinCheckbox"
                    checked={createIsPinned}
                    onChange={(e) => setCreateIsPinned(e.target.checked)}
                  />
                  <label htmlFor="pinCheckbox" className="text-xs font-semibold text-primary cursor-pointer">
                    Pin this item to top of folder
                  </label>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setModalMode(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting || (modalMode !== 'table' && !createTitle.trim())}>
                  {submitting ? 'Creating...' : 'Create in DB'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal (Folder, Lesson, or Table) */}
      {editModalItem && (
        <div
          className="modal-backdrop kb-modal-backdrop"
          onClick={() => setEditModalItem(null)}
        >
          <div
            className={`modal-card kb-modal-card ${editModalItem.type === 'table' ? 'kb-modal-card--table' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="modal-header">
              <div className="flex items-center gap-2.5">
                <div
                  className={`kb-modal-type-icon ${
                    editModalItem.type === 'folder'
                      ? 'kb-modal-type-icon--folder'
                      : editModalItem.type === 'table'
                      ? 'kb-modal-type-icon--table'
                      : 'kb-modal-type-icon--lesson'
                  }`}
                >
                  {editModalItem.type === 'folder' ? (
                    <Folder size={20} color="#F59E0B" />
                  ) : editModalItem.type === 'table' ? (
                    <TableIcon size={20} color="#10B981" />
                  ) : (
                    <BookOpen size={20} color="#3B82F6" />
                  )}
                </div>
                <div>
                  <h3 className="modal-title text-base font-extrabold m-0">
                    {editModalItem.type === 'folder'
                      ? 'Edit Folder'
                      : editModalItem.type === 'table'
                      ? 'Edit Data Table (Excel / CSV)'
                      : 'Edit Knowledge Lesson'}
                  </h3>
                  <p className="text-xs text-secondary mt-0.5 m-0">
                    Update title, details, tags, or structure.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditModalItem(null)}
                className="btn-icon"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Edit Form */}
            <form onSubmit={handleSaveEdit}>
              <div className="modal-body flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-secondary mb-1">
                    {editModalItem.type === 'folder'
                      ? 'Folder Name'
                      : editModalItem.type === 'table'
                      ? 'Table Name'
                      : 'Lesson Title'}
                    {editModalItem.type !== 'table' && <span className="required-star">*</span>}
                  </label>
                  <input
                    type="text"
                    required={editModalItem.type !== 'table'}
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="form-input"
                    placeholder="Enter title"
                  />
                </div>

                {editModalItem.type === 'lesson' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-secondary mb-1">
                        Lesson Notes & Content*                       </label>
                      <textarea
                        rows={7}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="form-textarea"
                        placeholder="Enter lesson notes, code samples, takeaways"
                      />
                    </div>

                    {chainableItemsInFolder.filter((l) => l.id !== editModalItem.id).length > 0 && (
                      <div>
                        <label className="block text-xs font-bold text-secondary mb-1">
                          Chain to Next Lesson/Folder
                        </label>
                        <select
                          value={editNextLessonId}
                          onChange={(e) => setEditNextLessonId(e.target.value)}
                          className="form-input"
                        >
                          <option value="">(None - Standalone Lesson)</option>
                          {chainableItemsInFolder
                            .filter((l) => l.id !== editModalItem.id)
                            .map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.title} {l.type === 'folder' ? '📁' : ''}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </>
                )}

                {editModalItem.type === 'table' && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-border">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-secondary uppercase tracking-wider">
                          Table Structure & Data
                        </label>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          {editTableData.rows.length} rows × {editTableData.headers.length} cols
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <label
                          className="btn btn-secondary btn-sm kb-table-import-label"
                          title="Import from Excel (.xlsx, .xls) or CSV / TSV"
                        >
                          <Upload size={13} /> Import Excel / CSV
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.tsv,.txt"
                            onChange={handleEditFileUpload}
                            className="kb-hidden-input"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowEditPasteBox((prev) => !prev)}
                          className={`btn btn-sm kb-table-tool-btn ${showEditPasteBox ? 'btn-primary' : 'btn-secondary'}`}
                          title="Paste CSV or copied spreadsheet rows"
                        >
                          <Clipboard size={13} /> {showEditPasteBox ? 'Hide Paste' : 'Paste Data'}
                        </button>
                        <button
                          type="button"
                          onClick={handleEditAddColumn}
                          className="btn btn-ghost btn-sm kb-table-tool-btn--compact"
                          title="Add column"
                        >
                          <Plus size={12} /> Col
                        </button>
                        <button
                          type="button"
                          onClick={handleEditAddRow}
                          className="btn btn-ghost btn-sm kb-table-tool-btn--compact"
                          title="Add row"
                        >
                          <Plus size={12} /> Row
                        </button>
                      </div>
                    </div>

                    {/* Optional Inline Edit Paste Box */}
                    {showEditPasteBox && (
                      <div className="p-3 rounded-lg border border-primary/30 bg-primary/5 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                            <Clipboard size={13} /> Paste Spreadsheet / CSV Data
                          </span>
                          <span className="text-[11px] text-secondary">
                            Tab or Comma separated rows
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={editPasteText}
                          onChange={(e) => setEditPasteText(e.target.value)}
                          placeholder="Paste rows from Excel, Google Sheets, or CSV"
                          className="form-input text-xs font-mono kb-paste-textarea"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => { setShowEditPasteBox(false); setEditPasteText(''); }}
                            className="btn btn-ghost btn-sm text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleApplyEditPasteText}
                            className="btn btn-primary btn-sm text-xs font-bold"
                          >
                            Parse & Load Into Editor
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Table Editor Grid */}
                    <div className="knowledge-table-editor-container">
                      <table className="knowledge-table-element">
                        <thead className="knowledge-table-head">
                          <tr>
                            <th className="kb-editor-th-idx">
                              #
                            </th>
                            {editTableData.headers.map((h, cIdx) => (
                              <th key={cIdx} className="kb-editor-th">
                                <div className="kb-editor-th-inner">
                                  <input
                                    type="text"
                                    value={h}
                                    onChange={(e) => handleEditHeaderChange(cIdx, e.target.value)}
                                    className="knowledge-table-header-input"
                                    placeholder={`Column ${cIdx + 1}`}
                                  />
                                  {editTableData.headers.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleEditDeleteColumn(cIdx)}
                                      className="btn-icon kb-editor-del-col-btn"
                                      title="Delete column"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </th>
                            ))}
                            <th className="kb-editor-th-actions"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {editTableData.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="kb-editor-row">
                              <td className="kb-editor-td-idx">
                                {rIdx + 1}
                              </td>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="kb-editor-td">
                                  <input
                                    type="text"
                                    value={cell}
                                    onChange={(e) => handleEditCellChange(rIdx, cIdx, e.target.value)}
                                    className="knowledge-table-cell-input"
                                    placeholder="Enter data"
                                  />
                                </td>
                              ))}
                              <td className="kb-editor-td-actions">
                                {editTableData.rows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleEditDeleteRow(rIdx)}
                                    className="btn-icon kb-editor-del-row-btn"
                                    title="Delete row"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <button
                      type="button"
                      onClick={handleEditAddRow}
                      className="btn btn-ghost btn-sm kb-editor-add-row-btn"
                    >
                      <Plus size={13} /> Add Row
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-secondary mb-1">
                    Tags
                  </label>
                  <input
                    type="text"
                    placeholder="Enter tags (comma-separated)"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="checkbox"
                    id="editPinCheckbox"
                    checked={editIsPinned}
                    onChange={(e) => setEditIsPinned(e.target.checked)}
                  />
                  <label htmlFor="editPinCheckbox" className="text-xs font-semibold text-primary cursor-pointer">
                    Pin this item to top of folder
                  </label>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setEditModalItem(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editSubmitting || (editModalItem.type !== 'table' && !editTitle.trim())}>
                  {editSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
export default KnowledgePage;

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Folder,
  BookOpen,
  Table as TableIcon,
  Plus,
  Maximize2,
  Minimize2,
  Layers,
} from 'lucide-react';
import '../../styles/components/tree-chart.css';

export function FolderTreeChart({
  items = [],
  currentFolder = null,
  activeItem = null,
  onSelectFolder,
  onSelectItem,
  onCreateInFolder,
}) {
  const viewportRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });
  const stateRef = useRef({ zoom: 1, pan: { x: 0, y: 0 } });
  stateRef.current = { zoom, pan };

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    handleReset();
  }, [currentFolder?.id, handleReset]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  // Non-passive wheel listener for smooth cursor-anchored zoom without scrolling the page
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const { zoom: oldZoom, pan: oldPan } = stateRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const newZoom = Math.min(2.5, Math.max(0.3, Number((oldZoom * factor).toFixed(3))));
      if (newZoom === oldZoom) return;

      const scaleRatio = newZoom / oldZoom;
      setZoom(newZoom);
      setPan({
        x: mouseX - (mouseX - oldPan.x) * scaleRatio,
        y: mouseY - (mouseY - oldPan.y) * scaleRatio,
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, .kbtree-zoom-controls')) return;
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPan({
      x: dragStartRef.current.panX + (e.clientX - dragStartRef.current.clientX),
      y: dragStartRef.current.panY + (e.clientY - dragStartRef.current.clientY),
    });
  };

  const handleMouseUp = () => {
    if (isDragging) setIsDragging(false);
  };

  // Build lookup map parentId -> children
  const childrenMap = useMemo(() => {
    const map = new Map();
    items.forEach((it) => {
      const key = it.parentId ? String(it.parentId) : 'root';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(it);
    });
    // Sort folders first, then alphabetically
    map.forEach((list) => {
      list.sort((a, b) => {
        if (a.type === 'folder' && b.type !== 'folder') return -1;
        if (a.type !== 'folder' && b.type === 'folder') return 1;
        return String(a.title || '').localeCompare(String(b.title || ''));
      });
    });
    return map;
  }, [items]);

  const rootKey = currentFolder ? String(currentFolder.id) : 'root';
  const rootChildren = childrenMap.get(rootKey) || [];

  const renderNode = (node) => {
    const isFolder = node.type === 'folder';
    const isTable = node.type === 'table';
    const nodeChildren = isFolder ? childrenMap.get(String(node.id)) || [] : [];
    const isSelected = activeItem?.id === node.id;

    return (
      <li key={node.id} className="kbtree-branch">
        <div
          className={`kbtree-card ${
            isFolder ? 'kbtree-card--folder' : isTable ? 'kbtree-card--table' : 'kbtree-card--lesson'
          } ${isSelected ? 'is-selected' : ''}`}
          onClick={() => {
            if (isFolder) onSelectFolder?.(node);
            else onSelectItem?.(node);
          }}
          title={isFolder ? 'Click to open folder' : 'Click to preview'}
        >
          <div className="kbtree-card-top">
            {isFolder ? (
              <Folder size={14} color="#F59E0B" />
            ) : isTable ? (
              <TableIcon size={14} color="#10B981" />
            ) : (
              <BookOpen size={14} color="#3B82F6" />
            )}
            <span
              className={`kbtree-type-tag ${
                isFolder ? 'kbtree-type-tag--folder' : isTable ? 'kbtree-type-tag--table' : 'kbtree-type-tag--lesson'
              }`}
            >
              {isFolder ? 'Folder' : isTable ? 'Table' : 'Lesson'}
            </span>
            {isFolder && (
              <button
                type="button"
                className="kbtree-mini-add"
                onClick={(e) => {
                  e.stopPropagation();
                  onCreateInFolder?.(node);
                }}
                title="Open folder & add item"
              >
                <Plus size={12} />
              </button>
            )}
          </div>

          <div className="kbtree-card-title">{node.title}</div>
          {isFolder && (
            <div className="kbtree-card-meta">
              {nodeChildren.length} {nodeChildren.length === 1 ? 'item' : 'items'}
            </div>
          )}
        </div>

        {nodeChildren.length > 0 && (
          <ul className="kbtree-children">
            {nodeChildren.map((child) => renderNode(child))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div
      ref={viewportRef}
      className={`kbtree-scroll ${isDragging ? 'is-dragging' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="kbtree-zoom-controls">
        <span className="kbtree-zoom-hint">Scroll to zoom · Drag to pan</span>
        <button
          type="button"
          className="kbtree-zoom-btn"
          onClick={() => setZoom((z) => Math.max(0.3, Number((z / 1.15).toFixed(2))))}
          title="Zoom Out"
        >
          −
        </button>
        <span className="kbtree-zoom-pct">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="kbtree-zoom-btn"
          onClick={() => setZoom((z) => Math.min(2.5, Number((z * 1.15).toFixed(2))))}
          title="Zoom In"
        >
          +
        </button>
        <button
          type="button"
          className="kbtree-zoom-btn"
          onClick={handleReset}
          title="Reset Zoom & Position"
        >
          Reset
        </button>
        <button
          type="button"
          className={`kbtree-zoom-btn ${isFullscreen ? 'is-active' : ''}`}
          onClick={() => setIsFullscreen((f) => !f)}
          title={isFullscreen ? 'Exit Full Page (Esc)' : 'Full Page View'}
        >
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          <span>{isFullscreen ? 'Exit' : 'Full Page'}</span>
        </button>
      </div>

      <div
        className="kbtree-root-wrap"
        style={{
          zoom,
          transform: `translate(${Math.round(pan.x / zoom)}px, ${Math.round(pan.y / zoom)}px)`,
        }}
      >
        <div className="kbtree-card kbtree-card--root">
          <div className="kbtree-card-top">
            <Layers size={15} color="#10B981" />
            <span className="kbtree-type-tag kbtree-type-tag--root">
              {currentFolder ? 'CURRENT FOLDER' : 'KNOWLEDGE BASE'}
            </span>
            <button
              type="button"
              className="kbtree-mini-add"
              onClick={(e) => {
                e.stopPropagation();
                onCreateInFolder?.(currentFolder);
              }}
              title="Add Folder"
            >
              <Plus size={12} />
            </button>
          </div>
          <div className="kbtree-card-title">
            {currentFolder ? currentFolder.title : 'All Folders & Lessons'}
          </div>
          <div className="kbtree-card-meta">
            {rootChildren.length} {rootChildren.length === 1 ? 'top-level item' : 'top-level items'}
          </div>
        </div>

        {rootChildren.length > 0 && (
          <ul className="kbtree-children">
            {rootChildren.map((child) => renderNode(child))}
          </ul>
        )}
      </div>
    </div>
  );
}


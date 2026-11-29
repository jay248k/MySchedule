import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';
import '../../styles/components/custom-select.css';

/**
 * CustomSelect - Reusable theme-based searchable dropdown component
 * 
 * Props:
 * - value: currently selected value
 * - onChange: callback(value, selectedOption)
 * - options: array of { value, label, color, icon, badge, description } or array of strings
 * - placeholder: string
 * - searchPlaceholder: string (default "Search options...")
 * - disabled: boolean
 * - icon: ReactNode (optional icon for the select trigger)
 * - className: string
 * - style: object
 * - menuStyle: object
 * - showSearch: boolean (default true)
 * - isClearable: boolean (default false)
 */
export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  disabled = false,
  icon = null,
  className = '',
  style = {},
  menuStyle = {},
  showSearch = true,
  isClearable = false,
  ariaLabel = 'Select option',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  // Normalize options to { value, label, ... }
  const normalizedOptions = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === 'string' || typeof opt === 'number') {
        return { value: opt, label: String(opt) };
      }
      return {
        ...opt,
        value: opt.value !== undefined ? opt.value : opt.id,
        label: opt.label || opt.name || opt.title || String(opt.value || opt.id || ''),
      };
    });
  }, [options]);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    return normalizedOptions.find((opt) => String(opt.value) === String(value)) || null;
  }, [normalizedOptions, value]);

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return normalizedOptions;
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [normalizedOptions, searchQuery]);

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && showSearch && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen, showSearch]);

  const handleSelect = (option) => {
    if (onChange) {
      onChange(option.value, option);
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    if (onChange) {
      onChange('', null);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${className}`}
      style={style}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`custom-select-trigger ${isOpen ? 'custom-select-trigger--open' : ''} ${selectedOption ? 'custom-select-trigger--has-value' : ''} ${disabled ? 'custom-select-trigger--disabled' : ''}`}
      >
        <div className="custom-select-trigger-left">
          {icon && (
            <span className="custom-select-trigger-icon">
              {icon}
            </span>
          )}

          {selectedOption?.color && (
            <span
              className="custom-select-color-dot"
              style={{ background: selectedOption.color }}
            />
          )}

          {selectedOption?.icon && (
            <span className="custom-select-option-icon">
              {selectedOption.icon}
            </span>
          )}

          <span className="custom-select-trigger-label">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <div className="custom-select-trigger-right">
          {isClearable && selectedOption && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              title="Clear selection"
              className="custom-select-clear-btn"
            >
              <X size={12} />
            </span>
          )}

          <ChevronDown
            size={16}
            className={`custom-select-chevron ${isOpen ? 'custom-select-chevron--open' : ''}`}
          />
        </div>
      </button>

      {/* Dropdown Menu Modal / Popover */}
      {isOpen && (
        <div
          role="listbox"
          className="custom-select-menu"
          style={menuStyle}
        >
          {/* Search Bar inside Dropdown */}
          {showSearch && (
            <div className="custom-select-search-wrap">
              <Search
                size={14}
                className="custom-select-search-icon"
              />
              <input
                ref={searchInputRef}
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="custom-select-search-input"
                onClick={(e) => e.stopPropagation()}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="custom-select-search-clear"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {/* Options Scroll List */}
          <div
            ref={listRef}
            className="custom-select-list"
          >
            {filteredOptions.length === 0 ? (
              <div className="custom-select-empty">
                No matching options found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);

                return (
                  <div
                    key={String(opt.value)}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt)}
                    className={`custom-select-option ${isSelected ? 'custom-select-option--selected' : ''}`}
                  >
                    <div className="custom-select-option-left">
                      {opt.color && (
                        <span
                          className="custom-select-option-dot"
                          style={{ background: opt.color }}
                        />
                      )}

                      {opt.icon && (
                        <span className="custom-select-option-icon">
                          {opt.icon}
                        </span>
                      )}

                      <div className="custom-select-option-text">
                        <span className="custom-select-option-label">
                          {opt.label}
                        </span>
                        {opt.description && (
                          <span className="custom-select-option-desc">
                            {opt.description}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="custom-select-option-right">
                      {opt.badge && (
                        <span className="custom-select-option-badge">
                          {opt.badge}
                        </span>
                      )}

                      {isSelected && (
                        <Check size={14} strokeWidth={2.8} color="var(--primary-color, #38BDF8)" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

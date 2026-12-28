import { useState, useMemo, useEffect } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Download, AlertCircle } from 'lucide-react';
import { SearchBar } from './SearchBar';
import { Pagination } from './Pagination';
import { EmptyState } from './EmptyState';
import { LoadingSkeleton } from './LoadingSkeleton';
import { Button } from './Button';

export function DataTable({
  data = [],
  columns = [],
  searchPlaceholder = 'Search records...',
  searchKeys = [],
  searchValue,
  onSearchChange,
  filtersSlot,
  actionsSlot,
  onExport,
  exportLabel = 'Export CSV',
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  bulkActionsSlot,
  loading = false,
  error = null,
  emptyTitle = 'No matching records found',
  emptyDescription = 'Try adjusting your search or active filters.',
  initialPageSize = 10,
  rowKey = 'id',
  showSerialNumber = false,
  onRowClick,
}) {
  const [internalSearch, setInternalSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const query = searchValue !== undefined ? searchValue : internalSearch;
  const setQuery = onSearchChange || setInternalSearch;

  useEffect(() => {
    setCurrentPage(1);
  }, [query, data.length, pageSize]);

  const filteredData = useMemo(() => {
    if (!query || !query.trim() || searchKeys.length === 0) return data;
    const q = query.trim().toLowerCase();
    return data.filter((row) =>
      searchKeys.some((key) => {
        const val = typeof key === 'function' ? key(row) : row[key];
        return String(val ?? '').toLowerCase().includes(q);
      })
    );
  }, [data, query, searchKeys]);

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;
    const col = columns.find((c) => c.key === sortConfig.key);
    const getter = col?.sortAccessor || col?.accessor || ((r) => r[sortConfig.key]);

    return [...filteredData].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortConfig.direction === 'asc' ? av - bv : bv - av;
      }
      const res = String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortConfig.direction === 'asc' ? res : -res;
    });
  }, [filteredData, sortConfig, columns]);

  const totalItems = sortedData.length;
  const startIdx = (currentPage - 1) * pageSize;
  const pageData = sortedData.slice(startIdx, startIdx + pageSize);

  const handleSort = (col) => {
    if (!col.sortable) return;
    setSortConfig((prev) => {
      if (prev.key !== col.key) return { key: col.key, direction: 'asc' };
      if (prev.direction === 'asc') return { key: col.key, direction: 'desc' };
      return { key: null, direction: 'asc' };
    });
  };

  const allPageSelected =
    selectable && pageData.length > 0 && pageData.every((r) => selectedIds.includes(r[rowKey]));

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    if (allPageSelected) {
      const pageKeys = new Set(pageData.map((r) => r[rowKey]));
      onSelectionChange(selectedIds.filter((id) => !pageKeys.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...pageData.map((r) => r[rowKey])]);
      onSelectionChange([...merged]);
    }
  };

  const toggleRow = (id) => {
    if (!onSelectionChange) return;
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((item) => item !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  return (
    <div className="bg-white rounded-[16px] border border-[#E7ECF2] shadow-[0_2px_10px_rgba(11,25,48,0.03)] overflow-hidden">
      {/* Toolbar */}
      {(searchKeys.length > 0 || filtersSlot || actionsSlot || onExport) && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-4 border-b border-[#E7ECF2]">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {searchKeys.length > 0 && (
              <SearchBar
                value={query}
                onChange={setQuery}
                placeholder={searchPlaceholder}
                className="w-full sm:w-64 lg:w-72"
              />
            )}
            {filtersSlot}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectable && selectedIds.length > 0 && bulkActionsSlot && (
              <div className="flex items-center gap-2 bg-[#EAF6FC] px-3 py-1.5 rounded-[10px] mr-1">
                <span className="text-xs font-medium text-[#142B4A]">
                  {selectedIds.length} selected
                </span>
                {bulkActionsSlot}
              </div>
            )}
            {onExport && (
              <Button variant="outline" size="md" icon={Download} onClick={() => onExport(sortedData)}>
                {exportLabel}
              </Button>
            )}
            {actionsSlot}
          </div>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <LoadingSkeleton rows={6} columns={Math.min(columns.length, 6)} />
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
          <div className="h-12 w-12 rounded-[14px] bg-[#FDEEEF] text-[#E56B70] flex items-center justify-center mb-3">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-[15px] font-semibold text-[#172B4D]">Unable to load data</p>
          <p className="text-[13px] text-[#8492A6] mt-1">{error}</p>
        </div>
      ) : pageData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F9FC] border-b border-[#E7ECF2]">
                {selectable && (
                  <th className="w-11 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on page"
                      checked={allPageSelected}
                      onChange={toggleAllOnPage}
                      className="h-4 w-4 rounded border-[#CBD5E1] accent-[#142B4A] cursor-pointer"
                    />
                  </th>
                )}
                {showSerialNumber && (
                  <th className="px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wide text-[#8492A6] whitespace-nowrap">
                    S.No
                  </th>
                )}
                {columns.map((col) => {
                  const isSorted = sortConfig.key === col.key;
                  return (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col)}
                      className={`px-4 py-3.5 text-[12px] font-semibold uppercase tracking-wide text-[#8492A6] whitespace-nowrap ${
                        col.sortable ? 'cursor-pointer hover:text-[#142B4A] select-none' : ''
                      } ${col.headerClassName || ''}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {col.label}
                        {col.sortable && (
                          <span className="text-[#8492A6]">
                            {isSorted ? (
                              sortConfig.direction === 'asc' ? (
                                <ArrowUp className="h-3.5 w-3.5 text-[#142B4A]" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5 text-[#142B4A]" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-55" />
                            )}
                          </span>
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECF2]">
              {pageData.map((row, idx) => {
                const id = row[rowKey] ?? `${startIdx + idx}`;
                const isSelected = selectable && selectedIds.includes(id);
                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick?.(row)}
                    className={`transition-colors duration-150 ${
                      isSelected ? 'bg-[#EAF6FC]/55' : 'hover:bg-[#F7F9FC]/80'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {selectable && (
                      <td
                        className="px-4 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={() => toggleRow(id)}
                          className="h-4 w-4 rounded border-[#CBD5E1] accent-[#142B4A] cursor-pointer"
                        />
                      </td>
                    )}
                    {showSerialNumber && (
                      <td className="px-4 py-3.5 text-[13px] text-[#8492A6] whitespace-nowrap">
                        {startIdx + idx + 1}
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 text-[14px] text-[#172B4D] whitespace-nowrap ${
                          col.className || ''
                        }`}
                      >
                        {col.render
                          ? col.render(row, startIdx + idx)
                          : typeof col.accessor === 'function'
                          ? col.accessor(row)
                          : row[col.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && totalItems > 0 && (
        <Pagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
        />
      )}
    </div>
  );
}

'use client';

import { useMemo, useState, type ReactNode } from 'react';

export type SortDirection = 'asc' | 'desc';

export interface SortState<K extends string = string> {
  key: K;
  direction: SortDirection;
}

export function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function useTableSort<T, K extends string>(
  rows: T[],
  getValue: (row: T, key: K) => unknown,
  initialSort: SortState<NoInfer<K>>,
  pageSizeOptions: number[] = [10, 25, 50],
) {
  const [sort, setSort] = useState<SortState<K>>(initialSort);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizeOptions[0] ?? 10);

  function toggleSort(key: K) {
    setPage(1);
    setSort((prev) =>
      prev.key === key
        ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPage(1);
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const result = compareValues(getValue(a, sort.key), getValue(b, sort.key));
      return sort.direction === 'asc' ? result : -result;
    });
    return copy;
  }, [rows, getValue, sort]);

  const totalItems = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedRows = useMemo(
    () => sortedRows.slice(startIndex, startIndex + pageSize),
    [sortedRows, startIndex, pageSize],
  );

  return {
    sort,
    toggleSort,
    search,
    setSearch: handleSearchChange,
    page: safePage,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalItems,
    totalPages,
    paginatedRows,
    sortedRows,
    pageSizeOptions,
  };
}

interface SortableHeaderProps<K extends string> {
  label: string;
  sortKey: K;
  sort: SortState<K>;
  onToggle: (key: K) => void;
  className?: string;
}

export function SortableHeader<K extends string>({
  label,
  sortKey,
  sort,
  onToggle,
  className = '',
}: SortableHeaderProps<K>) {
  const isActive = sort.key === sortKey;
  const iconClass = !isActive
    ? 'fi-rr-sort text-slate-400'
    : sort.direction === 'asc'
      ? 'fi-rr-sort-amount-up-alt text-[#0f766e]'
      : 'fi-rr-sort-amount-down-alt text-[#0f766e]';

  return (
    <th className={`px-4 py-3 ${className}`}>
      <button
        type="button"
        onClick={() => onToggle(sortKey)}
        className="inline-flex items-center gap-1.5 text-left font-semibold uppercase tracking-wide transition hover:text-slate-900"
      >
        <span>{label}</span>
        <i aria-hidden="true" className={`fi ${iconClass} text-[11px] leading-none`} />
      </button>
    </th>
  );
}

interface TableSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function TableSearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className = 'min-w-[200px] flex-1 sm:max-w-xs',
}: TableSearchInputProps) {
  return (
    <div className={`relative ${className}`}>
      <i
        aria-hidden="true"
        className="fi fi-rr-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs leading-none text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
      />
    </div>
  );
}

export interface TableFilterField {
  label: string;
  control: ReactNode;
  className?: string;
}

interface TableFilterBarProps {
  searchLabel?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  fields?: TableFilterField[];
  hasFilters?: boolean;
  onReset?: () => void;
}

export const FILTER_SELECT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20';

export function TableFilterBar({
  searchLabel = 'Search',
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  fields = [],
  hasFilters = false,
  onReset,
}: TableFilterBarProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <div className="min-w-[220px] flex-[2]">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            {searchLabel}
          </label>
          <TableSearchInput
            value={searchValue}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
            className="w-full"
          />
        </div>

        {fields.map((field) => (
          <div
            key={field.label}
            className={field.className ?? 'min-w-[160px] flex-1'}
          >
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {field.label}
            </label>
            {field.control}
          </div>
        ))}

        {hasFilters && onReset && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 md:w-auto"
            >
              <i
                aria-hidden="true"
                className="fi fi-rr-refresh text-xs leading-none"
              />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions = [10, 25, 50],
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
      <div className="flex items-center gap-3">
        <span>
          Showing <strong className="text-slate-900">{from}</strong>–
          <strong className="text-slate-900">{to}</strong> of{' '}
          <strong className="text-slate-900">{totalItems}</strong>
        </span>
        <label className="flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <i aria-hidden="true" className="fi fi-rr-angle-small-left text-xs leading-none" />
          Prev
        </button>
        <span className="px-2 font-medium text-slate-700">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <i aria-hidden="true" className="fi fi-rr-angle-small-right text-xs leading-none" />
        </button>
      </div>
    </div>
  );
}

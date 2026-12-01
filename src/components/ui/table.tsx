'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'
import {
  Reorderable,
  ReorderableHandle,
  ReorderableItem,
  type ReorderingOptions,
} from './reorderable'

function TableSurface({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="table-surface" className={cn('overflow-hidden rounded-xl border border-border bg-card', className)} {...props} />
}

function Table({ className, reordering, ...props }: React.ComponentProps<'table'> & { reordering?: ReorderingOptions }) {
  const content = (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm leading-5 tracking-ui', className)}
        {...props}
      />
    </div>
  )
  return reordering ? <Reorderable {...reordering}>{content}</Reorderable> : content
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('bg-muted/60 [&_tr]:h-12 [&_tr]:border-b', className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('bg-card [&_tr:last-child]:border-0', className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        'bg-muted/50 border-t font-medium [&>tr]:last:border-b-0',
        className,
      )}
      {...props}
    />
  )
}

function TableRow({
  className,
  reorderId,
  interactive = false,
  onActivate,
  onKeyDown,
  tabIndex,
  ...props
}: React.ComponentProps<'tr'> & {
  reorderId?: string
  interactive?: boolean
  onActivate?: () => void
}) {
  const handleKeyDown: React.KeyboardEventHandler<HTMLTableRowElement> = (event) => {
    onKeyDown?.(event)
    if (
      !interactive ||
      !onActivate ||
      event.defaultPrevented ||
      event.target !== event.currentTarget ||
      (event.key !== 'Enter' && event.key !== ' ')
    ) {
      return
    }
    event.preventDefault()
    onActivate()
  }
  const row = (
    <tr
      data-slot="table-row"
      data-interactive={interactive || undefined}
      tabIndex={interactive ? (tabIndex ?? 0) : tabIndex}
      className={cn(
        'h-table-row border-b border-border-subtle transition-colors hover:bg-muted/40 data-[state=selected]:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        interactive && 'cursor-pointer hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset',
        className,
      )}
      onKeyDown={handleKeyDown}
      {...props}
    />
  )
  return reorderId === undefined ? row : <ReorderableItem id={reorderId}>{row}</ReorderableItem>
}

function TableHead({
  className,
  scope = 'col',
  numeric = false,
  ...props
}: React.ComponentProps<'th'> & { numeric?: boolean }) {
  return (
    <th
      scope={scope}
      data-slot="table-head"
      className={cn(
        'text-muted-foreground h-12 px-table-cell text-left align-middle font-semibold whitespace-nowrap [&:has([role=checkbox])]:pr-0',
        numeric && 'text-right tabular-nums',
        className,
      )}
      {...props}
    />
  )
}

function TableCell({
  className,
  numeric = false,
  interactive = false,
  onClick,
  ...props
}: React.ComponentProps<'td'> & {
  numeric?: boolean
  interactive?: boolean
}) {
  const handleClick: React.MouseEventHandler<HTMLTableCellElement> = (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest(
        'a, button, input, select, textarea, [role="button"], [role="menuitem"]',
      )
    ) {
      return
    }
    onClick?.(event)
  }
  return (
    <td
      data-slot="table-cell"
      data-interactive={interactive || undefined}
      className={cn(
        'px-table-cell py-3 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
        numeric && 'text-right tabular-nums',
        interactive && 'cursor-pointer',
        className,
      )}
      onClick={interactive ? handleClick : onClick}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('text-muted-foreground mt-4 text-sm', className)}
      {...props}
    />
  )
}

function TableEmptyRow({ children, colSpan }: { children: React.ReactNode; colSpan: number }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="h-24 whitespace-normal text-center text-muted-foreground">
        {children}
      </TableCell>
    </TableRow>
  )
}

export {
  TableSurface,
  TableEmptyRow,
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
  ReorderableHandle as TableDragHandle,
}

export type { ReorderingOptions }

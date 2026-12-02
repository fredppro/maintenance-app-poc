import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSurface,
} from "@/components/ui/table";

type ResponsiveTableSkeletonProps = {
  label: string;
  columns: number;
  rows?: number;
};

export function ResponsiveTableSkeleton({
  label,
  columns,
  rows = 5,
}: ResponsiveTableSkeletonProps) {
  const rowIndexes = Array.from({ length: rows }, (_, index) => index);
  const columnIndexes = Array.from({ length: columns }, (_, index) => index);

  return (
    <div role="status" aria-label={label} className="min-w-0">
      <TableSurface>
        <ul
          aria-hidden="true"
          className="flex flex-col divide-y divide-border-subtle @5xl/page:hidden"
        >
          {rowIndexes.map((row) => (
            <li
              key={row}
              className="flex min-w-0 items-center gap-3 px-3 py-3"
            >
              <div className="grid min-w-0 flex-1 gap-2">
                <Skeleton className="h-4 w-2/3 max-w-48" />
                <Skeleton className="h-3 w-1/2 max-w-32" />
              </div>
              <Skeleton className="h-4 w-16 shrink-0" />
            </li>
          ))}
        </ul>
        <div
          aria-hidden="true"
          className="hidden overflow-x-auto @5xl/page:block"
        >
          <Table>
            <TableHeader>
              <TableRow>
                {columnIndexes.map((column) => (
                  <TableHead key={column}>
                    <Skeleton className="h-4 w-24 max-w-full" />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rowIndexes.map((row) => (
                <TableRow key={row}>
                  {columnIndexes.map((column) => (
                    <TableCell key={column}>
                      <Skeleton
                        className={column === 0 ? "h-4 w-36 max-w-full" : "h-4 w-20"}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </TableSurface>
    </div>
  );
}

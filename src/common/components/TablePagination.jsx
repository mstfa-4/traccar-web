import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  MenuItem,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from './LocalizationProvider';
import usePersistedState from '../util/usePersistedState';

// Allowed page sizes for the "نمایش در هر صفحه" selector (requirement #2).
// The default value is 10 and the selection is persisted per user.
export const pageSizeOptions = [10, 20, 30, 40, 50, 100, 200, 300, 400, 500, 1000];

const PAGE_SIZE_KEY = 'tablePageSize';

const useStyles = makeStyles()((theme) => ({
  footerCell: {
    padding: theme.spacing(0.75, 1.5),
  },
  /*
   * ردیف یکپارچه صفحه‌بندی (requirement #1): همه اجزا در یک ردیف قرار می‌گیرند؛
   * در چیدمان راست‌به‌چپ «شماره صفحه‌ها» در سمت راست و «تعداد در هر صفحه» در
   * سمت چپ ردیف نمایش داده می‌شود و خلاصه رکوردها بین آن دو می‌نشیند.
   */
  footerContent: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
  },
  summary: {
    color: theme.palette.text.secondary,
    whiteSpace: 'nowrap',
    fontSize: '0.75rem',
  },
  pageSizeControl: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    whiteSpace: 'nowrap',
    marginInlineStart: 'auto',
  },
  pageSizeLabel: {
    fontSize: '0.75rem',
    color: theme.palette.text.secondary,
  },
  pageSizeSelect: {
    '& .MuiSelect-select': {
      paddingTop: theme.spacing(0.25),
      paddingBottom: theme.spacing(0.25),
      minWidth: 64,
      fontSize: '0.75rem',
    },
  },
  columnRowNumber: {
    width: '1%',
    whiteSpace: 'nowrap',
  },
  rowNumberCell: {
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
}));

// Client-side pagination engine shared by every data table (requirement #2).
// `items` must be the *filtered* list; slicing and page state are handled here.
export const useTablePagination = (
  items,
  { defaultPageSize = 10, storageKey = PAGE_SIZE_KEY } = {},
) => {
  const [storedPageSize, setPageSizeState] = usePersistedState(storageKey, defaultPageSize);
  const [page, setPage] = useState(1);
  const pageSize = Number.isInteger(storedPageSize) && pageSizeOptions.includes(storedPageSize)
    ? storedPageSize
    : defaultPageSize;

  useEffect(() => {
    if (storedPageSize !== pageSize) {
      setPageSizeState(pageSize);
      setPage(1);
    }
  }, [storedPageSize, pageSize, setPageSizeState]);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const setPageSize = (size) => {
    const normalized = pageSizeOptions.includes(Number(size)) ? Number(size) : defaultPageSize;
    setPageSizeState(normalized);
    setPage(1);
  };

  const rowNumber = (index) => (page - 1) * pageSize + index + 1;

  return {
    page,
    setPage,
    pageSize,
    setPageSize,
    pageItems,
    total,
    totalPages,
    rowNumber,
  };
};

// Header cell for the row-number ("ردیف") column (requirement #1).
export const RowNumberHeaderCell = () => {
  const { classes } = useStyles();
  const t = useTranslation();
  return <TableCell className={classes.columnRowNumber}>{t('sharedRowNumber')}</TableCell>;
};

// Body cell rendering the sequential row number of the current page.
export const RowNumberCell = ({ value }) => {
  const { classes } = useStyles();
  return <TableCell className={classes.rowNumberCell}>{value}</TableCell>;
};

// Single footer row with record summary, numbered pages and the per-page
// selector. Exported separately so pages that already own a <TableFooter>
// can embed it as an additional row.
export const PaginationFooterRow = ({
  page,
  totalPages,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  colSpan = 1,
  disabled = false,
}) => {
  const { classes } = useStyles();
  const t = useTranslation();

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const handlePageSizeChange = (event) => {
    onPageSizeChange(Number(event.target.value));
  };

  const summary = (
    <Typography variant="body2" className={classes.summary}>
      {`${t('paginationShowing')} ${from} ${t('paginationTo')} ${to} ${t('paginationOf')} ${total} ${t('paginationRecords')}`}
    </Typography>
  );

  const pager = (
    <Pagination
      count={totalPages}
      page={page}
      onChange={(event, value) => onPageChange(value)}
      size="small"
      color="primary"
      showFirstButton
      showLastButton
      disabled={disabled}
    />
  );

  const pageSizeControl = (
    <Box className={classes.pageSizeControl}>
      <Typography variant="body2" className={classes.pageSizeLabel}>
        {t('displayPerPage')}
      </Typography>
      <Select
        className={classes.pageSizeSelect}
        value={pageSize}
        onChange={handlePageSizeChange}
        size="small"
        disabled={disabled}
      >
        {pageSizeOptions.map((option) => (
          <MenuItem key={option} value={option}>
            {option}
          </MenuItem>
        ))}
      </Select>
    </Box>
  );

  /*
   * تک‌ردیفی (requirement #1): در چیدمان راست‌به‌چپ اولین فرزند در سمت راست
   * ردیف می‌نشیند، بنابراین «صفحه‌بندی» راست و «تعداد در هر صفحه» با فاصله
   * خودکار (margin-inline-start: auto) در سمت چپ ردیف قرار می‌گیرد.
   */
  return (
    <TableRow>
      <TableCell className={classes.footerCell} colSpan={colSpan}>
        <Box className={classes.footerContent}>
          {pager}
          {summary}
          {pageSizeControl}
        </Box>
      </TableCell>
    </TableRow>
  );
};

// Footer bar with record summary, numbered pages and the per-page selector.
export const TablePaginationBar = (props) => (
  <TableFooter>
    <PaginationFooterRow {...props} />
  </TableFooter>
);

// Convenience wrapper that renders a complete paginated table (head + body +
// pagination footer). Used by pages whose tables follow the common layout.
export const PaginatedTable = ({ head, children, pagination }) => (
  <Table>
    <TableHead>{head}</TableHead>
    <TableBody>{children}</TableBody>
    {pagination}
  </Table>
);

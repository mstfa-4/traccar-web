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
    padding: theme.spacing(0.75, 1.25),
  },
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
  },
  pageSizeControl: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    whiteSpace: 'nowrap',
  },
  pageSizeSelect: {
    '& .MuiSelect-select': {
      paddingTop: theme.spacing(0.4),
      paddingBottom: theme.spacing(0.4),
      minWidth: 64,
    },
  },
  /*
   * ردیف یکپارچه صفحه‌بندی سایدبار (requirement #1.1): صفحه‌بندی سمت راست،
   * انتخابگر تعداد در هر صفحه سمت چپ و خلاصه رکوردها در میان آن‌ها؛ همیشه
   * در یک ردیف می‌ماند و در فضای باریک، متن خلاصه کوتاه می‌شود.
   */
  footerInline: {
    flexWrap: 'nowrap',
    fontSize: '0.72rem',
    '& .MuiTypography-root': {
      fontSize: '0.72rem',
    },
    '& .MuiPagination-root': {
      flexShrink: 0,
    },
    '& .MuiPagination-ul': {
      '& .MuiPaginationItem-root': {
        fontSize: '0.72rem',
        minWidth: 26,
        height: 24,
        '&.MuiPaginationItem-ellipsis': {
          height: 24,
        },
      },
    },
  },
  inlineSummary: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    textAlign: 'center',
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
  const [pageSize, setPageSizeState] = usePersistedState(storageKey, defaultPageSize);
  const [page, setPage] = useState(1);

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
    setPageSizeState(size);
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
  inlinePagination = false,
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
      <Typography variant="body2">{t('displayPerPage')}</Typography>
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
   * حالت inlinePagination (سایدبار صفحه اصلی — requirement #1.1): صفحه‌بندی و
   * انتخابگر «تعداد در هر صفحه» در یک ردیف و کنار هم قرار می‌گیرند؛ به دلیل
   * چیدمان راست‌به‌چپ، صفحه‌بندی در سمت راست و انتخابگر تعداد در سمت چپ
   * همان ردیف نمایش داده می‌شود.
   */
  if (inlinePagination) {
    return (
      <TableRow>
        <TableCell className={classes.footerCell} colSpan={colSpan}>
          <Box className={`${classes.footerContent} ${classes.footerInline}`}>
            {pager}
            <Typography variant="body2" className={`${classes.summary} ${classes.inlineSummary}`}>
              {`${t('paginationShowing')} ${from} ${t('paginationTo')} ${to} ${t('paginationOf')} ${total} ${t('paginationRecords')}`}
            </Typography>
            {pageSizeControl}
          </Box>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow>
      <TableCell className={classes.footerCell} colSpan={colSpan}>
        <Box className={classes.footerContent}>
          {summary}
          {pager}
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

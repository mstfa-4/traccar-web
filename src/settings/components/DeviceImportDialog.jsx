import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import { useTranslation } from '../../common/components/LocalizationProvider';
import usePersistedState from '../../common/util/usePersistedState';
import fetchOrThrow from '../../common/util/fetchOrThrow';

/*
 * درون‌ریزی گروهی دستگاه‌ها از فایل اکسل (requirement #3 صفحه دستگاه‌ها).
 *
 * ترتیب الزامی ستون‌های فایل:
 *   A: نام خودرو  → device.name
 *   B: کدینگ      → device.attributes.coding
 *   C: IMEI       → device.uniqueId
 *   D: گروه       → groupId (بر اساس نام گروه؛ در صورت نبود، گروه ساخته می‌شود)
 *   E: تلفن       → device.phone
 *   F: مدل        → device.model
 *   G: تماس       → device.contact
 *
 * اگر IMEI از قبل در سرور موجود باشد، اطلاعات همان دستگاه با مقادیر فایل
 * به‌روزرسانی می‌شود؛ در غیر این صورت دستگاه جدید ساخته می‌شود.
 */

const useStyles = makeStyles()((theme) => ({
  dialogTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
  },
  columnHint: {
    color: theme.palette.text.secondary,
    fontSize: '0.8rem',
    lineHeight: 1.8,
    marginTop: theme.spacing(1),
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    marginTop: theme.spacing(2),
    flexWrap: 'wrap',
  },
  preview: {
    marginTop: theme.spacing(2),
    maxHeight: 320,
    overflow: 'auto',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 8,
  },
  okIcon: {
    color: theme.palette.success.main,
  },
  errorIcon: {
    color: theme.palette.error.main,
  },
  groupIcon: {
    color: theme.palette.info.main,
  },
  summary: {
    marginTop: theme.spacing(1),
    fontWeight: 600,
  },
  valueCell: {
    fontSize: '0.78rem',
    maxWidth: 160,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
}));

const cellText = (cell) => {
  if (cell == null) {
    return '';
  }
  const value = cell.text ?? cell.result ?? cell.value;
  if (value == null) {
    return '';
  }
  // مقادیر عددی اکسل (مثل IMEI به‌صورت علمی) بدون اعشار بازسازی می‌شوند
  if (typeof value === 'object' && value.richText) {
    return value.richText
      .map((part) => part.text)
      .join('')
      .trim();
  }
  if (typeof value === 'object' && value.hyperlink) {
    return String(value.text ?? '').trim();
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  return String(value).trim();
};

const HEADER_KEYS = ['name', 'coding', 'imei', 'group', 'phone', 'model', 'contact'];

const looksLikeHeader = (cells, t) => {
  const names = HEADER_KEYS.map((key) => {
    switch (key) {
      case 'name':
        return [t('deviceImportExcelHeaderName'), t('sharedName'), t('dashboardVehicleName')];
      case 'coding':
        return [t('deviceImportExcelHeaderCoding'), t('deviceCoding')];
      case 'imei':
        return [t('deviceImportExcelHeaderImei'), t('deviceIdentifier')];
      case 'group':
        return [t('deviceImportExcelHeaderGroup'), t('groupParent'), t('deviceGroup')];
      case 'phone':
        return [t('deviceImportExcelHeaderPhone'), t('sharedPhone')];
      case 'model':
        return [t('deviceImportExcelHeaderModel'), t('deviceModel')];
      default:
        return [t('deviceImportExcelHeaderContact'), t('deviceContact')];
    }
  }).flat();
  const first = cells[0] || '';
  return names.some((name) => name && first.includes(name));
};

const DeviceImportDialog = ({ open, onClose, onReload }) => {
  const { classes } = useStyles();
  const t = useTranslation();

  const [firstRowHeader, setFirstRowHeader] = usePersistedState('deviceImportHeaderRow', true);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef();

  useEffect(() => {
    if (!open) {
      setRows([]);
      setFileName('');
      setError('');
      setResult(null);
      setReading(false);
      setImporting(false);
    }
  }, [open]);

  const handleFile = async (file) => {
    if (!file) {
      return;
    }
    setError('');
    setResult(null);
    setRows([]);
    setFileName(file.name);
    setReading(true);
    try {
      const { default: ExcelJS } = await import('exceljs');
      const buffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        setError(t('deviceImportInvalidFile'));
        return;
      }
      const parsed = [];
      worksheet.eachRow((row, rowNumber) => {
        // ستون‌های A تا G به ترتیب درخواست کاربر
        const cells = [];
        for (let column = 1; column <= 7; column += 1) {
          cells.push(cellText(row.getCell(column)));
        }
        parsed.push({ rowNumber, cells });
      });
      const nonEmpty = parsed.filter((row) => row.cells.some((cell) => cell !== ''));
      if (!nonEmpty.length) {
        setError(t('deviceImportNoRows'));
        return;
      }
      const headerDetected = firstRowHeader || looksLikeHeader(nonEmpty[0].cells, t);
      const dataRows = headerDetected ? nonEmpty.slice(1) : nonEmpty;
      if (!dataRows.length) {
        setError(t('deviceImportNoRows'));
        return;
      }
      setRows(
        dataRows.map((row) => ({
          rowNumber: row.rowNumber,
          name: row.cells[0],
          coding: row.cells[1],
          imei: row.cells[2],
          group: row.cells[3],
          phone: row.cells[4],
          model: row.cells[5],
          contact: row.cells[6],
          status: 'ok',
          message: t('deviceImportOk'),
        })),
      );
    } catch (parseError) {
      setError(parseError?.message || t('deviceImportInvalidFile'));
    } finally {
      setReading(false);
    }
  };

  const previewRows = useMemo(() => rows, [rows]);

  const handleImport = async () => {
    setImporting(true);
    setError('');
    try {
      // بارگیری دستگاه‌ها و گروه‌های فعلی برای تشخیص IMEI تکراری و نگاشت گروه
      const [devicesResponse, groupsResponse] = await Promise.all([
        fetchOrThrow('api/devices'),
        fetchOrThrow('api/groups'),
      ]);
      const devices = await devicesResponse.json();
      const groups = await groupsResponse.json();
      const deviceByImei = new Map(devices.map((item) => [item.uniqueId, item]));
      const groupByName = new Map(
        groups.map((group) => [(group.name || '').trim().toLowerCase(), group.id]),
      );

      // IMEI تکراری داخل خود فایل مجاز نیست
      const seenImei = new Set();
      const prepared = previewRows.map((row) => {
        if (!row.imei) {
          return { ...row, status: 'error', message: t('deviceImportMissingImei') };
        }
        if (seenImei.has(row.imei)) {
          return { ...row, status: 'error', message: t('deviceImportDuplicateRow') };
        }
        seenImei.add(row.imei);
        return row;
      });
      setRows(prepared);

      let added = 0;
      let updated = 0;
      let failed = 0;
      const results = [];

      for (const row of prepared) {
        if (row.status === 'error') {
          failed += 1;
          results.push(row);

          continue;
        }
        try {
          let groupId;
          if (row.group) {
            const key = row.group.trim().toLowerCase();
            groupId = groupByName.get(key);
            if (!groupId) {
              // گروه تازه در سرور ساخته می‌شود تا ایمپورت گروه‌بندی را حفظ کند
              const createResponse = await fetchOrThrow('api/groups', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: row.group.trim() }),
              });
              const created = await createResponse.json();
              groupId = created.id;
              groupByName.set(key, groupId);
              row.createdGroup = true;
            }
          }
          const payload = {
            name: row.name || row.imei,
            uniqueId: row.imei,
            phone: row.phone || '',
            model: row.model || '',
            contact: row.contact || '',
            attributes: { coding: row.coding || '' },
            ...(groupId ? { groupId } : {}),
          };
          const existing = deviceByImei.get(row.imei);
          const method = existing ? 'PUT' : 'POST';
          const url = existing ? `api/devices/${existing.id}` : 'api/devices';
          const response = await fetchOrThrow(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const saved = await response.json();
          if (saved?.id) {
            deviceByImei.set(row.imei, saved);
          }
          if (existing) {
            updated += 1;
            row.status = 'ok';
            row.message = t('sharedEdit');
          } else {
            added += 1;
            row.status = 'ok';
            row.message = t('sharedAdd');
          }
        } catch (rowError) {
          failed += 1;
          row.status = 'error';
          row.message = rowError?.message || t('sharedError');
        }
        results.push(row);
      }
      setRows(results);
      setResult({ added, updated, failed });
      onReload?.();
    } catch (importError) {
      setError(importError?.message || t('sharedError'));
    } finally {
      setImporting(false);
    }
  };

  const createdGroups = previewRows.filter((row) => row.createdGroup).length;

  return (
    <Dialog open={open} onClose={importing ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle className={classes.dialogTitle}>
        <UploadFileIcon color="primary" />
        <Box sx={{ flex: 1 }}>
          {t('deviceImportTitle')}
          <Typography className={classes.columnHint}>{t('deviceImportColumnHint')}</Typography>
          <Typography className={classes.columnHint}>{t('deviceImportUpdateHint')}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={importing}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Box className={classes.actions}>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<UploadFileIcon />}
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            {fileName || t('deviceImportSelectFile')}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            style={{ display: 'none' }}
            onChange={(event) => {
              handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={firstRowHeader}
                onChange={(event) => {
                  setFirstRowHeader(event.target.checked);
                  if (fileName) {
                    setRows([]);
                    setFileName('');
                  }
                }}
              />
            }
            label={t('deviceImportFirstRowHeader')}
          />
        </Box>
        {reading && <Typography sx={{ mt: 1 }}>{t('deviceImportReading')}</Typography>}
        {error && (
          <Typography color="error" className={classes.summary}>
            {error}
          </Typography>
        )}
        {previewRows.length > 0 && (
          <>
            <Typography className={classes.summary}>{t('deviceImportPreview')}</Typography>
            <div className={classes.preview}>
              <TableContainer>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('deviceImportRow')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderName')}</TableCell>
                      <TableCell>{t('deviceCoding')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderImei')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderGroup')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderPhone')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderModel')}</TableCell>
                      <TableCell>{t('deviceImportExcelHeaderContact')}</TableCell>
                      <TableCell>{t('deviceImportStatus')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {previewRows.map((row) => (
                      <TableRow key={row.rowNumber}>
                        <TableCell className={classes.valueCell}>{row.rowNumber}</TableCell>
                        <TableCell className={classes.valueCell}>{row.name}</TableCell>
                        <TableCell className={classes.valueCell}>{row.coding}</TableCell>
                        <TableCell className={classes.valueCell}>{row.imei}</TableCell>
                        <TableCell className={classes.valueCell}>{row.group}</TableCell>
                        <TableCell className={classes.valueCell}>{row.phone}</TableCell>
                        <TableCell className={classes.valueCell}>{row.model}</TableCell>
                        <TableCell className={classes.valueCell}>{row.contact}</TableCell>
                        <TableCell>
                          <Tooltip title={row.message || ''}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              {row.status === 'error' ? (
                                <ErrorIcon fontSize="small" className={classes.errorIcon} />
                              ) : (
                                <CheckCircleIcon fontSize="small" className={classes.okIcon} />
                              )}
                              {row.createdGroup && (
                                <GroupAddIcon fontSize="small" className={classes.groupIcon} />
                              )}
                            </span>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
            {result && (
              <Typography className={classes.summary}>
                {t('deviceImportResultSummary')
                  .replace('{added}', String(result.added))
                  .replace('{updated}', String(result.updated))
                  .replace('{failed}', String(result.failed))}
                {createdGroups > 0 ? ` — ${t('deviceImportCreatedGroups')}: ${createdGroups}` : ''}
              </Typography>
            )}
            <Box className={classes.actions}>
              <Button variant="outlined" onClick={onClose} disabled={importing}>
                {t('sharedClose')}
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={handleImport}
                disabled={importing || reading || !previewRows.length}
              >
                {importing ? t('deviceImportImporting') : t('deviceImportStart')}
              </Button>
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default DeviceImportDialog;

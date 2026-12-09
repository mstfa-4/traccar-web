import { Button } from '@mui/material';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useUiPermission } from '../../common/util/uiPermissions';

const ReportExportButton = ({ onClick, disabled = false, format = 'Excel', variant = 'contained' }) => {
  const t = useTranslation();
  const canExport = useUiPermission('report.export', 'actions');

  return (
    <Button
      variant={variant}
      color="primary"
      size="small"
      startIcon={<FileDownloadIcon />}
      onClick={onClick}
      disabled={!canExport || disabled}
      sx={{ whiteSpace: 'nowrap', minHeight: 40 }}
    >
      {t('reportExport')} ({format})
    </Button>
  );
};

export default ReportExportButton;

import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';
import BaseFab from '../../common/components/BaseFab';
import { useRestriction } from '../../common/util/permissions';
import { useUiPermission } from '../../common/util/uiPermissions';

const AddFab = ({ editPath, disabled, permission = 'device.create' }) => {
  const navigate = useNavigate();

  const readonly = useRestriction('readonly');
  const allowed = useUiPermission(permission, 'actions');

  if (!readonly && !disabled && allowed) {
    return (
      <BaseFab onClick={() => navigate(editPath)}>
        <AddIcon />
      </BaseFab>
    );
  }
  return '';
};

export default AddFab;

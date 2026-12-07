import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';
import BaseFab from '../../common/components/BaseFab';
import { useRestriction } from '../../common/util/permissions';
import { uiResourceKey, useUiActionAllowed } from '../../common/util/uiPermissions';

const AddFab = ({ editPath, disabled }) => {
  const navigate = useNavigate();

  const readonly = useRestriction('readonly');
  const resource = uiResourceKey(editPath);
  const allowed = useUiActionAllowed(resource ? `${resource}.create` : null);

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

import { useState } from 'react';
import { useSelector } from 'react-redux';

import {
  Typography,
  Container,
  Paper,
  AppBar,
  Toolbar,
  IconButton,
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useNavigate, useParams } from 'react-router-dom';
import { useAsyncTask } from '../reactHelper';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  content: {
    overflow: 'auto',
    paddingTop: theme.spacing(2),
    paddingBottom: theme.spacing(2),
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
  },
}));

const NetworkPage = () => {
  const { classes } = useStyles();
  const navigate = useNavigate();

  const { positionId } = useParams();

  const [item, setItem] = useState({});

  const cellTowers = item.network?.cellTowers || [];
  const wifiAccessPoints = item.network?.wifiAccessPoints || [];

  const cellPagination = useTablePagination(cellTowers);
  const wifiPagination = useTablePagination(wifiAccessPoints);

  useAsyncTask(
    async ({ signal }) => {
      if (positionId) {
        const response = await fetchOrThrow(`api/positions?id=${positionId}`, { signal });
        const positions = await response.json();
        if (positions.length > 0) {
          setItem(positions[0]);
        }
      }
    },
    [positionId],
  );

  const deviceName = useSelector((state) => {
    if (item) {
      const device = state.devices.items[item.deviceId];
      if (device) {
        return device.name;
      }
    }
    return null;
  });

  return (
    <div className={classes.root}>
      <AppBar position="sticky" color="inherit">
        <Toolbar>
          <IconButton color="inherit" edge="start" sx={{ mr: 2 }} onClick={() => navigate(-1)}>
            <BackIcon />
          </IconButton>
          <Typography variant="h6">{deviceName}</Typography>
        </Toolbar>
      </AppBar>
      <div className={classes.content}>
        <Container maxWidth="sm">
          <Paper>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <RowNumberHeaderCell />
                    <TableCell>MCC</TableCell>
                    <TableCell>MNC</TableCell>
                    <TableCell>LAC</TableCell>
                    <TableCell>CID</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cellPagination.pageItems.map((cell, index) => (
                    <TableRow key={cell.cellId}>
                      <RowNumberCell value={cellPagination.rowNumber(index)} />
                      <TableCell>{cell.mobileCountryCode}</TableCell>
                      <TableCell>{cell.mobileNetworkCode}</TableCell>
                      <TableCell>{cell.locationAreaCode}</TableCell>
                      <TableCell>{cell.cellId}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TablePaginationBar
                  page={cellPagination.page}
                  totalPages={cellPagination.totalPages}
                  pageSize={cellPagination.pageSize}
                  total={cellPagination.total}
                  onPageChange={cellPagination.setPage}
                  onPageSizeChange={cellPagination.setPageSize}
                  colSpan={5}
                />
              </Table>
            </TableContainer>
          </Paper>
        </Container>
        <Container maxWidth="sm">
          <Paper>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <RowNumberHeaderCell />
                    <TableCell>MAC</TableCell>
                    <TableCell>RSSI</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {wifiPagination.pageItems.map((wifi, index) => (
                    <TableRow key={wifi.macAddress}>
                      <RowNumberCell value={wifiPagination.rowNumber(index)} />
                      <TableCell>{wifi.macAddress}</TableCell>
                      <TableCell>{wifi.signalStrength}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TablePaginationBar
                  page={wifiPagination.page}
                  totalPages={wifiPagination.totalPages}
                  pageSize={wifiPagination.pageSize}
                  total={wifiPagination.total}
                  onPageChange={wifiPagination.setPage}
                  onPageSizeChange={wifiPagination.setPageSize}
                  colSpan={3}
                />
              </Table>
            </TableContainer>
          </Paper>
        </Container>
      </div>
    </div>
  );
};

export default NetworkPage;

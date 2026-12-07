import { useState, useEffect, useRef, useCallback } from 'react';
import { IconButton, Paper, Slider, Toolbar, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import TuneIcon from '@mui/icons-material/Tune';
import DownloadIcon from '@mui/icons-material/Download';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import FastForwardIcon from '@mui/icons-material/FastForward';
import FastRewindIcon from '@mui/icons-material/FastRewind';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import MapView from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import MapRoutePoints from '../map/MapRoutePoints';
import MapPositionMarkers from '../map/MapPositionMarkers';
import { formatTime } from '../common/util/formatter';
import ReportFilter from '../reports/components/ReportFilter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useUiActionAllowed, useUiSectionAllowed } from '../common/util/uiPermissions';
import { useCatchCallback } from '../reactHelper';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import StatusCard from '../common/components/StatusCard';
import MapScale from '../map/MapScale';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';
import MapOverlay from '../map/overlay/MapOverlay';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    zIndex: 3,
    left: 0,
    top: 0,
    margin: theme.spacing(1.5),
    width: theme.dimensions.drawerWidthDesktop,
    [theme.breakpoints.down('md')]: {
      width: '100%',
      margin: 0,
    },
  },
  title: {
    flexGrow: 1,
  },
  slider: {
    width: '100%',
  },
  /* برچسب بالای اسلایدرها (تایم لاین و سرعت پخش)؛ هم‌تراز با مقدار کنارشان */
  sliderLabel: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  speedRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing(2),
  },
  controls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing(1),
  },
  formControlLabel: {
    height: '100%',
    width: '100%',
    paddingRight: theme.spacing(1),
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(2),
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(1),
    },
    [theme.breakpoints.up('md')]: {
      marginTop: theme.spacing(1),
    },
  },
}));

// نشانگرهای اسلایدر سرعت پخش: مقادیر ۱ تا ۱۰۰ (هر عدد یک نشان)
const speedMarks = Array.from({ length: 100 }, (_, i) => ({ value: i + 1 }));

const ReplayPage = () => {
  const t = useTranslation();
  const canExportReplay = useUiActionAllowed('reports.export');
  const showReplayTimeline = useUiSectionAllowed('replay.timeline');
  const showReplayControls = useUiSectionAllowed('replay.controls');
  const { classes } = useStyles();
  const navigate = useNavigate();
  const timerRef = useRef();

  const [searchParams] = useSearchParams();

  const defaultDeviceId = useSelector((state) => state.devices.selectedId);

  const [positions, setPositions] = useState([]);
  const [index, setIndex] = useState(0);
  const [selectedDeviceId, setSelectedDeviceId] = useState(defaultDeviceId);
  const [showCard, setShowCard] = useState(false);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const [playing, setPlaying] = useState(false);
  /*
   * سرعت پخش (requirement #3): ضریب سرعت بازپخش؛ مقدار ۱ سرعت پیش‌فرض و فعلی
   * است و با افزایش آن تا ۱۰۰ فاصله‌ی زمانی بین هر موقعیت کاهش می‌یابد و پخش
   * سریع‌تر می‌شود. اسلایدر آن همانند اسلایدر تایم‌لاین ساخته شده است.
   */
  const [speed, setSpeed] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const loaded = Boolean(from && to && !loading && positions.length);

  const deviceName = useSelector((state) => {
    if (selectedDeviceId) {
      const device = state.devices.items[selectedDeviceId];
      if (device) {
        return device.name;
      }
    }
    return null;
  });

  useEffect(() => {
    if (!from && !to) {
      setPositions([]);
    }
  }, [from, to, setPositions]);

  useEffect(() => {
    if (playing && positions.length > 0) {
      // بازه‌ی پایه ۵۰۰ میلی‌ثانیه است؛ ضریب سرعت آن را کوتاه می‌کند (۵۰۰ ÷ سرعت)
      timerRef.current = setInterval(() => {
        setIndex((index) => index + 1);
      }, 500 / speed);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [playing, positions, speed]);

  useEffect(() => {
    if (index >= positions.length - 1) {
      clearInterval(timerRef.current);
      setPlaying(false);
    }
  }, [index, positions]);

  const onPointClick = useCallback(
    (_, index) => {
      setIndex(index);
    },
    [setIndex],
  );

  const onMarkerClick = useCallback(
    (positionId) => {
      setShowCard(!!positionId);
    },
    [setShowCard],
  );

  const onShow = useCatchCallback(
    async ({ deviceIds, from, to }) => {
      const deviceId = deviceIds.find(() => true);
      setLoading(true);
      setSelectedDeviceId(deviceId);
      const query = new URLSearchParams({ deviceId, from, to, reportType: 'replay' });
      try {
        const response = await fetchOrThrow(`api/positions?${query.toString()}`);
        setIndex(0);
        const positions = await response.json();
        setPositions(positions);
        if (!positions.length) {
          throw Error(t('sharedNoData'));
        }
        setFilterOpen(false);
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  const handleDownload = () => {
    const query = new URLSearchParams({
      deviceId: selectedDeviceId,
      from,
      to,
      reportType: 'replay',
    });
    window.location.assign(`api/positions/kml?${query.toString()}`);
  };

  return (
    <div className={classes.root}>
      <MapView>
        <MapOverlay />
        <MapGeofence />
        <MapRoutePath positions={positions} />
        <MapRoutePoints positions={positions} onClick={onPointClick} showSpeedControl />
        {index < positions.length && (
          <MapPositionMarkers
            positions={[positions[index]]}
            onMarkerClick={onMarkerClick}
            titleField="fixTime"
            replayStatus
          />
        )}
      </MapView>
      <MapScale />
      <MapCamera positions={positions} />
      <div className={classes.sidebar}>
        <Paper elevation={3} square>
          <Toolbar>
            <IconButton edge="start" sx={{ mr: 2 }} onClick={() => navigate(-1)}>
              <BackIcon />
            </IconButton>
            <Typography variant="h6" className={classes.title}>
              {t('reportReplay')}
            </Typography>
            {loaded && (
              <>
                {canExportReplay && (
                  <IconButton onClick={handleDownload}>
                    <DownloadIcon />
                  </IconButton>
                )}
                <IconButton edge="end" onClick={() => setFilterOpen((open) => !open)}>
                  <TuneIcon />
                </IconButton>
              </>
            )}
          </Toolbar>
        </Paper>
        <Paper className={classes.content} square>
          {loaded && !filterOpen && (
            <>
              <Typography variant="subtitle1" align="center">
                {deviceName}
              </Typography>
              {/*
               * برچسب «تایم لاین» بالای اسلایدر تایم‌لاین نمایش داده می‌شود تا
               * کاربرد اسلایدر مشخص باشد؛ ترتیب فیلدها: برچسب تایم لاین →
               * اسلایدر تایم‌لاین → برچسب و اسلایدر سرعت پخش → دکمه‌های پلی.
               */}
              {showReplayTimeline && (
                <>
                  <div className={classes.sliderLabel}>
                    <Typography variant="caption">{t('reportTimeline')}</Typography>
                  </div>
                  <Slider
                    className={classes.slider}
                    max={positions.length - 1}
                    step={null}
                    marks={positions.map((_, index) => ({ value: index }))}
                    value={index}
                    onChange={(_, nextIndex) => setIndex(nextIndex)}
                  />
                </>
              )}
              {/*
               * سرعت پخش بلافاصله زیر اسلایدر تایم‌لاین و بالای دکمه‌های پلی
               * قرار گرفته است: برچسب «سرعت پخش» با مقدار انتخابی سمت دیگر ردیف
               * و زیر آن اسلایدر ۱ تا ۱۰۰ (مقدار ۱ = سرعت عادی، ۱۰۰ = سریع‌ترین).
               */}
              {showReplayControls && (
                <>
                  <div className={classes.speedRow}>
                    <Typography variant="caption">{t('reportPlaybackSpeed')}</Typography>
                    <Typography variant="caption">{speed}</Typography>
                  </div>
                  <Slider
                    className={classes.slider}
                    min={1}
                    max={100}
                    step={null}
                    marks={speedMarks}
                    valueLabelDisplay="auto"
                    value={speed}
                    onChange={(_, value) => setSpeed(value)}
                  />
                  <div className={classes.controls}>
                    <Typography variant="caption">{`${index + 1}/${positions.length}`}</Typography>
                    <IconButton
                      onClick={() => setIndex((index) => index - 1)}
                      disabled={playing || index <= 0}
                    >
                      <FastRewindIcon />
                    </IconButton>
                    <IconButton
                      onClick={() => setPlaying(!playing)}
                      disabled={index >= positions.length - 1}
                    >
                      {playing ? <PauseIcon /> : <PlayArrowIcon />}
                    </IconButton>
                    <IconButton
                      onClick={() => setIndex((index) => index + 1)}
                      disabled={playing || index >= positions.length - 1}
                    >
                      <FastForwardIcon />
                    </IconButton>
                    <Typography variant="caption">
                      {formatTime(positions[index].fixTime, 'seconds')}
                    </Typography>
                  </div>
                </>
              )}
            </>
          )}
          <div style={{ display: loaded && !filterOpen ? 'none' : 'block' }}>
            <ReportFilter onShow={onShow} deviceType="single" loading={loading} />
          </div>
        </Paper>
      </div>
      {showCard && index < positions.length && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={positions[index]}
          onClose={() => setShowCard(false)}
          disableActions
        />
      )}
    </div>
  );
};

export default ReplayPage;

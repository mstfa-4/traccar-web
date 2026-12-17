import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Radio,
  RadioGroup,
  Slider,
  Toolbar,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import TuneIcon from '@mui/icons-material/Tune';
import DownloadIcon from '@mui/icons-material/Download';
import VideoFileIcon from '@mui/icons-material/VideoFile';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import FastForwardIcon from '@mui/icons-material/FastForward';
import FastRewindIcon from '@mui/icons-material/FastRewind';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import MapView, { map, useMapReady } from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import MapRoutePoints from '../map/MapRoutePoints';
import MapPositionMarkers from '../map/MapPositionMarkers';
import { formatDeviceTime } from '../common/util/formatter';
import ReportFilter, { toServerRange } from '../reports/components/ReportFilter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useCatchCallback } from '../reactHelper';
import { saveAs } from 'file-saver';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import StatusCard from '../common/components/StatusCard';
import MapScale from '../map/MapScale';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';
import MapOverlay from '../map/overlay/MapOverlay';

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'relative',
    width: '100%',
    height: '100dvh',
    minHeight: 0,
    overflow: 'hidden',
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

const VIDEO_QUALITIES = {
  '480p': { width: 854, height: 480, bitrate: 2_500_000 },
  '720p': { width: 1280, height: 720, bitrate: 5_000_000 },
  '1080p': { width: 1920, height: 1080, bitrate: 8_000_000 },
};

const ReplayPage = () => {
  const t = useTranslation();
  const theme = useTheme();
  /*
   * پس‌زمینه ویدئوی خروجی از تم فعال کاربر گرفته می‌شود (در تم تیره،
   * حاشیه‌های ویدئو تیره می‌شود).
   */
  const videoBackground = theme.palette.background.default;
  const { classes } = useStyles();
  const navigate = useNavigate();
  const timerRef = useRef();
  const recordingControlRef = useRef({});
  const mapReady = useMapReady();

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
  const [recording, setRecording] = useState(false);
  const [recordingQuality, setRecordingQuality] = useState('480p');
  const [qualityDialogOpen, setQualityDialogOpen] = useState(false);
  const [exportQuality, setExportQuality] = useState('480p');
  const [exportRange, setExportRange] = useState([0, 0]);
  const [exportError, setExportError] = useState('');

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
    setExportRange([0, Math.max(positions.length - 1, 0)]);
  }, [positions]);

  useEffect(() => {
    if (playing && positions.length > 0) {
      // بازه‌ی پایه ۵۰۰ میلی‌ثانیه است؛ ضریب سرعت آن را کوتاه می‌کند (۵۰۰ ÷ سرعت)
      timerRef.current = setInterval(() => {
        setIndex((current) => Math.min(current + 1, positions.length - 1));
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

  const handleStopRecording = () => recordingControlRef.current.stop?.();

  const handleCancelRecording = () => recordingControlRef.current.cancel?.();

  const handleExportMp4 = useCatchCallback(
    async (quality) => {
      setExportError('');
      if (!mapReady || !positions.length || !selectedDeviceId) {
        setExportError('ابتدا مسیر بازپخش را بارگذاری کنید.');
        return;
      }

      if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
        setExportError('مرورگر فعلی API ضبط ویدئو را پشتیبانی نمی‌کند.');
        return;
      }
      const mimeType = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) {
        setExportError(
          'مرورگر فعلی ضبط MP4 با کدک H.264 را پشتیبانی نمی‌کند. از مرورگر سازگار با ضبط MP4 استفاده کنید.',
        );
        return;
      }

      const selectedQuality = VIDEO_QUALITIES[quality] ? quality : '480p';
      const qualitySettings = VIDEO_QUALITIES[selectedQuality];
      const source = map.getCanvas();
      if (!source || !source.width || !source.height) {
        setExportError('بوم نقشه هنوز آماده ضبط نیست؛ چند لحظه بعد دوباره تلاش کنید.');
        return;
      }

      const startIndex = Math.max(0, Math.min(Number(exportRange[0]) || 0, positions.length - 1));
      const endIndex = Math.max(
        startIndex,
        Math.min(Number(exportRange[1]) || 0, positions.length - 1),
      );

      setPlaying(false);
      setFilterOpen(false);
      setIndex(startIndex);

      const canvas = document.createElement('canvas');
      canvas.width = qualitySettings.width;
      canvas.height = qualitySettings.height;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) {
        setExportError('ساخت تصویر خروجی ویدئو ناموفق بود.');
        return;
      }
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';

      if (typeof canvas.captureStream !== 'function') {
        setExportError('مرورگر فعلی امکان ضبط بوم ویدئو را پشتیبانی نمی‌کند.');
        return;
      }
      const stream = canvas.captureStream(30);
      const canvasTrack = stream.getVideoTracks()[0];
      const chunks = [];
      let recorder;
      try {
        recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: qualitySettings.bitrate,
        });
      } catch (error) {
        stream.getTracks().forEach((track) => track.stop());
        setExportError(error?.message || 'مرورگر نتوانست فایل MP4 ایجاد کند.');
        return;
      }

      let stopRequested = false;
      let cancelRequested = false;
      let wakePlayback = null;
      const playbackSpeed = speed;
      const delay = (milliseconds) =>
        new Promise((resolve) => {
          const timeout = window.setTimeout(() => {
            wakePlayback = null;
            resolve();
          }, milliseconds);
          wakePlayback = () => {
            window.clearTimeout(timeout);
            wakePlayback = null;
            resolve();
          };
        });

      recordingControlRef.current = {
        stop: () => {
          stopRequested = true;
          wakePlayback?.();
        },
        cancel: () => {
          cancelRequested = true;
          stopRequested = true;
          wakePlayback?.();
        },
      };

      const completed = new Promise((resolve, reject) => {
        recorder.ondataavailable = (event) => {
          if (event.data?.size) chunks.push(event.data);
        };
        recorder.onerror = (event) => reject(event.error || new Error('Video recording failed'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      // Attach a handler immediately; the awaited promise still rejects in the main try block.
      completed.catch(() => {});

      // Copy the WebGL canvas while MapLibre is emitting its render event. Reading
      // it from an unrelated animation frame can capture an already-cleared buffer;
      // this becomes especially visible with larger 720p/1080p destination canvases.
      const renderFrame = () => {
        try {
          const mapCanvas = map.getCanvas();
          /*
           * پس‌زمینه دوربین ویدئو با پس‌زمینه صفحه در تم فعال کاربر هماهنگ
           * است (در تم‌های تیره، حاشیه‌های ویدئو تیره می‌شود).
           */
          context.fillStyle = videoBackground;
          context.fillRect(0, 0, canvas.width, canvas.height);
          if (mapCanvas.width && mapCanvas.height) {
            const scale = Math.min(
              canvas.width / mapCanvas.width,
              canvas.height / mapCanvas.height,
            );
            const width = mapCanvas.width * scale;
            const height = mapCanvas.height * scale;
            context.drawImage(
              mapCanvas,
              (canvas.width - width) / 2,
              (canvas.height - height) / 2,
              width,
              height,
            );
            canvasTrack?.requestFrame?.();
          }
        } catch (error) {
          setExportError(error?.message || 'خواندن تصویر نقشه برای ضبط ناموفق بود.');
          stopRequested = true;
        }
      };

      const waitForMapRender = () =>
        new Promise((resolve) => {
          let finished = false;
          const finish = () => {
            if (finished) return;
            finished = true;
            window.clearTimeout(renderTimeout);
            map.off('render', finish);
            resolve();
          };
          const renderTimeout = window.setTimeout(finish, 1000);
          map.on('render', finish);
          map.triggerRepaint();
        });

      setRecordingQuality(selectedQuality);
      setRecording(true);
      map.on('render', renderFrame);
      try {
        // Allow React to commit the selected marker before capturing the first frame.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await waitForMapRender();
        await delay(150);
        recorder.start(250);

        // Export only the inclusive record interval selected on the replay timeline.
        for (let positionIndex = startIndex; positionIndex <= endIndex; positionIndex += 1) {
          if (stopRequested || cancelRequested) break;
          setIndex(positionIndex);
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          await waitForMapRender();
          await delay(500 / playbackSpeed);
        }

        await delay(150);
        if (recorder.state !== 'inactive') recorder.stop();
        const blob = await completed;
        if (cancelRequested) {
          return;
        }
        if (!blob.size) {
          throw new Error('ویدئوی خروجی خالی است.');
        }
        const safeName = (deviceName || `device-${selectedDeviceId}`).replace(
          /[^a-z0-9._-]+/gi,
          '_',
        );
        saveAs(
          blob,
          `${safeName}-replay-${playbackSpeed}x-${selectedQuality}-records-${startIndex + 1}-${endIndex + 1}.mp4`,
        );
        if (!stopRequested) {
          setIndex(endIndex);
        }
      } catch (error) {
        setExportError(error?.message || 'ساخت فایل MP4 ناموفق بود.');
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } finally {
        map.off('render', renderFrame);
        wakePlayback?.();
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        stream.getTracks().forEach((track) => track.stop());
        recordingControlRef.current = {};
        setRecording(false);
      }
    },
    [mapReady, positions, selectedDeviceId, deviceName, speed, exportRange, videoBackground],
  );

  const handleDownload = () => {
    /*
     * مرزهای URL لحظه‌های واقعی UTC هستند؛ برای جست‌وجوی سروری باید به فضای
     * ذخیره‌سازی fixTime (ساعت دیواری تهران به‌صورت UTC خام) تبدیل شوند تا
     * خروجی KML دقیقاً همان رکوردهای نمایش‌داده‌شده در بازپخش را داشته باشد.
     */
    const [serverFrom, serverTo] = toServerRange(from, to);
    const query = new URLSearchParams({
      deviceId: selectedDeviceId,
      from: serverFrom,
      to: serverTo,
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
            historicalStatus
          />
        )}
      </MapView>
      {exportError && (
        <Alert
          severity="error"
          onClose={() => setExportError('')}
          sx={{ position: 'fixed', zIndex: 5, top: 16, right: 16, maxWidth: 420 }}
        >
          {exportError}
        </Alert>
      )}
      {recording && (
        <Alert severity="info" sx={{ position: 'fixed', zIndex: 5, top: 16, right: 16 }}>
          در حال تهیه ویدئوی MP4 با وضوح {recordingQuality}، رکوردهای {exportRange[0] + 1} تا{' '}
          {exportRange[1] + 1} و سرعت {speed}x…
        </Alert>
      )}
      <Dialog open={qualityDialogOpen} onClose={() => setQualityDialogOpen(false)}>
        <DialogTitle>انتخاب کیفیت ویدئوی MP4</DialogTitle>
        <DialogContent>
          <RadioGroup
            value={exportQuality}
            onChange={(event) => setExportQuality(event.target.value)}
          >
            {Object.keys(VIDEO_QUALITIES).map((quality) => (
              <FormControlLabel key={quality} value={quality} control={<Radio />} label={quality} />
            ))}
          </RadioGroup>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQualityDialogOpen(false)}>انصراف</Button>
          <Button
            variant="contained"
            onClick={() => {
              setQualityDialogOpen(false);
              handleExportMp4(exportQuality);
            }}
            disabled={!mapReady || !positions.length}
          >
            شروع ضبط
          </Button>
        </DialogActions>
      </Dialog>
      <MapScale />
      <MapCamera positions={positions} />
      <div className={classes.sidebar}>
        <Paper elevation={3} square>
          <Toolbar>
            <IconButton
              edge="start"
              sx={{ mr: 2 }}
              onClick={() => navigate(-1)}
              disabled={recording}
            >
              <BackIcon />
            </IconButton>
            <Typography variant="h6" className={classes.title}>
              {t('reportReplay')}
            </Typography>
            {loaded && (
              <>
                <IconButton onClick={handleDownload} disabled={recording} title="دریافت KML">
                  <DownloadIcon />
                </IconButton>
                {recording ? (
                  <>
                    <IconButton onClick={handleStopRecording} title="توقف ضبط و ذخیره ویدئوی فعلی">
                      <StopCircleIcon color="primary" />
                    </IconButton>
                    <IconButton onClick={handleCancelRecording} title="لغو ضبط و حذف فایل خروجی">
                      <CancelIcon color="error" />
                    </IconButton>
                  </>
                ) : (
                  <IconButton
                    onClick={() => setQualityDialogOpen(true)}
                    disabled={!mapReady}
                    title="دریافت ویدئوی MP4 با انتخاب کیفیت"
                  >
                    <VideoFileIcon />
                  </IconButton>
                )}
                <IconButton
                  edge="end"
                  onClick={() => setFilterOpen((open) => !open)}
                  disabled={recording}
                >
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
              <div className={classes.sliderLabel}>
                <Typography variant="caption">{t('reportTimeline')}</Typography>
              </div>
              <Slider
                className={classes.slider}
                max={positions.length - 1}
                step={null}
                marks={positions.map((_, index) => ({ value: index }))}
                value={index}
                disabled={recording}
                onChange={(_, index) => setIndex(index)}
              />
              <div className={classes.sliderLabel}>
                <Typography variant="caption">بازه رکوردهای خروجی MP4</Typography>
                <Typography variant="caption">
                  {`از ${exportRange[0] + 1} تا ${exportRange[1] + 1} از ${positions.length}`}
                </Typography>
              </div>
              <Slider
                className={classes.slider}
                min={0}
                max={Math.max(positions.length - 1, 0)}
                step={1}
                value={exportRange}
                disableSwap
                valueLabelDisplay="auto"
                getAriaLabel={(thumbIndex) =>
                  thumbIndex === 0 ? 'رکورد شروع خروجی' : 'رکورد پایان خروجی'
                }
                getAriaValueText={(value) => `رکورد ${value + 1}`}
                disabled={recording || positions.length < 2}
                onChange={(_, value) => setExportRange(value)}
              />
              {/*
               * سرعت پخش بلافاصله زیر اسلایدر تایم‌لاین و بالای دکمه‌های پلی
               * قرار گرفته است: برچسب «سرعت پخش» با مقدار انتخابی سمت دیگر ردیف
               * و زیر آن اسلایدر ۱ تا ۱۰۰ (مقدار ۱ = سرعت عادی، ۱۰۰ = سریع‌ترین).
               */}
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
                disabled={recording}
                onChange={(_, value) => setSpeed(value)}
              />
              <div className={classes.controls}>
                <Typography variant="caption">{`${index + 1}/${positions.length}`}</Typography>
                <IconButton
                  onClick={() => setIndex((index) => index - 1)}
                  disabled={recording || playing || index <= 0}
                >
                  <FastRewindIcon />
                </IconButton>
                <IconButton
                  onClick={() => setPlaying(!playing)}
                  disabled={recording || index >= positions.length - 1}
                >
                  {playing ? <PauseIcon /> : <PlayArrowIcon />}
                </IconButton>
                <IconButton
                  onClick={() => setIndex((index) => index + 1)}
                  disabled={recording || playing || index >= positions.length - 1}
                >
                  <FastForwardIcon />
                </IconButton>
                <Typography variant="caption">
                  {/*
                   * زمان هر نقطه مسیر، ساعت خود دستگاه است (ساعت دیواری تهران
                   * ذخیره‌شده در پایگاه داده) و بدون آفست اضافی نمایش داده می‌شود.
                   */}
                  {positions[index] ? formatDeviceTime(positions[index].fixTime, 'seconds') : ''}
                </Typography>
              </div>
            </>
          )}
          <div style={{ display: loaded && !filterOpen ? 'none' : 'block' }}>
            <ReportFilter onShow={onShow} deviceType="single" loading={loading} />
          </div>
        </Paper>
      </div>
      {showCard && positions[index] && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={positions[index]}
          anchorToMarker
          onClose={() => setShowCard(false)}
          disableActions
        />
      )}
    </div>
  );
};

export default ReplayPage;

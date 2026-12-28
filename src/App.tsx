import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import DialpadIcon from '@mui/icons-material/Dialpad';
import DonutLargeOutlinedIcon from '@mui/icons-material/DonutLargeOutlined';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import NightsStayOutlinedIcon from '@mui/icons-material/NightsStayOutlined';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import {
  Alert,
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  Container,
  CssBaseline,
  GlobalStyles,
  IconButton,
  Snackbar,
  Stack,
  ThemeProvider,
  Toolbar,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
  type PaletteMode,
} from '@mui/material';
import { useRegisterSW } from 'virtual:pwa-register/react';
import CargarView, { type Registration } from './components/CargarView';
import ConfirmDialog from './components/ConfirmDialog';
import HandoverDialog from './components/HandoverDialog';
import MesasDialog from './components/MesasDialog';
import PadronView from './components/PadronView';
import RecoveryScreen from './components/RecoveryScreen';
import ResumenView from './components/ResumenView';
import SchoolView from './components/SchoolView';
import SettingsDialog from './components/SettingsDialog';
import { copy } from './copy';
import { type HandoverOptions } from './domain/handover';
import {
  addEntry,
  getActiveMesa,
  padronPage,
  removeEntry,
  sameEntry,
  startNewDay,
  updateConfig,
  type Entry,
  type Mesa,
  type Tally,
  type TallyConfig,
} from './domain/tally';
import { createAppTheme, DARK_MODE_QUERY, THEME_KEY } from './theme';
import { useOnlineStatus } from './useOnlineStatus';
import { useSchool } from './useSchool';
import { useTally } from './useTally';
import { useWakeLock } from './useWakeLock';

const schoolTab = {
  value: 'escuela',
  label: copy.school.title,
  Icon: SchoolOutlinedIcon,
} as const;
const navigation = [
  { value: 'cargar', label: copy.cargar, Icon: DialpadIcon },
  { value: 'padron', label: copy.padron, Icon: MenuBookOutlinedIcon },
  { value: 'resumen', label: copy.resumen, Icon: DonutLargeOutlinedIcon },
] as const;
type View = (typeof navigation)[number]['value'] | typeof schoolTab.value;

const getPreference = (): PaletteMode | null => {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
};

function TallyApp({ onToggleTheme }: { onToggleTheme: () => void }) {
  const {
    stored,
    pendingWrites,
    canReload,
    update,
    startOver,
    selectMesa,
    createMesa,
    deleteMesa,
    mergeActiveTally,
  } = useTally();
  const online = useOnlineStatus();
  const wakeLock = useWakeLock();
  const school = useSchool();
  const reloadApproved = useRef(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // A worker activated by another tab must not interrupt entry here.
    onNeedReload() {},
  });
  const [chosenView, setView] = useState<View>(
    school.enabled ? schoolTab.value : 'cargar',
  );
  const view =
    chosenView === schoolTab.value && !school.enabled ? 'cargar' : chosenView;
  const [showSettings, setShowSettings] = useState(false);
  const [showMesas, setShowMesas] = useState<'manage' | 'add' | null>(null);
  const [showHandover, setShowHandover] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Mesa | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Entry | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<Entry | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ orden: number } | null>(
    null,
  );
  const [notice, setNotice] = useState<{
    message: string;
    severity: 'success' | 'error';
  } | null>(null);
  const [day, setDay] = useState(0);
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const dark = theme.palette.mode === 'dark';
  const store = stored.status === 'ok' ? stored.store : null;
  const activeMesa = store ? getActiveMesa(store) : null;
  const tally = activeMesa?.tally;
  const activeId = activeMesa?.id;
  const multipleMesas = (store?.mesas.length ?? 0) > 1;
  const mesaName = tally?.mesa ? copy.mesa(tally.mesa) : copy.mesas.unnamed;
  const [previousActiveId, setPreviousActiveId] = useState(activeId);
  if (activeId !== previousActiveId) {
    setPreviousActiveId(activeId);
    setShowSettings(false);
    setShowHandover(false);
    setRemoveTarget(null);
    setFocusRequest(null);
  }
  const hasUnsavedChanges = stored.status === 'ok' && !stored.saved;
  const reloadBlocked = hasUnsavedChanges || pendingWrites > 0 || !school.saved;

  useLayoutEffect(() => {
    if (reloadBlocked) reloadApproved.current = false;
  }, [reloadBlocked]);

  useEffect(() => {
    const serviceWorker = navigator.serviceWorker;
    const reload = () => {
      if (reloadApproved.current && canReload()) window.location.reload();
    };
    serviceWorker?.addEventListener('controllerchange', reload);
    return () => serviceWorker?.removeEventListener('controllerchange', reload);
  }, [canReload]);

  const register = async (value: string): Promise<Registration> => {
    const entry = {
      orden: Number(value),
      at: Date.now(),
      id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, '0'),
      ).join(''),
    };
    let duplicate: Entry | undefined;
    let page = 0;
    const error = await update((current) => {
      const result = addEntry(current, value, entry.at, entry.id);
      if ('error' in result) {
        if (/^\d+$/.test(value) && entry.orden <= current.electors) {
          duplicate = current.entries.find(
            ({ orden }) => orden === entry.orden,
          );
        }
      } else {
        page = padronPage(entry.orden, current.perPage);
      }
      return result;
    });
    return error === null ? { entry, page } : { error, duplicate };
  };

  const removeExact = async (entry: Entry) => {
    const error = await update((current) =>
      current.entries.some((candidate) => sameEntry(candidate, entry))
        ? removeEntry(current, entry.orden)
        : { tally: current },
    );
    if (error) setNotice({ message: error, severity: 'error' });
  };

  const confirmRemoval = async () => {
    if (!removeTarget) return;
    setPendingRemoval(removeTarget);
    setRemoveTarget(null);
    await removeExact(removeTarget);
    setPendingRemoval((current) => (current === removeTarget ? null : current));
  };

  const saveConfig = async (config: Partial<TallyConfig>) => {
    const error = await update((current) => updateConfig(current, config));
    if (error === null) setShowSettings(false);
    return error;
  };

  const newDay = async () => {
    const error = await update(startNewDay);
    if (error) {
      setNotice({ message: error, severity: 'error' });
      return;
    }
    setShowSettings(false);
    setFocusRequest(null);
    setView('cargar');
    setDay((current) => current + 1);
  };

  const viewOrder = (orden: number) => {
    setFocusRequest({ orden });
    if (!desktop) setView('padron');
  };

  const closeMesas = () => setShowMesas(null);

  const changeMesa = async (change: () => Promise<string | null>) => {
    const error = await change();
    if (error === null) {
      closeMesas();
      setFocusRequest(null);
    }
    return error;
  };

  const confirmMesaDeletion = async () => {
    if (!deleteTarget) return;
    const pending = deleteMesa(deleteTarget.id);
    setDeleteTarget(null);
    const error = await pending;
    if (error) setNotice({ message: error, severity: 'error' });
    setFocusRequest(null);
  };

  const mergeHandover = async (
    incoming: Tally,
    options: HandoverOptions,
    reviewedElectors: number,
  ) => {
    const error = await mergeActiveTally(incoming, options, reviewedElectors);
    if (error === null) {
      setShowHandover(false);
      setNotice({ message: copy.handover.done, severity: 'success' });
    }
    return error;
  };

  const changeView = (next: View) => {
    if (next === view) return;
    setFocusRequest(null);
    setView(next);
    document.documentElement.scrollTop = 0;
  };

  const acceptUpdate = async () => {
    if (!canReload()) return;
    reloadApproved.current = true;
    const registration = await navigator.serviceWorker
      ?.getRegistration()
      .catch(() => undefined);
    if (!reloadApproved.current || !canReload()) return;
    if (registration && !registration.waiting) window.location.reload();
    else await updateServiceWorker(true);
  };

  const updateBanner = needRefresh && !reloadBlocked && (
    <Alert
      className="no-print"
      severity="info"
      onClose={() => setNeedRefresh(false)}
      closeText={copy.dismissUpdate}
      sx={{ mb: 2 }}
    >
      {copy.updateAvailable}{' '}
      <Button
        color="inherit"
        size="small"
        onClick={() => void acceptUpdate()}
        sx={{ minHeight: 32 }}
      >
        {copy.update}
      </Button>
    </Alert>
  );

  return (
    <>
      <AppBar
        className="no-print"
        position="static"
        elevation={0}
        sx={{
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Container maxWidth="lg" sx={{ maxWidth: { lg: 1120 } }}>
          <Toolbar
            disableGutters
            sx={{ gap: 1, minHeight: { xs: 64, sm: 72 } }}
          >
            <Box
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 1,
                color: 'primary.main',
                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
              }}
            >
              <HowToVoteIcon fontSize="small" />
            </Box>
            <Stack
              direction="row"
              sx={{
                flex: 1,
                minWidth: 0,
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                columnGap: 1,
                rowGap: 0.25,
              }}
            >
              <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
                {(tally?.mesa || multipleMesas) && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', lineHeight: 1.2, fontWeight: 600 }}
                  >
                    {copy.appName}
                  </Typography>
                )}
                {multipleMesas ? (
                  <Typography variant="h1" component="h1">
                    <Button
                      color="inherit"
                      aria-label={copy.mesas.switcher(mesaName)}
                      aria-haspopup="dialog"
                      endIcon={<KeyboardArrowDownIcon />}
                      onClick={() => setShowMesas('manage')}
                      sx={{
                        p: 0,
                        minWidth: 0,
                        minHeight: 32,
                        maxWidth: '100%',
                        font: 'inherit',
                        letterSpacing: 'inherit',
                      }}
                    >
                      <Typography
                        component="span"
                        className="tabular-nums"
                        noWrap
                        sx={{ font: 'inherit', letterSpacing: 'inherit' }}
                      >
                        {mesaName}
                      </Typography>
                    </Button>
                  </Typography>
                ) : (
                  <Typography
                    variant="h1"
                    component="h1"
                    className="tabular-nums"
                    noWrap
                  >
                    {tally?.mesa ? mesaName : copy.appName}
                  </Typography>
                )}
              </Box>
              {!online && (
                <Chip
                  icon={<CloudOffOutlinedIcon />}
                  label={copy.offline}
                  role="status"
                  size="small"
                  variant="outlined"
                  sx={{ color: 'text.secondary', borderColor: 'divider' }}
                />
              )}
            </Stack>
            <Stack direction="row" sx={{ color: 'text.secondary' }}>
              <IconButton
                color="inherit"
                aria-label={dark ? copy.lightMode : copy.darkMode}
                onClick={onToggleTheme}
              >
                {dark ? (
                  <LightModeOutlinedIcon fontSize="small" />
                ) : (
                  <NightsStayOutlinedIcon fontSize="small" />
                )}
              </IconButton>
              {activeMesa && (
                <IconButton
                  color="inherit"
                  aria-label={copy.settings}
                  onClick={() => setShowSettings(true)}
                >
                  <SettingsOutlinedIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>
      {stored.status === 'unreadable' ? (
        <RecoveryScreen
          raw={stored.raw}
          onStartOver={startOver}
          updateBanner={updateBanner}
        />
      ) : activeMesa && store ? (
        <Container
          component="main"
          className="print-summary-container"
          maxWidth="lg"
          sx={{
            maxWidth: { lg: 1120 },
            pt: { xs: 2, md: 3 },
            pb: { xs: 'calc(88px + env(safe-area-inset-bottom))', md: 4 },
          }}
        >
          {updateBanner}
          {hasUnsavedChanges && (
            <Alert className="no-print" severity="warning" sx={{ mb: 2 }}>
              {copy.savingError}
            </Alert>
          )}
          <Box
            className="print-summary-layout"
            sx={{
              display: { md: 'grid' },
              gridTemplateColumns: { md: 'minmax(0, 1.14fr) minmax(0, 1fr)' },
              gap: 3,
              alignItems: 'start',
            }}
          >
            <Box className="no-print" hidden={!desktop && view !== 'cargar'}>
              <CargarView
                key={`${activeMesa.id}-${day}`}
                tally={activeMesa.tally}
                keyboardEnabled={
                  (desktop || view === 'cargar') &&
                  !showSettings &&
                  !showMesas &&
                  !showHandover &&
                  deleteTarget === null &&
                  removeTarget === null
                }
                onRegister={register}
                onUndo={removeExact}
                onRemove={setRemoveTarget}
                onRemoveDuplicate={removeExact}
                onView={viewOrder}
              />
            </Box>
            {(desktop || view !== 'cargar') && (
              <Stack spacing={2}>
                {school.enabled && (desktop || view === schoolTab.value) && (
                  <SchoolView
                    school={school.school}
                    saved={school.saved}
                    onUpdate={school.update}
                  />
                )}
                {(desktop || view === 'resumen') && (
                  <ResumenView
                    key={activeMesa.id}
                    tally={activeMesa.tally}
                    onImport={() => setShowHandover(true)}
                    onSaveMesa={(mesa) => saveConfig({ mesa })}
                  />
                )}
                {(desktop || view === 'padron') && (
                  <Box className="no-print">
                    <PadronView
                      key={`${activeMesa.id}-${day}`}
                      tally={activeMesa.tally}
                      focusRequest={focusRequest}
                      removingOrden={
                        (removeTarget ?? pendingRemoval)?.orden ?? null
                      }
                      onRegister={register}
                      onUndo={removeExact}
                      onRemove={setRemoveTarget}
                    />
                  </Box>
                )}
              </Stack>
            )}
          </Box>
          {!desktop && (
            <GlobalStyles
              styles={{
                html: {
                  scrollPaddingBottom:
                    'calc(80px + env(safe-area-inset-bottom))',
                },
              }}
            />
          )}
          {!desktop && (
            <BottomNavigation
              className="no-print"
              component="nav"
              aria-label={copy.navigation}
              showLabels
              value={view}
              onChange={(_, next: View) => changeView(next)}
              sx={{
                position: 'fixed',
                inset: 'auto 0 0',
                zIndex: theme.zIndex.appBar,
                height: 'calc(64px + env(safe-area-inset-bottom))',
                pb: 'env(safe-area-inset-bottom)',
                borderTop: 1,
                borderColor: 'divider',
                '& .Mui-selected .nav-icon': {
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                },
              }}
            >
              {[...navigation, ...(school.enabled ? [schoolTab] : [])].map(
                ({ value, label, Icon }) => (
                  <BottomNavigationAction
                    key={value}
                    aria-current={view === value ? 'page' : undefined}
                    label={label}
                    value={value}
                    icon={
                      <Box
                        className="nav-icon"
                        sx={{
                          display: 'grid',
                          placeItems: 'center',
                          minWidth: 48,
                          minHeight: 28,
                          borderRadius: 2,
                        }}
                      >
                        <Icon fontSize="small" />
                      </Box>
                    }
                  />
                ),
              )}
            </BottomNavigation>
          )}
          {showSettings && (
            <SettingsDialog
              key={activeMesa.id}
              tally={activeMesa.tally}
              wakeLock={wakeLock}
              schoolBoard={school}
              onSave={saveConfig}
              onClose={() => setShowSettings(false)}
              onNewDay={newDay}
              multipleMesas={multipleMesas}
              onOpenMesas={() => {
                setShowSettings(false);
                setShowMesas(multipleMesas ? 'manage' : 'add');
              }}
              onDeleteMesa={() => {
                setShowSettings(false);
                setDeleteTarget(activeMesa);
              }}
            />
          )}
          {showMesas && (
            <MesasDialog
              store={store}
              adding={showMesas === 'add'}
              onClose={closeMesas}
              onSelect={(id) => changeMesa(() => selectMesa(id))}
              onCreate={(config) => changeMesa(() => createMesa(config))}
              onDelete={setDeleteTarget}
            />
          )}
          {showHandover && (
            <HandoverDialog
              key={activeMesa.id}
              tally={activeMesa.tally}
              onClose={() => setShowHandover(false)}
              onMerge={mergeHandover}
            />
          )}
          <ConfirmDialog
            open={deleteTarget !== null}
            title={copy.mesas.deleteTitle}
            message={
              deleteTarget
                ? copy.mesas.deleteMessage(
                    deleteTarget.tally.mesa
                      ? copy.mesa(deleteTarget.tally.mesa)
                      : copy.mesas.unnamed,
                  )
                : ''
            }
            confirmLabel={copy.mesas.deleteTitle}
            onConfirm={confirmMesaDeletion}
            onCancel={() => setDeleteTarget(null)}
          />
          <ConfirmDialog
            open={removeTarget !== null}
            title={copy.removeTitle}
            message={
              removeTarget === null
                ? ''
                : copy.removeMessage(removeTarget.orden)
            }
            confirmLabel={copy.remove}
            onConfirm={() => void confirmRemoval()}
            onCancel={() => setRemoveTarget(null)}
          />
          <Snackbar
            className="no-print"
            open={notice !== null}
            autoHideDuration={5000}
            onClose={() => setNotice(null)}
            sx={{
              bottom: {
                xs: 'calc(72px + env(safe-area-inset-bottom))',
                md: 24,
              },
            }}
          >
            <Alert severity={notice?.severity ?? 'success'} variant="filled">
              {notice?.message}
            </Alert>
          </Snackbar>
        </Container>
      ) : null}
    </>
  );
}

export default function App() {
  const [preference, setPreference] = useState(getPreference);
  const systemDark = useMediaQuery(DARK_MODE_QUERY);
  const mode = preference ?? (systemDark ? 'dark' : 'light');
  const theme = useMemo(() => createAppTheme(mode), [mode]);

  useEffect(() => {
    const sync = ({ key }: StorageEvent) => {
      if (key === THEME_KEY || key === null) setPreference(getPreference());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggleTheme = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setPreference(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The current tab can still use the selected theme without storage.
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <TallyApp onToggleTheme={toggleTheme} />
    </ThemeProvider>
  );
}

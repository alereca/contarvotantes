import { useCallback, useEffect, useId, useRef, useState } from 'react';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  alpha,
} from '@mui/material';
import { copy } from '../copy';
import { padronPage, type Entry, type Tally } from '../domain/tally';
import EntryRow from './EntryRow';
import NumericKeypad from './NumericKeypad';

export type Registration =
  { error: string; duplicate?: Entry } | { entry: Entry; page: number };

interface CargarViewProps {
  tally: Tally;
  keyboardEnabled: boolean;
  onRegister: (value: string) => Promise<Registration>;
  onUndo: (entry: Entry) => void;
  onRemove: (entry: Entry) => void;
  onRemoveDuplicate: (entry: Entry) => void;
  onView: (orden: number) => void;
}

export default function CargarView({
  tally,
  keyboardEnabled,
  onRegister,
  onUndo,
  onRemove,
  onRemoveDuplicate,
  onView,
}: CargarViewProps) {
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState<Registration>();
  const [registering, setRegistering] = useState(false);
  const heading = useId();
  const orderLabel = useId();
  const display = useRef<HTMLOutputElement>(null);
  const recentHeading = useId();
  const voted = tally.entries.length;
  const percentage = Math.min(100, (voted / tally.electors) * 100);
  const orden = Number(value);
  const page =
    /^\d+$/.test(value) && orden >= 1 && orden <= tally.electors
      ? padronPage(orden, tally.perPage)
      : null;
  const success = feedback && 'entry' in feedback ? feedback : undefined;
  const error = feedback && 'error' in feedback ? feedback : undefined;
  const duplicate = error?.duplicate;

  const edit = useCallback(
    (transform: (current: string) => string) => {
      if (registering) return;
      setValue(transform);
      setFeedback((current) =>
        current && 'error' in current ? undefined : current,
      );
    },
    [registering],
  );

  const addCharacter = useCallback(
    (character: string) => {
      edit((current) => current + character);
    },
    [edit],
  );

  const erase = useCallback(() => {
    edit((current) => current.slice(0, -1));
  }, [edit]);

  const register = useCallback(async () => {
    if (!value || registering) return;
    setRegistering(true);
    const result = await onRegister(value);
    setRegistering(false);
    setFeedback(result);
    if ('entry' in result) {
      setValue('');
      navigator.vibrate?.(15);
    }
  }, [onRegister, registering, value]);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => setFeedback(undefined), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (!keyboardEnabled) return;

    const handleKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        !(event.target instanceof Element) ||
        event.target.closest(
          'input, textarea, select, [role="dialog"], [role="textbox"], [contenteditable]:not([contenteditable="false"])',
        )
      ) {
        return;
      }
      const control = event.target.closest('button, a, [role="button"]');
      if (/^[0-9.,]$/.test(event.key)) {
        addCharacter(event.key);
        if (control) display.current?.focus({ preventScroll: true });
      } else if (event.key === 'Backspace') erase();
      else if (event.key === 'Escape') edit(() => '');
      else if (event.key === 'Enter' && !control) {
        if (!event.repeat) void register();
      } else return;
      event.preventDefault();
    };

    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [addCharacter, edit, erase, keyboardEnabled, register]);

  return (
    <Stack component="section" aria-labelledby={heading} spacing={2}>
      <Box>
        <Typography id={heading} variant="h2" component="h2">
          {copy.entryHeading}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {copy.entryHint}
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
        >
          <Typography variant="body2" color="text.secondary" fontWeight={650}>
            {copy.turnout}
          </Typography>
          <Stack
            direction="row"
            gap={1}
            alignItems="center"
            className="tabular-nums"
          >
            <Typography
              variant="body2"
              fontWeight={750}
              aria-label={copy.turnoutCount(voted, tally.electors)}
            >
              {voted} / {tally.electors}
            </Typography>
            <Typography
              variant="caption"
              fontWeight={750}
              sx={{
                px: 0.75,
                borderRadius: 1,
                bgcolor: (theme) => alpha(theme.palette.success.main, 0.1),
                color: (theme) =>
                  theme.palette.mode === 'dark'
                    ? theme.palette.success.main
                    : theme.palette.success.dark,
              }}
            >
              {copy.percent(percentage)}
            </Typography>
          </Stack>
        </Stack>
        <LinearProgress
          value={percentage}
          variant="determinate"
          color="success"
          aria-label={copy.turnout}
          sx={{
            mt: 1,
            height: 7,
            borderRadius: 1,
            bgcolor: 'action.hover',
            '& .MuiLinearProgress-bar': { borderRadius: 1 },
          }}
        />
      </Paper>
      <Paper
        variant="outlined"
        sx={{
          px: 2,
          py: 1.5,
          borderColor: (theme) => alpha(theme.palette.primary.main, 0.3),
          bgcolor: (theme) => alpha(theme.palette.primary.main, 0.045),
        }}
      >
        <Typography
          component="p"
          id={orderLabel}
          variant="caption"
          sx={{
            color: 'primary.main',
            fontWeight: 750,
            letterSpacing: '0.09em',
            textTransform: 'uppercase',
          }}
        >
          {copy.order}
        </Typography>
        <Typography
          aria-labelledby={orderLabel}
          component="output"
          ref={display}
          tabIndex={-1}
          className="tabular-nums"
          sx={{
            display: 'block',
            overflowWrap: 'anywhere',
            fontWeight: 780,
            fontSize: value ? { xs: '2.75rem', md: '3.25rem' } : '1.75rem',
            letterSpacing: '-0.06em',
            lineHeight: 1.1,
            my: 0.5,
            minHeight: { xs: 48, md: 57 },
            alignContent: 'center',
            color: value ? 'text.primary' : 'text.secondary',
          }}
        >
          {value || copy.orderPlaceholder}
        </Typography>
        <Stack direction="row" alignItems="center" gap={0.75}>
          <MenuBookOutlinedIcon
            aria-hidden="true"
            sx={{ fontSize: 18, color: 'primary.main' }}
          />
          <Typography
            variant="body2"
            color={page === null ? 'text.secondary' : 'primary.main'}
            fontWeight={page === null ? 400 : 650}
          >
            {page === null ? copy.pageHint : copy.pagePreview(page)}
          </Typography>
        </Stack>
      </Paper>
      <NumericKeypad
        canRegister={Boolean(value) && !registering}
        onDigit={addCharacter}
        onErase={erase}
        onRegister={() => void register()}
      />
      <Box
        aria-live="polite"
        sx={!feedback ? { mt: '0 !important' } : undefined}
      >
        {success && (
          <Alert
            severity="success"
            role="status"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  onUndo(success.entry);
                  setFeedback(undefined);
                }}
              >
                {copy.undo}
              </Button>
            }
            sx={{ alignItems: 'center', '& .MuiAlert-action': { pt: 0 } }}
          >
            {copy.registered(success.entry.orden, success.page)}
          </Alert>
        )}
        {error && (
          <Alert
            severity="warning"
            role="status"
            sx={{ '& .MuiAlert-message': { width: '100%' } }}
          >
            {error.error}
            {duplicate && (
              <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => onView(duplicate.orden)}
                >
                  {copy.view}
                </Button>
                <Button
                  color="error"
                  size="small"
                  onClick={() => {
                    onRemoveDuplicate(duplicate);
                    setFeedback(undefined);
                  }}
                >
                  {copy.remove}
                </Button>
              </Stack>
            )}
          </Alert>
        )}
      </Box>
      <Paper
        component="section"
        aria-labelledby={recentHeading}
        variant="outlined"
        sx={{ px: 1.5 }}
      >
        <Stack direction="row" gap={1} alignItems="center" sx={{ py: 1.5 }}>
          <FormatListNumberedIcon fontSize="small" color="primary" />
          <Typography id={recentHeading} variant="h3" component="h3">
            {copy.recent}
          </Typography>
        </Stack>
        {!voted ? (
          <Box
            sx={{
              borderTop: 1,
              borderColor: 'divider',
              py: 2,
              textAlign: 'center',
            }}
          >
            <Typography variant="body2" fontWeight={650}>
              {copy.recentEmpty}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 0.25 }}
            >
              {copy.recentEmptyHint}
            </Typography>
          </Box>
        ) : (
          <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
            {tally.entries.slice(0, 6).map((entry) => (
              <Stack
                key={entry.orden}
                component="li"
                direction="row"
                alignItems="center"
                gap={1.5}
                sx={{ borderTop: 1, borderColor: 'divider' }}
              >
                <EntryRow
                  entry={entry}
                  page={padronPage(entry.orden, tally.perPage)}
                  onRemove={onRemove}
                />
              </Stack>
            ))}
          </Box>
        )}
      </Paper>
    </Stack>
  );
}

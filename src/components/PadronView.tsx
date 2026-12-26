import { useEffect, useId, useMemo, useRef, useState } from 'react';
import CheckIcon from '@mui/icons-material/Check';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ClearIcon from '@mui/icons-material/Clear';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import { copy } from '../copy';
import {
  padronPage,
  padronPageCount,
  padronPageRange,
  sameEntry,
  type Entry,
  type Tally,
} from '../domain/tally';
import { type Registration } from './CargarView';

type Filter = 'all' | 'voted' | 'remaining';

interface PadronViewProps {
  tally: Tally;
  focusRequest: { orden: number } | null;
  removingOrden: number | null;
  onRegister: (value: string) => Promise<Registration>;
  onUndo: (entry: Entry) => void;
  onRemove: (entry: Entry) => void;
}

export default function PadronView({
  tally,
  focusRequest,
  removingOrden,
  onRegister,
  onUndo,
  onRemove,
}: PadronViewProps) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const heading = useId();
  const section = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const selectedCell = useRef<HTMLButtonElement>(null);
  const filterGroup = useRef<HTMLDivElement>(null);
  const pendingCellFocus = useRef<number | null>(null);

  const [page, setPage] = useState(() =>
    focusRequest ? padronPage(focusRequest.orden, tally.perPage) : 1,
  );
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [highlightedOrden, setHighlightedOrden] = useState<number | null>(
    () => focusRequest?.orden ?? null,
  );
  const [handledFocus, setHandledFocus] = useState(focusRequest);
  const [recentRegistration, setRecentRegistration] = useState<{
    entry: Entry;
    page: number;
  } | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  );

  if (focusRequest !== handledFocus) {
    setHandledFocus(focusRequest);
    if (focusRequest) {
      setPage(padronPage(focusRequest.orden, tally.perPage));
      setFilter('all');
      setSearch('');
      setHighlightedOrden(focusRequest.orden);
    }
  }

  const totalPages = padronPageCount(tally.electors, tally.perPage);
  const currentPage = Math.min(page, totalPages);
  const { start, end } = padronPageRange(
    currentPage,
    tally.electors,
    tally.perPage,
  );

  const entriesByOrden = useMemo(() => {
    const map = new Map<number, Entry>();
    for (const entry of tally.entries) {
      map.set(entry.orden, entry);
    }
    return map;
  }, [tally.entries]);

  const activeRegistration =
    recentRegistration &&
    sameEntry(
      entriesByOrden.get(recentRegistration.entry.orden),
      recentRegistration.entry,
    )
      ? recentRegistration
      : null;

  const votedCount = tally.entries.length;
  const remainingCount = Math.max(0, tally.electors - votedCount);

  const trimmedSearch = search.trim();
  const searchIsDigits = /^\d+$/.test(trimmedSearch);
  const searchOrden = searchIsDigits ? Number(trimmedSearch) : NaN;
  const searchError =
    trimmedSearch !== '' &&
    (!searchIsDigits || searchOrden < 1 || searchOrden > tally.electors);

  let pageVoted = 0;
  for (let orden = start; orden <= end; orden += 1) {
    if (entriesByOrden.has(orden)) pageVoted += 1;
  }
  const pageSize = end - start + 1;

  const visibleOrders = useMemo(() => {
    const orders: number[] = [];
    for (let orden = start; orden <= end; orden += 1) {
      const voted = entriesByOrden.has(orden);
      if (filter === 'all' || voted === (filter === 'voted'))
        orders.push(orden);
    }
    return orders;
  }, [entriesByOrden, end, filter, start]);

  useEffect(() => {
    if (!focusRequest) return;
    const destination = selectedCell.current ?? section.current;
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView?.({ block: 'nearest' });
  }, [focusRequest]);

  useEffect(() => {
    const orden = pendingCellFocus.current;
    if (orden === null || removingOrden !== null) return;
    pendingCellFocus.current = null;
    if (visibleOrders.includes(orden)) return;

    const nextOrden =
      visibleOrders.find((candidate) => candidate > orden) ??
      visibleOrders.at(-1);
    const destination =
      (nextOrden !== undefined
        ? section.current?.querySelector<HTMLButtonElement>(
            `[data-orden="${nextOrden}"]`,
          )
        : null) ??
      filterGroup.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView?.({ block: 'nearest' });
  }, [recentRegistration, removingOrden, visibleOrders]);

  useEffect(() => {
    if (!recentRegistration) return;
    const timer = window.setTimeout(() => setRecentRegistration(null), 5000);
    return () => window.clearTimeout(timer);
  }, [recentRegistration]);

  const handleSearchChange = (next: string) => {
    setSearch(next);
    const trimmed = next.trim();
    if (!trimmed) {
      setHighlightedOrden(null);
      return;
    }
    if (/^\d+$/.test(trimmed)) {
      const orden = Number(trimmed);
      if (orden >= 1 && orden <= tally.electors) {
        setPage(padronPage(orden, tally.perPage));
        setHighlightedOrden(orden);
        const isVoted = entriesByOrden.has(orden);
        if (
          (filter === 'voted' && !isVoted) ||
          (filter === 'remaining' && isVoted)
        ) {
          setFilter('all');
        }
        return;
      }
    }
    setHighlightedOrden(null);
  };

  const goToPage = (nextPage: number) => {
    setPage(Math.min(Math.max(1, nextPage), totalPages));
    setHighlightedOrden(null);
  };

  const handleCellClick = async (orden: number, cell: HTMLButtonElement) => {
    setRegistrationError(null);
    const focused = cell === document.activeElement;
    const entry = entriesByOrden.get(orden);
    if (entry) {
      if (focused) pendingCellFocus.current = orden;
      onRemove(entry);
      return;
    }
    const result = await onRegister(String(orden));
    if ('entry' in result) {
      if (
        focused &&
        (cell === document.activeElement ||
          (!cell.isConnected && document.activeElement === document.body))
      ) {
        pendingCellFocus.current = orden;
      }
      setRecentRegistration(result);
      setHighlightedOrden(orden);
      navigator.vibrate?.(15);
    } else setRegistrationError(result.error);
  };

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: copy.filterAll, count: tally.electors },
    { value: 'voted', label: copy.filterVoted, count: votedCount },
    { value: 'remaining', label: copy.filterRemaining, count: remainingCount },
  ];

  return (
    <Paper
      ref={section}
      component="section"
      tabIndex={-1}
      aria-labelledby={heading}
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 }, scrollMarginBottom: { md: 16 } }}
    >
      <Stack spacing={1.75}>
        <Box>
          <Stack direction="row" gap={1} alignItems="center">
            <MenuBookOutlinedIcon color="primary" fontSize="small" />
            <Typography id={heading} variant="h2" component="h2">
              {copy.padronTitle}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {copy.padronHint}
          </Typography>
        </Box>

        <TextField
          fullWidth
          size="small"
          inputRef={searchInput}
          label={copy.padronSearchLabel}
          placeholder={copy.padronSearchPlaceholder}
          value={search}
          error={searchError}
          helperText={
            searchError
              ? copy.padronSearchOutOfRange(tally.electors)
              : undefined
          }
          onChange={(event) => handleSearchChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && highlightedOrden !== null) {
              event.preventDefault();
              selectedCell.current?.focus({ preventScroll: true });
              selectedCell.current?.scrollIntoView?.({ block: 'nearest' });
            }
          }}
          inputProps={{
            inputMode: 'numeric',
            autoComplete: 'off',
            className: 'tabular-nums',
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
            endAdornment: search ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={copy.clearSearch}
                  onClick={() => {
                    handleSearchChange('');
                    searchInput.current?.focus();
                  }}
                  sx={{ minHeight: 44, minWidth: 44 }}
                >
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          }}
        />

        <Stack
          ref={filterGroup}
          direction="row"
          gap={1}
          flexWrap="wrap"
          role="group"
          aria-label={copy.padronFilterLabel}
        >
          {filters.map(({ value, label, count }) => {
            const active = filter === value;
            return (
              <Chip
                key={value}
                label={`${label} (${count})`}
                clickable
                aria-pressed={active}
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => setFilter(value)}
                className="tabular-nums"
                sx={{
                  height: 44,
                  minWidth: 44,
                  fontWeight: 650,
                  borderColor: active ? undefined : 'divider',
                }}
              />
            );
          })}
        </Stack>

        <Box
          aria-live="polite"
          sx={!activeRegistration ? { mt: '0 !important' } : undefined}
        >
          {activeRegistration && (
            <Alert
              severity="success"
              role="status"
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => {
                    onUndo(activeRegistration.entry);
                    setRecentRegistration(null);
                  }}
                >
                  {copy.undo}
                </Button>
              }
              sx={{ alignItems: 'center', '& .MuiAlert-action': { pt: 0 } }}
            >
              {copy.registered(
                activeRegistration.entry.orden,
                activeRegistration.page,
              )}
            </Alert>
          )}
        </Box>
        {registrationError && (
          <Alert severity="error">{registrationError}</Alert>
        )}

        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          aria-label={copy.padronPageNav}
          sx={{
            px: 0.5,
            py: 0.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'action.hover',
          }}
        >
          <IconButton
            aria-label={copy.previousPage}
            disabled={currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <Stack
            alignItems="center"
            spacing={0.25}
            className="tabular-nums"
            sx={{ minWidth: 0, textAlign: 'center' }}
          >
            <Typography variant="h3" component="h3">
              {copy.pageOf(currentPage, totalPages)}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              flexWrap="wrap"
              columnGap={0.75}
              rowGap={0.25}
            >
              <Typography variant="caption" color="text.secondary">
                {copy.pageRange(start, end)}
              </Typography>
              <Typography
                variant="caption"
                fontWeight={700}
                sx={{
                  px: 0.75,
                  borderRadius: 1,
                  bgcolor:
                    pageVoted > 0
                      ? alpha(theme.palette.success.main, dark ? 0.2 : 0.12)
                      : 'transparent',
                  color: pageVoted > 0 ? 'success.main' : 'text.secondary',
                }}
              >
                {copy.pageTurnout(pageVoted, pageSize)}
              </Typography>
            </Stack>
          </Stack>
          <IconButton
            aria-label={copy.nextPage}
            disabled={currentPage >= totalPages}
            onClick={() => goToPage(currentPage + 1)}
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>

        {visibleOrders.length === 0 ? (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              p: 2.5,
              bgcolor: 'action.hover',
              borderRadius: 1,
              textAlign: 'center',
            }}
          >
            {filter === 'voted' ? copy.pageEmptyVoted : copy.pageEmptyRemaining}
          </Typography>
        ) : (
          <Box
            component="ul"
            sx={{
              p: 0,
              m: 0,
              listStyle: 'none',
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(auto-fill, minmax(54px, 1fr))',
                sm: 'repeat(auto-fill, minmax(58px, 1fr))',
              },
              gap: 1,
            }}
          >
            {visibleOrders.map((orden) => {
              const entry = entriesByOrden.get(orden);
              const voted = Boolean(entry);
              const highlighted = highlightedOrden === orden;

              return (
                <Box key={orden} component="li">
                  <ButtonBase
                    ref={highlighted ? selectedCell : undefined}
                    onKeyDown={(event) => {
                      if (
                        event.repeat &&
                        (event.key === 'Enter' || event.key === ' ')
                      ) {
                        event.preventDefault();
                      }
                    }}
                    onClick={(event) =>
                      void handleCellClick(orden, event.currentTarget)
                    }
                    data-orden={orden}
                    aria-label={
                      entry
                        ? copy.padronCellVoted(orden, entry.at)
                        : copy.padronCellMissing(orden)
                    }
                    aria-pressed={voted}
                    data-highlighted={highlighted ? 'true' : undefined}
                    className="tabular-nums"
                    sx={{
                      width: '100%',
                      minHeight: 52,
                      minWidth: 48,
                      px: 0.5,
                      py: 0.5,
                      borderRadius: '10px',
                      border: '1.5px solid',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 0.125,
                      scrollMarginBottom: { md: 24 },
                      transition:
                        'background-color 120ms ease, border-color 120ms ease',
                      bgcolor: voted
                        ? alpha(theme.palette.success.main, dark ? 0.2 : 0.13)
                        : highlighted
                          ? alpha(
                              theme.palette.primary.main,
                              dark ? 0.18 : 0.08,
                            )
                          : 'background.paper',
                      borderColor: highlighted
                        ? 'primary.main'
                        : voted
                          ? alpha(
                              theme.palette.success.main,
                              dark ? 0.55 : 0.45,
                            )
                          : 'divider',
                      color: voted
                        ? dark
                          ? '#86EFAC'
                          : '#14532D'
                        : 'text.primary',
                      boxShadow: highlighted
                        ? `0 0 0 2px ${theme.palette.primary.main}`
                        : undefined,
                      '&:hover': {
                        bgcolor: voted
                          ? alpha(theme.palette.success.main, dark ? 0.28 : 0.2)
                          : 'action.hover',
                        borderColor: highlighted
                          ? 'primary.main'
                          : voted
                            ? 'success.main'
                            : 'primary.main',
                      },
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{
                        fontSize: '0.9375rem',
                        fontWeight: voted ? 750 : 550,
                        lineHeight: 1.15,
                      }}
                    >
                      {orden}
                    </Typography>
                    {entry &&
                      (entry.at !== undefined ? (
                        <Typography
                          component="span"
                          sx={{
                            fontSize: '0.625rem',
                            fontWeight: 600,
                            lineHeight: 1.1,
                            opacity: 0.85,
                          }}
                        >
                          {copy.time(entry.at)}
                        </Typography>
                      ) : (
                        <CheckIcon
                          aria-hidden="true"
                          sx={{ fontSize: 12, opacity: 0.85 }}
                        />
                      ))}
                  </ButtonBase>
                </Box>
              );
            })}
          </Box>
        )}
      </Stack>
    </Paper>
  );
}

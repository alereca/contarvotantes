import { useEffect, useId, useState } from 'react';
import ContentPasteOutlinedIcon from '@mui/icons-material/ContentPasteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import SchoolOutlinedIcon from '@mui/icons-material/SchoolOutlined';
import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  ListItemButton,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { copy } from '../copy';
import {
  applyReport,
  emptySchool,
  isSameDay,
  removeMesa,
  schoolTotals,
  STALE_AFTER,
  type School,
  type SchoolMesa,
} from '../domain/school';
import ConfirmDialog from './ConfirmDialog';
import HandTotalsDialog from './HandTotalsDialog';
import PasteDialog from './PasteDialog';
import ScanDialog from './ScanDialog';

interface SchoolViewProps {
  school: School;
  saved: boolean;
  onUpdate: (change: (school: School) => School) => void;
}

type OpenDialog = 'scan' | 'paste' | 'type' | 'clear' | SchoolMesa | null;

export default function SchoolView({
  school,
  saved,
  onUpdate,
}: SchoolViewProps) {
  const heading = useId();
  const [now, setNow] = useState(() => Date.now());
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const frame = window.requestAnimationFrame(refresh);
    const timer = window.setInterval(refresh, 30_000);
    // Timers sleep with the screen, and old numbers must not look new.
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [school]);

  const update = (change: (school: School) => School) => {
    onUpdate(change);
    close();
  };

  const totals = schoolTotals(school, now);
  const percentage = totals.electors
    ? (totals.voted / totals.electors) * 100
    : 0;

  return (
    <Paper
      component="section"
      className="no-print"
      aria-labelledby={heading}
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 } }}
    >
      <Stack direction="row" alignItems="center" gap={1}>
        <SchoolOutlinedIcon color="primary" fontSize="small" />
        <Typography id={heading} variant="h2" component="h2">
          {copy.school.title}
        </Typography>
      </Stack>
      {!saved && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          {copy.savingError}
        </Alert>
      )}
      {school.mesas.length === 0 ? (
        <Box sx={{ my: 2 }}>
          <Typography fontWeight={650}>{copy.school.empty}</Typography>
          <Typography variant="body2" color="text.secondary">
            {copy.school.emptyHint}
          </Typography>
        </Box>
      ) : (
        <>
          <Box sx={{ my: 2 }}>
            <Typography
              className="tabular-nums"
              sx={{ fontSize: '1.375rem', fontWeight: 780 }}
            >
              {copy.percent(percentage)}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              className="tabular-nums"
            >
              {copy.school.totals(totals.voted, totals.electors, totals.mesas)}
            </Typography>
          </Box>
          {totals.mesas < school.mesas.length && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {copy.school.otherDayAlert}
            </Alert>
          )}
          <List disablePadding aria-label={copy.mesas.title} sx={{ mb: 2 }}>
            {school.mesas.map((entry) => {
              const { mesa, report } = entry;
              const today = isSameDay(report.at, now);
              const stale = !today || now - report.at >= STALE_AFTER;
              return (
                <ListItem key={mesa} disablePadding divider>
                  <ListItemButton
                    aria-label={copy.school.edit(copy.mesa(mesa))}
                    aria-describedby={`${heading}-${mesa}`}
                    onClick={() => setDialog(entry)}
                    sx={{ px: 1, gap: 1, justifyContent: 'space-between' }}
                  >
                    <Box
                      id={`${heading}-${mesa}`}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto',
                        columnGap: 1,
                        color: stale ? 'text.secondary' : 'text.primary',
                      }}
                    >
                      <Typography
                        fontWeight={700}
                        sx={{ overflowWrap: 'anywhere' }}
                      >
                        {copy.mesa(mesa)}
                      </Typography>
                      <Typography
                        className="tabular-nums"
                        fontWeight={stale ? 500 : 750}
                      >
                        {report.voted} / {report.electors}
                      </Typography>
                      <Typography
                        variant="body2"
                        className="tabular-nums"
                        color="text.secondary"
                      >
                        {copy.time(report.at)} ·{' '}
                        {today
                          ? copy.school.age(report.at, now)
                          : copy.school.otherDay(report.at)}{' '}
                        · {copy.school.source[report.source]}
                      </Typography>
                      <Typography
                        variant="body2"
                        className="tabular-nums"
                        color="text.secondary"
                        textAlign="right"
                      >
                        {copy.percent((report.voted / report.electors) * 100)}
                      </Typography>
                    </Box>
                    <EditOutlinedIcon
                      fontSize="small"
                      sx={{ color: 'text.secondary' }}
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        </>
      )}
      <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>
        <Button
          variant="contained"
          startIcon={<QrCodeScannerIcon />}
          onClick={() => setDialog('scan')}
        >
          {copy.school.scan}
        </Button>
        <Button
          variant="outlined"
          startIcon={<ContentPasteOutlinedIcon />}
          onClick={() => setDialog('paste')}
        >
          {copy.school.paste}
        </Button>
        <Button
          variant="outlined"
          startIcon={<EditOutlinedIcon />}
          onClick={() => setDialog('type')}
        >
          {copy.school.type}
        </Button>
        {school.mesas.length > 0 && (
          <Button color="error" onClick={() => setDialog('clear')}>
            {copy.school.clear}
          </Button>
        )}
      </Stack>
      <Typography
        variant="caption"
        component="p"
        color="text.secondary"
        sx={{ mt: 1.5, mb: 0 }}
      >
        {copy.school.keptHint}
      </Typography>
      {dialog === 'scan' && (
        <ScanDialog school={school} onClose={close} onUpdate={onUpdate} />
      )}
      {dialog === 'paste' && (
        <PasteDialog school={school} onClose={close} onApply={update} />
      )}
      {(dialog === 'type' || (dialog && typeof dialog === 'object')) && (
        <HandTotalsDialog
          mesa={dialog === 'type' ? undefined : dialog}
          onClose={close}
          onSave={(mesa, report) =>
            update((latest) => applyReport(latest, mesa, report))
          }
          onRemove={(mesa) => update((latest) => removeMesa(latest, mesa))}
        />
      )}
      <ConfirmDialog
        open={dialog === 'clear'}
        title={copy.school.clear}
        message={copy.school.clearConfirm(school.mesas.length)}
        confirmLabel={copy.school.clear}
        onConfirm={() => update(emptySchool)}
        onCancel={close}
      />
    </Paper>
  );
}

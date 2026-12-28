import { useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { copy } from '../copy';
import {
  applyReport,
  isSafe,
  judgeScan,
  parseTotals,
  type School,
} from '../domain/school';
import { useQrScanner } from '../useQrScanner';

interface ScanDialogProps {
  school: School;
  onClose: () => void;
  onUpdate: (change: (school: School) => School) => void;
}

type Scan = ReturnType<typeof judgeScan>;
type Result = { scan: Scan; status: 'added' | 'old' | 'waiting' };

export default function ScanDialog({
  school,
  onClose,
  onUpdate,
}: ScanDialogProps) {
  const heading = useId();
  const description = useId();
  const [result, setResult] = useState<Result | null>(null);
  const [foreign, setForeign] = useState(false);

  const add = (scan: Scan) => {
    onUpdate((latest) => applyReport(latest, scan.mesa, scan.report));
    setResult({ scan, status: 'added' });
    navigator.vibrate?.(15);
  };

  const { video, state, retry } = useQrScanner(result === null, (text) => {
    const totals = parseTotals(text);
    setForeign(totals === null);
    if (!totals) return;
    const scan = judgeScan(school, totals, Date.now());
    if (scan.verdict === 'old') setResult({ scan, status: 'old' });
    else if (isSafe(scan) && !scan.otherDay) add(scan);
    else setResult({ scan, status: 'waiting' });
  });
  const blocked = state === 'denied' || state === 'failed';

  const notes = result && [
    ...(result.scan.verdict === 'otherPhone' ? [copy.qr.otherPhone] : []),
    ...(result.scan.otherDay ? [copy.qr.otherDay] : []),
    ...result.scan.warnings.map((warning) => copy.school.warnings[warning]),
  ];

  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <DialogTitle id={heading}>{copy.school.scan}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText id={description}>
            {copy.qr.scanHint}
          </DialogContentText>
          {result && notes ? (
            <Box role="status">
              <Typography
                variant="h3"
                component="p"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {copy.mesa(result.scan.mesa)}
              </Typography>
              <Typography
                className="tabular-nums"
                sx={{ fontSize: '1.375rem', fontWeight: 780 }}
              >
                {copy.school.change(
                  result.status === 'old'
                    ? undefined
                    : result.scan.previous?.voted,
                  result.scan.report.voted,
                  result.scan.report.electors,
                )}
              </Typography>
              {result.status === 'waiting' ? (
                notes.map((note) => (
                  <Alert key={note} severity="warning" sx={{ mt: 1 }}>
                    {note}
                  </Alert>
                ))
              ) : (
                <Alert
                  severity={result.status === 'added' ? 'success' : 'info'}
                  sx={{ mt: 1 }}
                >
                  {result.status === 'added' ? copy.qr.added : copy.qr.old}
                </Alert>
              )}
            </Box>
          ) : (
            <>
              <Box
                component="video"
                ref={video}
                aria-label={copy.qr.camera}
                hidden={blocked}
                sx={{
                  width: '100%',
                  aspectRatio: '1',
                  objectFit: 'cover',
                  borderRadius: 1,
                  bgcolor: '#000000',
                  '&[hidden]': { display: 'none' },
                }}
              />
              {state === 'starting' && (
                <Typography variant="body2" role="status">
                  {copy.qr.starting}
                </Typography>
              )}
              {blocked && (
                <Alert severity="error">
                  {state === 'denied' ? copy.qr.denied : copy.qr.noCamera}
                </Alert>
              )}
              {foreign && !blocked && (
                <Alert severity="warning">{copy.qr.foreign}</Alert>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button onClick={onClose}>{copy.close}</Button>
        {!result && blocked && (
          <Button variant="contained" onClick={retry}>
            {copy.qr.retry}
          </Button>
        )}
        {result && (
          <Button
            variant={result.status === 'waiting' ? 'text' : 'contained'}
            onClick={() => setResult(null)}
          >
            {copy.qr.next}
          </Button>
        )}
        {result?.status === 'waiting' && (
          <Button variant="contained" onClick={() => add(result.scan)}>
            {copy.qr.use}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

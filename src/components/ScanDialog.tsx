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
  judgeScan,
  parseTotals,
  type ScannedTotals,
  type School,
} from '../domain/school';
import { useQrScanner } from '../useQrScanner';

interface ScanDialogProps {
  onClose: () => void;
  onUpdate: (change: (school: School) => School) => void;
}

type Scan = ReturnType<typeof judgeScan>;
/** What the person saw when accepting a scan, to tell when it is another case. */
const approvalOf = ({ concerns, previous }: Scan) =>
  JSON.stringify([concerns, previous]);
type Result = {
  totals: ScannedTotals;
  scan: Scan;
  status: 'added' | 'old' | 'waiting';
};

export default function ScanDialog({ onClose, onUpdate }: ScanDialogProps) {
  const heading = useId();
  const description = useId();
  const [result, setResult] = useState<Result | null>(null);
  const [foreign, setForeign] = useState(false);

  /** Judges against the board being written, which another tab may change. */
  const consider = (totals: ScannedTotals, approval?: string) => {
    onUpdate((latest) => {
      const scan = judgeScan(latest, totals, Date.now());
      const status =
        scan.verdict === 'old'
          ? 'old'
          : scan.concerns.length === 0 || approvalOf(scan) === approval
            ? 'added'
            : 'waiting';
      setResult({ totals, scan, status });
      if (status !== 'added') return latest;
      navigator.vibrate?.(15);
      return applyReport(latest, scan.mesa, scan.report);
    });
  };

  const { video, state, retry } = useQrScanner(result === null, (text) => {
    const totals = parseTotals(text);
    setForeign(totals === null);
    if (totals) consider(totals);
  });
  const blocked = state === 'denied' || state === 'failed';

  const concerns = { ...copy.school.warnings, ...copy.qr.concerns };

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
          {result ? (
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
                result.scan.concerns.map((concern) => (
                  <Alert key={concern} severity="warning" sx={{ mt: 1 }}>
                    {concerns[concern]}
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
          <Button
            variant="contained"
            onClick={() => consider(result.totals, approvalOf(result.scan))}
          >
            {copy.qr.use}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

import { useEffect, useId, useState } from 'react';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import DonutLargeOutlinedIcon from '@mui/icons-material/DonutLargeOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import {
  Alert,
  Box,
  Button,
  Divider,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import encodeQR from 'qr';
import { copy } from '../copy';
import { encodeHandoverCode } from '../domain/handover';
import {
  buildCsvExport,
  buildJsonBackup,
  exportFilename,
  formatShareSummary,
  hourlyTurnout,
  turnoutPace,
} from '../domain/summary';
import { nextReportId } from '../domain/phone';
import { encodeTotals } from '../domain/school';
import { type Tally } from '../domain/tally';
import CircularProgressWithLabel from './CircularProgressWithLabel';
import QrDialog, { type QrCode } from './QrDialog';
import ShareMesaDialog from './ShareMesaDialog';

function downloadFile(content: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ResumenView({
  tally,
  onImport,
  onSaveMesa,
}: {
  tally: Tally;
  onImport: () => void;
  onSaveMesa: (mesa: string) => Promise<string | null>;
}) {
  const heading = useId();
  const [askingMesa, setAskingMesa] = useState<'share' | 'qr' | null>(null);
  const [code, setCode] = useState<QrCode | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [notice, setNotice] = useState<{
    message: string;
    severity: 'success' | 'error';
  } | null>(null);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const frame = window.requestAnimationFrame(refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [tally]);

  const { buckets, timestampedCount, untimestampedCount, peakCount } =
    hourlyTurnout(tally.entries);
  const { votersPerHour, projectedTurnout } = turnoutPace(tally, now);
  const voted = tally.entries.length;
  const percentage = Math.min(100, (voted / tally.electors) * 100);
  const stats = [
    { label: copy.voted, value: voted, color: 'success.main' },
    { label: copy.remaining, value: Math.max(0, tally.electors - voted) },
    { label: copy.electors, value: tally.electors },
  ];

  const share = async (mesa = tally.mesa) => {
    const text = formatShareSummary(
      { ...tally, mesa },
      new Date(),
      nextReportId(),
    );
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError')
          return;
      }
    }
    await copyText(text, copy.summaryCopied, copy.summaryCopyError);
  };

  const showQr = (mesa = tally.mesa) => {
    const at = new Date();
    try {
      const totals = encodeTotals({ ...tally, mesa }, nextReportId(), at);
      setCode({
        svg: encodeQR(totals, 'svg', { border: 4 }),
        mesa: copy.mesa(mesa),
        turnout: copy.turnoutCount(voted, tally.electors),
        time: copy.shareTime(at.getTime()),
      });
    } catch {
      setNotice({ message: copy.qr.failed, severity: 'error' });
    }
  };

  const copyText = async (text: string, success: string, error: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice({ message: success, severity: 'success' });
    } catch {
      setNotice({ message: error, severity: 'error' });
    }
  };

  const download = (extension: 'json' | 'csv') => {
    const exportedAt = new Date();
    const filename = exportFilename(tally, extension, exportedAt);
    if (extension === 'json') {
      downloadFile(
        buildJsonBackup(tally, exportedAt),
        'application/json',
        filename,
      );
    } else {
      downloadFile(
        `\uFEFF${buildCsvExport(tally)}`,
        'text/csv;charset=utf-8',
        filename,
      );
    }
  };

  return (
    <Paper
      component="section"
      className="print-summary"
      aria-labelledby={heading}
      variant="outlined"
      sx={{ p: { xs: 2, md: 2.5 } }}
    >
      <Stack direction="row" alignItems="center" gap={1}>
        <DonutLargeOutlinedIcon color="primary" fontSize="small" />
        <Typography id={heading} variant="h2" component="h2">
          {copy.summaryTitle}
        </Typography>
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        gap={2}
        sx={{ my: 2 }}
      >
        <CircularProgressWithLabel value={percentage} />
        <Box
          component="dl"
          sx={{
            m: 0,
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 0.75,
          }}
        >
          {stats.map(({ label, value, color }) => (
            <Box
              key={label}
              sx={{
                display: 'flex',
                flexDirection: 'column-reverse',
                justifyContent: 'flex-end',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                px: 0.75,
                py: 1,
                textAlign: 'center',
              }}
            >
              <Typography
                component="dt"
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', lineHeight: 1.25, minHeight: '2.5em' }}
              >
                {label}
              </Typography>
              <Typography
                component="dd"
                className="tabular-nums"
                sx={{ m: 0, color, fontSize: '1.375rem', fontWeight: 780 }}
              >
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Stack>
      <Divider />
      <Box
        component="dl"
        sx={{
          m: 0,
          my: 1.5,
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          rowGap: 0.5,
        }}
      >
        <Typography component="dt" variant="body2" color="text.secondary">
          {copy.mesaField}
        </Typography>
        <Typography
          component="dd"
          variant="body2"
          className="tabular-nums"
          sx={{ m: 0, fontWeight: 650, overflowWrap: 'anywhere' }}
        >
          {tally.mesa || copy.noMesa}
        </Typography>
        <Typography component="dt" variant="body2" color="text.secondary">
          {copy.perPage}
        </Typography>
        <Typography
          component="dd"
          variant="body2"
          className="tabular-nums"
          sx={{ m: 0, fontWeight: 650 }}
        >
          {tally.perPage}
        </Typography>
      </Box>
      <Divider />
      <Stack spacing={1} sx={{ my: 1.5 }}>
        <Typography variant="h3" component="h3">
          {copy.hourlyTurnout}
        </Typography>
        {timestampedCount === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {copy.noTimedEntries}
          </Typography>
        ) : (
          <Box
            role="img"
            aria-label={buckets
              .map(({ hour, count }) => copy.hourTurnout(hour, count))
              .join('; ')}
            sx={{
              display: 'grid',
              gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))`,
              gap: 0.25,
              textAlign: 'center',
            }}
          >
            {buckets.map(({ hour, count }, index) => (
              <Box
                key={hour}
                aria-hidden="true"
                title={copy.hourTurnout(hour, count)}
              >
                <Box
                  sx={{
                    height: 88,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'end',
                    alignItems: 'center',
                    borderBottom: 1,
                    borderColor: 'divider',
                  }}
                >
                  {count > 0 && (
                    <>
                      {buckets.length <= 12 && (
                        <Typography variant="caption" className="tabular-nums">
                          {count}
                        </Typography>
                      )}
                      <Box
                        component="svg"
                        sx={{
                          width: '72%',
                          height: `${(count / peakCount) * 75}%`,
                          color: 'primary.main',
                        }}
                      >
                        <rect
                          width="100%"
                          height="100%"
                          rx="3"
                          fill="currentColor"
                        />
                      </Box>
                    </>
                  )}
                </Box>
                {index % Math.ceil(buckets.length / 12) === 0 && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    className="tabular-nums"
                  >
                    {copy.hour(hour)}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        )}
        {untimestampedCount > 0 && (
          <Typography variant="caption" color="text.secondary">
            {copy.untimedEntries(untimestampedCount)}
          </Typography>
        )}
      </Stack>
      <Box
        component="dl"
        sx={{
          m: 0,
          mb: 1.5,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 1,
        }}
      >
        {[
          {
            label: copy.currentPace,
            value: votersPerHour === null ? '—' : copy.paceValue(votersPerHour),
          },
          {
            label: copy.projection,
            value:
              projectedTurnout === null
                ? '—'
                : copy.projectedVoters(projectedTurnout),
          },
        ].map(({ label, value }) => (
          <Box
            key={label}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}
          >
            <Typography component="dt" variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography
              component="dd"
              variant="body2"
              className="tabular-nums"
              sx={{ m: 0, fontWeight: 750 }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
      <Stack className="no-print" spacing={1.5}>
        <Button
          variant="contained"
          startIcon={<ShareOutlinedIcon />}
          onClick={() => (tally.mesa ? void share() : setAskingMesa('share'))}
        >
          {copy.shareSummary}
        </Button>
        <Button
          variant="outlined"
          startIcon={<QrCode2Icon />}
          onClick={() => (tally.mesa ? showQr() : setAskingMesa('qr'))}
        >
          {copy.qr.show}
        </Button>
        <Divider />
        <Typography variant="h3" component="h3">
          {copy.summaryExport}
        </Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyOutlinedIcon />}
            onClick={() =>
              void copyText(
                encodeHandoverCode(tally),
                copy.handover.copied,
                copy.handover.copyError,
              )
            }
          >
            {copy.handover.copy}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<UploadFileOutlinedIcon />}
            onClick={onImport}
          >
            {copy.handover.open}
          </Button>
        </Stack>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.75}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadOutlinedIcon />}
            onClick={() => download('json')}
          >
            {copy.downloadJson}
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadOutlinedIcon />}
            onClick={() => download('csv')}
          >
            {copy.downloadCsv}
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<PrintOutlinedIcon />}
            onClick={() => window.print()}
          >
            {copy.printSummary}
          </Button>
        </Stack>
      </Stack>
      {askingMesa && (
        <ShareMesaDialog
          saveLabel={
            askingMesa === 'share' ? copy.shareMesa.save : copy.qr.save
          }
          canSkip={askingMesa === 'share'}
          onClose={() => setAskingMesa(null)}
          onSave={onSaveMesa}
          onDone={(mesa) => {
            setAskingMesa(null);
            if (askingMesa === 'share') void share(mesa);
            else showQr(mesa);
          }}
        />
      )}
      {code && <QrDialog code={code} onClose={() => setCode(null)} />}
      <Snackbar
        className="no-print"
        open={notice !== null}
        autoHideDuration={5000}
        onClose={() => setNotice(null)}
        sx={{
          pointerEvents: 'none',
          bottom: { xs: 'calc(72px + env(safe-area-inset-bottom))', md: 24 },
        }}
      >
        <Alert severity={notice?.severity ?? 'success'} variant="filled">
          {notice?.message}
        </Alert>
      </Snackbar>
    </Paper>
  );
}

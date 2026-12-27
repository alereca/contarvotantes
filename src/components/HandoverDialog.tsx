import { useId, useRef, useState, type ChangeEvent } from 'react';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
} from '@mui/material';
import { copy } from '../copy';
import {
  parseHandoverInput,
  previewHandoverMerge,
  type HandoverOptions,
} from '../domain/handover';
import { type Tally } from '../domain/tally';

interface HandoverDialogProps {
  tally: Tally;
  onClose: () => void;
  onMerge: (
    incoming: Tally,
    options: HandoverOptions,
    reviewedElectors: number,
  ) => Promise<string | null>;
}

export default function HandoverDialog({
  tally,
  onClose,
  onMerge,
}: HandoverDialogProps) {
  const heading = useId();
  const description = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const readVersion = useRef(0);
  const [input, setInput] = useState('');
  const [reading, setReading] = useState(false);
  const [merging, setMerging] = useState(false);
  const [approvedElectors, setApprovedElectors] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const parsed = input.trim() && !reading ? parseHandoverInput(input) : null;
  const incoming = parsed && 'tally' in parsed ? parsed.tally : null;
  const expandElectors = approvedElectors === tally.electors;
  const preview =
    incoming && previewHandoverMerge(tally, incoming, { expandElectors });
  const displayError =
    error ?? (parsed && 'error' in parsed ? parsed.error : null);

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const version = ++readVersion.current;
    setApprovedElectors(null);
    setReading(true);
    setError(null);
    try {
      const text = await file.text();
      if (version === readVersion.current) {
        setInput(text);
        if (!text.trim()) setError(copy.handover.invalid);
      }
    } catch {
      if (version === readVersion.current) {
        setInput('');
        setError(copy.handover.readError);
      }
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  };

  const merge = async () => {
    if (!incoming || merging) return;
    setMerging(true);
    const result = await onMerge(incoming, { expandElectors }, tally.electors);
    setMerging(false);
    if (result) {
      setApprovedElectors(null);
      setError(result);
    }
  };

  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      onClose={merging ? undefined : onClose}
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <DialogTitle id={heading}>{copy.handover.open}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText id={description} sx={{ overflowWrap: 'anywhere' }}>
            {copy.handover.hint(
              tally.mesa ? copy.mesa(tally.mesa) : copy.mesas.unnamed,
            )}
          </DialogContentText>
          <TextField
            label={copy.handover.input}
            multiline
            minRows={3}
            maxRows={5}
            value={input}
            disabled={merging}
            onChange={(event) => {
              ++readVersion.current;
              setReading(false);
              setInput(event.target.value);
              setApprovedElectors(null);
              setError(null);
            }}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label={copy.handover.upload}
            hidden
            onChange={(event) => void readFile(event)}
          />
          <Button
            variant="outlined"
            disabled={merging}
            startIcon={<UploadFileOutlinedIcon />}
            onClick={() => fileInput.current?.click()}
          >
            {copy.handover.upload}
          </Button>
          {displayError && <Alert severity="error">{displayError}</Alert>}
          {preview && (
            <Alert severity="info" role="status">
              {copy.handover.preview(preview.newCount, preview.existingCount)}
            </Alert>
          )}
          {preview && preview.removedOrdenes.length > 0 && (
            <Alert severity="warning">
              {copy.handover.removals(preview.removedOrdenes)}
            </Alert>
          )}
          {preview?.mesaMismatch && (
            <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
              {copy.handover.mismatch(copy.mesa(preview.incomingMesa))}
            </Alert>
          )}
          {preview && preview.outOfRangeCount > 0 && (
            <>
              <Alert severity="warning">
                {copy.handover.outOfRange(
                  preview.outOfRangeCount,
                  tally.electors,
                  preview.highestOutOfRange,
                )}
                {!expandElectors && ` ${copy.handover.skipOutOfRange}`}
              </Alert>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={expandElectors}
                    disabled={merging}
                    onChange={(_, checked) =>
                      setApprovedElectors(checked ? tally.electors : null)
                    }
                  />
                }
                label={copy.handover.expandElectors(
                  tally.electors,
                  preview.highestOutOfRange,
                )}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={merging}>
          {copy.cancel}
        </Button>
        <Button
          variant="contained"
          disabled={
            merging ||
            !preview ||
            (preview.outOfRangeCount > 0 &&
              !expandElectors &&
              preview.newCount === 0 &&
              preview.existingCount === 0 &&
              preview.removedOrdenes.length === 0)
          }
          onClick={() => void merge()}
        >
          {copy.handover.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

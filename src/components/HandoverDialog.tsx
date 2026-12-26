import { useId, useRef, useState, type ChangeEvent } from 'react';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { copy } from '../copy';
import { parseHandoverInput, previewHandoverMerge } from '../domain/handover';
import { type Tally } from '../domain/tally';

interface HandoverDialogProps {
  tally: Tally;
  onClose: () => void;
  onMerge: (incoming: Tally) => string | null;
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
  const [error, setError] = useState<string | null>(null);
  const parsed = input.trim() && !reading ? parseHandoverInput(input) : null;
  const incoming = parsed && 'tally' in parsed ? parsed.tally : null;
  const preview = incoming && previewHandoverMerge(tally, incoming);
  const displayError =
    error ?? (parsed && 'error' in parsed ? parsed.error : null);

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const version = ++readVersion.current;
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
            onChange={(event) => {
              ++readVersion.current;
              setReading(false);
              setInput(event.target.value);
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
          {preview?.mesaMismatch && (
            <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
              {copy.handover.mismatch(copy.mesa(preview.incomingMesa))}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.cancel}</Button>
        <Button
          variant="contained"
          disabled={!incoming}
          onClick={() => {
            if (incoming) setError(onMerge(incoming));
          }}
        >
          {copy.handover.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

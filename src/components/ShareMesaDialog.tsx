import { useId, useState, type FormEvent } from 'react';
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

interface ShareMesaDialogProps {
  onClose: () => void;
  onSave: (mesa: string) => Promise<string | null>;
  onShare: (mesa: string) => void;
}

/** The school board can only place a summary that says which mesa it is. */
export default function ShareMesaDialog({
  onClose,
  onSave,
  onShare,
}: ShareMesaDialogProps) {
  const heading = useId();
  const description = useId();
  const [mesa, setMesa] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const number = mesa.trim();
    if (saving) return;
    if (!number) {
      setError(copy.school.mesaRequired);
      return;
    }
    setSaving(true);
    const result = await onSave(number);
    setSaving(false);
    if (result === null) onShare(number);
    else setError(result);
  };

  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      PaperProps={{
        component: 'form',
        onSubmit: submit,
        noValidate: true,
        elevation: 0,
        variant: 'outlined',
      }}
      onClose={saving ? undefined : onClose}
      aria-labelledby={heading}
      aria-describedby={description}
    >
      <DialogTitle id={heading}>{copy.shareMesa.title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText id={description}>
            {copy.shareMesa.hint}
          </DialogContentText>
          <TextField
            label={copy.mesaField}
            autoFocus
            value={mesa}
            inputProps={{ inputMode: 'numeric' }}
            onChange={(event) => {
              setMesa(event.target.value);
              setError(null);
            }}
          />
          {error && <Alert severity="warning">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={() => onShare('')}>
          {copy.shareMesa.skip}
        </Button>
        <Button type="submit" variant="contained" disabled={saving}>
          {copy.shareMesa.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

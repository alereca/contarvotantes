import { useId, useState, type FormEvent } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
} from '@mui/material';
import { copy } from '../copy';
import {
  emptyTally,
  getConfig,
  turnoutPercentage,
  type Mesa,
  type TallyConfig,
  type TallyStore,
} from '../domain/tally';

interface MesasDialogProps {
  store: TallyStore;
  adding: boolean;
  onClose: () => void;
  onSelect: (id: string) => Promise<string | null>;
  onCreate: (config: TallyConfig) => Promise<string | null>;
  onDelete: (mesa: Mesa) => void;
}

export default function MesasDialog({
  store,
  adding,
  onClose,
  onSelect,
  onCreate,
  onDelete,
}: MesasDialogProps) {
  const heading = useId();
  const [showForm, setShowForm] = useState(adding);
  const [config, setConfig] = useState(() => getConfig(emptyTally()));
  const [error, setError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  const change = async (operation: () => Promise<string | null>) => {
    if (changing) return;
    setChanging(true);
    setError(await operation());
    setChanging(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void change(() => onCreate(config));
  };

  return (
    <Dialog
      className="no-print"
      open
      fullWidth
      maxWidth="xs"
      onClose={onClose}
      aria-labelledby={heading}
    >
      <DialogTitle id={heading}>{copy.mesas.title}</DialogTitle>
      <DialogContent dividers>
        <List disablePadding sx={{ mb: 2 }}>
          {store.mesas.map((mesa) => {
            const { id, tally } = mesa;
            const name = tally.mesa
              ? copy.mesa(tally.mesa)
              : copy.mesas.unnamed;
            const active = id === store.activeId;
            return (
              <ListItem
                key={id}
                disablePadding
                secondaryAction={
                  store.mesas.length > 1 && (
                    <IconButton
                      edge="end"
                      aria-label={copy.mesas.deleteName(name)}
                      onClick={() => onDelete(mesa)}
                    >
                      <DeleteOutlineIcon />
                    </IconButton>
                  )
                }
              >
                <ListItemButton
                  selected={active}
                  aria-current={active ? 'true' : undefined}
                  disabled={changing}
                  onClick={() => void change(() => onSelect(id))}
                  sx={{ gap: 1, borderRadius: 1 }}
                >
                  <ListItemText
                    primary={name}
                    secondary={`${copy.turnoutCount(tally.entries.length, tally.electors)} · ${copy.percent(turnoutPercentage(tally))}`}
                    primaryTypographyProps={{
                      sx: { overflowWrap: 'anywhere' },
                    }}
                  />
                  {active && (
                    <Chip
                      label={copy.mesas.active}
                      size="small"
                      color="primary"
                    />
                  )}
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
        {showForm ? (
          <Stack component="form" onSubmit={submit} spacing={2} noValidate>
            {(
              [
                ['mesa', copy.mesaField],
                ['electors', copy.electors],
                ['perPage', copy.perPage],
              ] as const
            ).map(([field, label]) => (
              <TextField
                key={field}
                label={label}
                autoFocus={field === 'mesa'}
                value={config[field]}
                inputProps={{ inputMode: 'numeric' }}
                onChange={(event) => {
                  setConfig({ ...config, [field]: event.target.value });
                  setError(null);
                }}
              />
            ))}
            <Box>
              <Button type="submit" variant="contained" disabled={changing}>
                {copy.mesas.create}
              </Button>
            </Box>
          </Stack>
        ) : (
          <Button startIcon={<AddIcon />} onClick={() => setShowForm(true)}>
            {copy.mesas.new}
          </Button>
        )}
        {error && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.close}</Button>
      </DialogActions>
    </Dialog>
  );
}

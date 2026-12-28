import { useId, useState } from 'react';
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
  List,
  ListItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { copy } from '../copy';
import {
  applyReport,
  concernsOf,
  findMesa,
  isSafe,
  judgeRow,
  previewPaste,
  type PasteRow,
  type School,
} from '../domain/school';
import { mesaNumberKey } from '../domain/tally';

interface PasteDialogProps {
  school: School;
  onClose: () => void;
  onUpdate: (change: (school: School) => School) => void;
}

/** Names each row by what was pasted, which stays when the board changes. */
const keysOf = (rows: PasteRow[]) => {
  const seen = new Map<string, number>();
  return rows.map(({ mesa, report }) => {
    const key = JSON.stringify([mesa, report]);
    const repeat = seen.get(key) ?? 0;
    seen.set(key, repeat + 1);
    return `${key} ${repeat}`;
  });
};

export default function PasteDialog({
  school,
  onClose,
  onUpdate,
}: PasteDialogProps) {
  const heading = useId();
  const description = useId();
  const [{ text, now }, setInput] = useState({ text: '', now: 0 });
  /**
   * What the person changed, by `keysOf`; the rest follows `isSafe`. A tick
   * holds the concerns it accepted, because another tab can add one later.
   */
  const [choices, setChoices] = useState<
    Record<string, false | ReturnType<typeof concernsOf> | undefined>
  >({});
  const [numbers, setNumbers] = useState<Record<string, string>>({});

  const preview = previewPaste(school, text, now);
  const keys = keysOf(preview.rows);
  const isTicked = (row: PasteRow, key: string) => {
    const accepted = choices[key];
    if (accepted === undefined) return isSafe(row);
    return (
      accepted !== false &&
      concernsOf(row).every((concern) => accepted.includes(concern))
    );
  };
  const taken = new Set(
    preview.rows.flatMap((row, index) =>
      row.mesa !== null && isTicked(row, keys[index])
        ? [mesaNumberKey(row.mesa)]
        : [],
    ),
  );
  const rows = preview.rows.map((original, index) => {
    const key = keys[index];
    if (original.mesa !== null)
      return {
        key,
        row: original,
        unnamed: false,
        error: null,
        checked: isTicked(original, key),
      };
    const mesa = numbers[key]?.trim() ?? '';
    const row: PasteRow = mesa
      ? judgeRow(findMesa(school, mesa), { ...original, mesa }, now)
      : original;
    const error = !mesa
      ? null
      : taken.has(mesaNumberKey(mesa))
        ? copy.school.repeatedMesa
        : row.verdict === 'old'
          ? copy.school.alreadyNewer
          : null;
    const checked = !!mesa && !error && isTicked(row, key);
    if (checked) taken.add(mesaNumberKey(mesa));
    return { key, row, unnamed: true, error, checked };
  });
  const chosen = rows.filter(({ checked }) => checked);
  const mesaCount = new Set(chosen.map(({ row }) => mesaNumberKey(row.mesa!)))
    .size;

  const apply = () => {
    let applied = false;
    onUpdate((latest) => {
      // Another tab may have moved on. Then the preview shows the new board.
      const changed = chosen.some(({ row }) => {
        const accepted = concernsOf(row);
        const next = judgeRow(findMesa(latest, row.mesa!), row, now);
        return concernsOf(next).some((concern) => !accepted.includes(concern));
      });
      if (changed) return latest;
      applied = true;
      return chosen.reduce(
        (board, { row }) =>
          judgeRow(findMesa(board, row.mesa!), row, now).verdict === 'old'
            ? board
            : applyReport(board, row.mesa!, row.report),
        latest,
      );
    });
    if (applied) onClose();
  };

  const messages = [
    preview.oldCount > 0 && copy.school.old(preview.oldCount),
    preview.otherDayCount > 0 && copy.school.skippedDay(preview.otherDayCount),
    preview.unreadableCount > 0 &&
      copy.school.unreadable(preview.unreadableCount),
  ].filter((message) => message !== false);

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
      <DialogTitle id={heading}>{copy.school.paste}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText id={description}>
            {copy.school.pasteHint}
          </DialogContentText>
          <TextField
            label={copy.school.pasteInput}
            multiline
            minRows={3}
            maxRows={5}
            value={text}
            onChange={(event) => {
              setInput({ text: event.target.value, now: Date.now() });
              setChoices({});
              setNumbers({});
            }}
          />
          {text.trim() && rows.length === 0 && (
            <Alert severity={messages.length ? 'info' : 'error'} role="status">
              {messages.length
                ? copy.school.nothingNew
                : copy.school.nothingFound}
            </Alert>
          )}
          {preview.undated && (
            <Alert severity="warning">{copy.school.undated}</Alert>
          )}
          {rows.length > 0 && (
            <List disablePadding aria-label={copy.school.pasteInput}>
              {rows.map((entry) => {
                const { key, row, unnamed, error, checked } = entry;
                const name =
                  row.mesa === null
                    ? copy.mesas.unnamed
                    : copy.mesa(row.mesa.trim());
                const notes = [
                  row.verdict === 'otherPhone' && copy.school.otherPhone(name),
                  ...row.warnings.map(
                    (warning) => copy.school.warnings[warning],
                  ),
                ].filter((note) => note !== false);
                return (
                  <ListItem
                    key={key}
                    disableGutters
                    divider
                    sx={{ display: 'block' }}
                  >
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={checked}
                          disabled={row.mesa === null || error !== null}
                          onChange={(_, value) =>
                            setChoices({
                              ...choices,
                              [key]: value && concernsOf(row),
                            })
                          }
                        />
                      }
                      label={
                        <>
                          <Typography
                            component="span"
                            variant="body2"
                            fontWeight={700}
                            sx={{ overflowWrap: 'anywhere' }}
                          >
                            {name}
                          </Typography>{' '}
                          <Typography
                            component="span"
                            variant="body2"
                            className="tabular-nums"
                          >
                            {copy.school.change(
                              row.previous?.voted,
                              row.report.voted,
                              row.report.electors,
                            )}{' '}
                            · {copy.time(row.report.at)}
                          </Typography>
                        </>
                      }
                    />
                    {unnamed && (
                      <TextField
                        label={copy.mesaField}
                        size="small"
                        fullWidth
                        value={numbers[key] ?? ''}
                        error={error !== null}
                        helperText={error}
                        inputProps={{ inputMode: 'numeric' }}
                        onChange={(event) => {
                          setNumbers({ ...numbers, [key]: event.target.value });
                          // A tick was about the mesa that was there before.
                          setChoices({ ...choices, [key]: undefined });
                        }}
                        sx={{ my: 1 }}
                      />
                    )}
                    {!error &&
                      notes.map((note) => (
                        <Typography
                          key={note}
                          variant="body2"
                          color="warning.main"
                          sx={{ pl: 4 }}
                        >
                          {note}
                        </Typography>
                      ))}
                  </ListItem>
                );
              })}
            </List>
          )}
          {messages.map((message) => (
            <Typography key={message} variant="body2" color="text.secondary">
              {message}
            </Typography>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{copy.cancel}</Button>
        <Button
          variant="contained"
          disabled={chosen.length === 0}
          onClick={apply}
        >
          {copy.school.confirm(mesaCount)}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

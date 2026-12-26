import BackspaceOutlinedIcon from '@mui/icons-material/BackspaceOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { Box, Button } from '@mui/material';
import { copy } from '../copy';

interface NumericKeypadProps {
  canRegister: boolean;
  onDigit: (digit: string) => void;
  onErase: () => void;
  onRegister: () => void;
}

const keySx = {
  color: 'text.primary',
  borderColor: 'divider',
  bgcolor: 'background.paper',
  minHeight: 56,
  fontSize: '1.375rem',
  fontWeight: 700,
  '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
  '&:active': { bgcolor: 'action.selected' },
};

export default function NumericKeypad({
  canRegister,
  onDigit,
  onErase,
  onRegister,
}: NumericKeypadProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: 1,
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      {'123456789'.split('').map((digit) => (
        <Button
          key={digit}
          variant="outlined"
          className="tabular-nums"
          sx={keySx}
          onClick={() => onDigit(digit)}
        >
          {digit}
        </Button>
      ))}
      <Button
        variant="outlined"
        aria-label={copy.eraseDigit}
        sx={keySx}
        onClick={onErase}
      >
        <BackspaceOutlinedIcon fontSize="small" />
      </Button>
      <Button
        variant="outlined"
        className="tabular-nums"
        sx={keySx}
        onClick={() => onDigit('0')}
      >
        0
      </Button>
      <Button
        variant="contained"
        disabled={!canRegister}
        onClick={onRegister}
        sx={{ minHeight: 56, px: 0.5, gap: 0.5 }}
      >
        <CheckIcon sx={{ fontSize: '1.125rem' }} /> {copy.register}
      </Button>
    </Box>
  );
}

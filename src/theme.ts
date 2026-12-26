import { createTheme, type PaletteMode } from '@mui/material';

export const THEME_KEY = 'contarvotantes:theme';
export const DARK_MODE_QUERY = '(prefers-color-scheme: dark)';

export const createAppTheme = (mode: PaletteMode) => {
  const dark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      background: {
        default: dark ? '#0B1120' : '#F8FAFC',
        paper: dark ? '#111827' : '#FFFFFF',
      },
      divider: dark ? '#1E293B' : '#E2E8F0',
      primary: dark
        ? { main: '#818CF8', contrastText: '#0B1120' }
        : { main: '#3730A3', dark: '#312E81', light: '#4F46E5' },
      success: { main: dark ? '#4ADE80' : '#15803D' },
      warning: { main: dark ? '#FBBF24' : '#B45309' },
      error: {
        main: dark ? '#F87171' : '#B91C1C',
        contrastText: dark ? '#0B1120' : '#FFFFFF',
      },
      text: {
        primary: dark ? '#F1F5F9' : '#0F172A',
        secondary: dark ? '#A5B4C8' : '#475569',
      },
    },
    spacing: 8,
    shape: { borderRadius: 12 },
    typography: {
      fontFamily:
        "'Inter Variable', Inter, system-ui, -apple-system, sans-serif",
      h1: { fontSize: '1.125rem', fontWeight: 750, letterSpacing: '-0.025em' },
      h2: { fontSize: '1.375rem', fontWeight: 750, letterSpacing: '-0.035em' },
      h3: { fontSize: '1rem', fontWeight: 700, letterSpacing: '-0.02em' },
      button: { fontWeight: 650, textTransform: 'none' },
    },
    components: {
      MuiButtonBase: {
        styleOverrides: {
          root: ({ theme }) => ({
            '&.Mui-focusVisible': {
              outline: `2px solid ${theme.palette.primary.main}`,
              outlineOffset: 2,
            },
          }),
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { minHeight: 48, minWidth: 48 } },
      },
      MuiIconButton: {
        styleOverrides: { root: { minHeight: 48, minWidth: 48 } },
      },
      MuiPaper: {
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiDialog: {
        defaultProps: { PaperProps: { elevation: 0, variant: 'outlined' } },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: { minHeight: 56, gap: 3 },
          label: {
            fontSize: '0.75rem',
            fontWeight: 650,
            '&.Mui-selected': { fontSize: '0.75rem' },
          },
        },
      },
    },
  });
};

import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 900,
      lg: 1200,
      xl: 1536,
    },
  },
  palette: {
    mode: 'dark',
    primary: {
      main: '#E53935',
      light: '#FF6F60',
      dark: '#AB000D',
    },
    secondary: {
      main: '#1a1a1a',
    },
    background: {
      default: '#0f0f0f',
      paper: '#161616',
    },
    text: {
      primary: '#f0f0f0',
      secondary: '#909090',
    },
    divider: 'rgba(255,255,255,0.08)',
    action: {
      hover: 'rgba(255,255,255,0.04)',
      selected: 'rgba(229,57,53,0.08)',
    },
  },
  typography: {
    fontFamily: "'Inter', 'Roboto', sans-serif",
    h1: {
      fontWeight: 700,
      letterSpacing: '-0.025em',
      fontSize: '2.5rem',
      '@media (min-width:600px)': { fontSize: '3rem' },
      '@media (min-width:900px)': { fontSize: '3.5rem' },
    },
    h2: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
      fontSize: '2rem',
      '@media (min-width:600px)': { fontSize: '2.5rem' },
      '@media (min-width:900px)': { fontSize: '3rem' },
    },
    h3: {
      fontWeight: 700,
      letterSpacing: '-0.015em',
      fontSize: '1.75rem',
      '@media (min-width:600px)': { fontSize: '2.25rem' },
      '@media (min-width:900px)': { fontSize: '2.5rem' },
    },
    h4: {
      fontWeight: 700,
      letterSpacing: '-0.01em',
      fontSize: '1.5rem',
      '@media (min-width:600px)': { fontSize: '1.75rem' },
      '@media (min-width:900px)': { fontSize: '2rem' },
    },
    h5: {
      fontWeight: 600,
      letterSpacing: '-0.005em',
      fontSize: '1.2rem',
      '@media (min-width:600px)': { fontSize: '1.4rem' },
    },
    h6: {
      fontWeight: 600,
      letterSpacing: '-0.005em',
      fontSize: '1rem',
      '@media (min-width:600px)': { fontSize: '1.15rem' },
    },
    body1: {
      fontSize: '0.875rem',
      lineHeight: 1.6,
      '@media (min-width:600px)': { fontSize: '1rem' },
    },
    body2: {
      fontSize: '0.75rem',
      lineHeight: 1.5,
      '@media (min-width:600px)': { fontSize: '0.875rem' },
    },
    caption: {
      fontSize: '0.7rem',
      letterSpacing: '0.01em',
      '@media (min-width:600px)': { fontSize: '0.75rem' },
    },
    subtitle1: {
      fontWeight: 500,
      letterSpacing: '-0.005em',
    },
    subtitle2: {
      fontWeight: 500,
    },
    button: {
      fontWeight: 600,
      letterSpacing: '0.01em',
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '*': {
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.15) transparent',
        },
        '*::-webkit-scrollbar': {
          width: '6px',
          height: '6px',
        },
        '*::-webkit-scrollbar-track': {
          background: 'transparent',
        },
        '*::-webkit-scrollbar-thumb': {
          background: 'rgba(255,255,255,0.15)',
          borderRadius: '3px',
        },
        '*::-webkit-scrollbar-thumb:hover': {
          background: 'rgba(255,255,255,0.3)',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
          fontWeight: 600,
          letterSpacing: '0.01em',
          padding: '8px 16px',
          transition: 'all 0.15s ease',
          '@media (min-width:600px)': { padding: '9px 20px' },
        },
        sizeLarge: {
          padding: '10px 22px',
          '@media (min-width:600px)': { padding: '11px 26px' },
        },
        sizeSmall: {
          padding: '4px 10px',
          borderRadius: 6,
        },
        contained: {
          '&:hover': {
            transform: 'translateY(-1px)',
            boxShadow: '0 4px 16px rgba(229,57,53,0.35)',
          },
          '&:active': {
            transform: 'translateY(0)',
          },
        },
        outlined: {
          borderColor: 'rgba(255,255,255,0.15)',
          '&:hover': {
            borderColor: 'rgba(255,255,255,0.3)',
            backgroundColor: 'rgba(255,255,255,0.04)',
          },
        },
        text: {
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,0.04)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#161616',
          backgroundImage: 'none',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: 12,
          boxShadow: 'none',
          transition: 'all 0.2s ease',
          '&:hover': {
            backgroundColor: '#1e1e1e',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
            transform: 'translateY(-2px)',
          },
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: {
        root: {
          '&:hover .MuiCardActionArea-focusHighlight': {
            opacity: 0,
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 500,
          fontSize: '0.72rem',
          letterSpacing: '0.01em',
        },
        sizeSmall: {
          height: 22,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: 'rgba(255,255,255,0.08)',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: '#1a1a1a',
          backgroundImage: 'none',
          border: '1px solid rgba(255,255,255,0.09)',
          borderRadius: 16,
          boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
          margin: '16px',
          '@media (min-width:600px)': { margin: '32px' },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1.1rem',
          fontWeight: 600,
          letterSpacing: '-0.01em',
          padding: '20px 24px 12px',
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '8px 24px 16px',
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: '12px 24px 20px',
          gap: 8,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: 'rgba(255,255,255,0.04)',
            borderRadius: 10,
            fontSize: '0.9rem',
            transition: 'all 0.15s ease',
            '& fieldset': {
              borderColor: 'rgba(255,255,255,0.1)',
              transition: 'border-color 0.15s ease',
            },
            '&:hover fieldset': {
              borderColor: 'rgba(255,255,255,0.2)',
            },
            '&.Mui-focused': {
              backgroundColor: 'rgba(255,255,255,0.06)',
            },
            '&.Mui-focused fieldset': {
              borderColor: 'rgba(229,57,53,0.7)',
              borderWidth: '1px',
            },
          },
          '& .MuiInputBase-root': {
            fontSize: '0.875rem',
            '@media (min-width:600px)': { fontSize: '0.95rem' },
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(255,255,255,0.04)',
          borderRadius: 10,
          '& fieldset': {
            borderColor: 'rgba(255,255,255,0.1)',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          transition: 'all 0.15s ease',
          padding: '8px',
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,0.08)',
          },
          '@media (min-width:600px)': { padding: '10px' },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: '1px 8px',
          width: 'calc(100% - 16px)',
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,0.05)',
          },
          '&.Mui-selected': {
            backgroundColor: 'rgba(229,57,53,0.1)',
            borderLeft: '3px solid #E53935',
            paddingLeft: '13px',
            '&:hover': {
              backgroundColor: 'rgba(229,57,53,0.14)',
            },
          },
          '&:not(.Mui-selected)': {
            borderLeft: '3px solid transparent',
            paddingLeft: '13px',
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 44,
        },
        indicator: {
          height: 3,
          borderRadius: '3px 3px 0 0',
          backgroundColor: '#E53935',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          fontSize: '0.9rem',
          letterSpacing: '0',
          minHeight: 44,
          padding: '8px 16px',
          transition: 'color 0.15s ease',
          '&.Mui-selected': {
            fontWeight: 600,
            color: '#f0f0f0',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-root': {
            backgroundColor: 'transparent',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            fontWeight: 600,
            fontSize: '0.75rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#909090',
            padding: '10px 16px',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          padding: '10px 16px',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 0.15s ease',
          '&:last-child td': {
            borderBottom: 'none',
          },
        },
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: {
          color: '#E53935',
          height: 3,
          '&:hover .MuiSlider-thumb': {
            opacity: 1,
          },
        },
        track: {
          height: 3,
          border: 'none',
        },
        rail: {
          height: 3,
          opacity: 0.3,
          backgroundColor: 'rgba(255,255,255,0.3)',
        },
        thumb: {
          width: 12,
          height: 12,
          opacity: 0,
          transition: 'opacity 0.15s ease',
          '&:hover, &.Mui-active': {
            opacity: 1,
            boxShadow: '0 0 0 8px rgba(229,57,53,0.16)',
          },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
    MuiSnackbar: {
      styleOverrides: {
        root: {
          '& .MuiPaper-root': {
            borderRadius: 10,
          },
        },
      },
    },
    MuiCircularProgress: {
      styleOverrides: {
        root: {
          color: '#E53935',
        },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(255,255,255,0.07)',
          borderRadius: 8,
        },
      },
    },
  },
})

export default theme

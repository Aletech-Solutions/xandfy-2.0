import React from 'react'
import { Button } from '@mui/material'

/**
 * TV-friendly button with focus support
 */
export const TVButton = ({ focused, children, onClick, variant = 'contained', startIcon, disabled, fullWidth, sx = {} }) => {
  return (
    <Button
      variant={variant}
      onClick={onClick}
      startIcon={startIcon}
      disabled={disabled}
      fullWidth={fullWidth}
      sx={{
        minHeight: 56,
        fontSize: '1.1rem',
        fontWeight: 600,
        outline: focused ? '4px solid #fff' : 'none',
        outlineOffset: '4px',
        transform: focused ? 'scale(1.05)' : 'scale(1)',
        transition: 'all 0.2s ease',
        boxShadow: focused ? '0 6px 24px rgba(229,57,53,0.5)' : 'none',
        ...sx,
      }}
    >
      {children}
    </Button>
  )
}

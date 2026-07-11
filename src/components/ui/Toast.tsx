'use client';

import { createContext, useContext, useState, ReactNode } from 'react';
import toast, { Toaster, ToastOptions } from 'react-hot-toast';

interface ToastContextType {
  show: (message: string, options?: ToastOptions) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const show = (message: string, options?: ToastOptions) => {
    return toast(message, {
      duration: 4000,
      style: {
        background: '#1A1A2E',
        color: '#FDFBF7',
        borderRadius: '12px',
        padding: '16px',
        fontSize: '14px',
        fontWeight: '500',
      },
      success: {
        iconTheme: {
          primary: '#2E7D32',
          secondary: '#FDFBF7',
        },
      },
      error: {
        iconTheme: {
          primary: '#D32F2F',
          secondary: '#FDFBF7',
        },
      },
      ...options,
    });
  };

  const dismiss = (id: string) => {
    toast.dismiss(id);
  };

  return (
    <ToastContext.Provider value={{ show, dismiss }}>
      {children}
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: {
            background: '#1A1A2E',
            color: '#FDFBF7',
            borderRadius: '12px',
            padding: '16px',
            fontSize: '14px',
            fontWeight: '500',
          },
          success: {
            iconTheme: {
              primary: '#2E7D32',
              secondary: '#FDFBF7',
            },
          },
          error: {
            iconTheme: {
              primary: '#D32F2F',
              secondary: '#FDFBF7',
            },
          },
        }}
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
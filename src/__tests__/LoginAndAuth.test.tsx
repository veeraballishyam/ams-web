import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { FaultSimProvider } from '../context/FaultSimContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function renderAt(path = '/login') {
  return render(
    <ThemeProvider>
      <FaultSimProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </FaultSimProvider>
    </ThemeProvider>
  );
}

describe('Authentication & Route Protection', () => {
  it('redirects unauthenticated users from protected routes to login', () => {
    renderAt('/dashboard');
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('rejects wrong password with a clear 401 error message', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.type(screen.getByLabelText(/email address/i), 'admin@ams.demo');
    await user.type(screen.getByLabelText('Password'), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in to assetflow/i }));

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
  });

  it('blocks Employee sign-in and instructs them to use the Android app', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.click(screen.getByText(/employee@ams\.demo/i));
    await user.click(screen.getByRole('button', { name: /sign in to assetflow/i }));

    expect(await screen.findByText(/use the ams android app/i)).toBeInTheDocument();
  });

  it('allows Administrator to sign in and view reconciled dashboard counts', async () => {
    const user = userEvent.setup();
    renderAt('/login');

    await user.click(screen.getByText(/admin@ams\.demo/i));
    await user.click(screen.getByRole('button', { name: /sign in to assetflow/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /inventory dashboard/i })).toBeInTheDocument();
    });
    expect(await screen.findByText(/reconciled:/i)).toBeInTheDocument();
  });
});

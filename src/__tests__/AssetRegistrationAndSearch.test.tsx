import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { FaultSimProvider } from '../context/FaultSimContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { mockApi } from '../api/mockDb';

function renderAuthenticatedApp(path: string) {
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

describe('UI Integration: Registration Form & Asset Detail RBAC', () => {
  it('omits status field on registration form and shows 409 conflict inline preserving input', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    const user = userEvent.setup();
    renderAuthenticatedApp('/assets/new');

    expect(await screen.findByRole('heading', { name: /register new asset/i })).toBeInTheDocument();
    // Status field must NOT exist on registration form
    expect(screen.queryByLabelText(/^status$/i)).not.toBeInTheDocument();

    const tagInput = screen.getByPlaceholderText('LAP-0009');
    await user.type(tagInput, 'LAP-0001'); // Duplicate!
    await user.type(screen.getByLabelText(/serial number/i), 'SN-UNIQ-1234');
    await user.type(screen.getByLabelText(/make \/ manufacturer/i), 'Apple');
    await user.type(screen.getByLabelText(/^model/i), 'MacBook Test');
    await user.type(screen.getByLabelText(/purchase date/i), '2026-01-01');
    await user.type(screen.getByLabelText(/warranty end date/i), '2029-01-01');

    await user.click(screen.getByRole('button', { name: /register asset/i }));

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
    // Typed value preserved!
    expect(tagInput).toHaveValue('LAP-0001');
  });

  it('shows Edit button to Admin but hides Allocate/Lost buttons on Asset Detail', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    renderAuthenticatedApp('/assets/ast-1');

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /edit asset/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /^allocate$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mark as lost/i })).not.toBeInTheDocument();
  });

  it('shows Coordinator lifecycle buttons on Available asset and hides Edit button', async () => {
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    renderAuthenticatedApp('/assets/ast-1');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^allocate$/i })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /transfer/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send for repair/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /request disposal/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mark as lost/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit asset/i })).not.toBeInTheDocument();
  });

  it('blocks Coordinator from accessing Admin-only Categories & Locations page (403)', async () => {
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    renderAuthenticatedApp('/admin/taxonomy');

    expect(await screen.findByText(/http 403 · forbidden/i)).toBeInTheDocument();
  });
});

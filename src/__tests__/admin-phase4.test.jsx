import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AdminProductsPage from '../pages/admin/AdminProductsPage';
import AdminProductFormPage from '../pages/admin/AdminProductFormPage';
import { ToastContext } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const mockToast = {
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  actionToast: vi.fn(),
};

const mockAuthAdmin = {
  user: { name: 'المدير العام', email: 'admin@wex.sd', role: 'admin' },
  isAdmin: true,
  isStaff: true,
  logout: vi.fn(),
};

describe('Phase 4: Products List & Multi-Section Product Form Unit Tests', () => {
  it('AdminProductsPage renders title, add button, and initial skeleton/controls', () => {
    const html = renderToStaticMarkup(
      <AuthContext.Provider value={mockAuthAdmin}>
        <ToastContext.Provider value={mockToast}>
          <MemoryRouter>
            <AdminProductsPage />
          </MemoryRouter>
        </ToastContext.Provider>
      </AuthContext.Provider>
    );

    expect(html).toContain('إدارة المنتجات والأجهزة');
    expect(html).toContain('إضافة منتج جديد');
  });

  it('AdminProductFormPage renders the single-page form with all five sections and the save bar', () => {
    const html = renderToStaticMarkup(
      <AuthContext.Provider value={mockAuthAdmin}>
        <ToastContext.Provider value={mockToast}>
          <MemoryRouter initialEntries={['/admin/products/new']}>
            <Routes>
              <Route path="/admin/products/new" element={<AdminProductFormPage />} />
            </Routes>
          </MemoryRouter>
        </ToastContext.Provider>
      </AuthContext.Provider>
    );
    expect(html).toContain('إضافة جهاز جديد');
    ['نوع المنتج', 'المعلومات الأساسية', 'الصور', 'المواصفات', 'إضافات', 'كما سيظهر للعميل'].forEach((l) => expect(html).toContain(l));
    ['حواسيب', 'هواتف', 'ملحقات'].forEach((l) => expect(html).toContain(l));
    expect(html).toContain('إجراءات أخرى'); // save as draft sits in the bar's more menu
    expect(html).toContain('جهاز جديد');
    expect(html).toContain('لا تظهر للعملاء');
  });
});

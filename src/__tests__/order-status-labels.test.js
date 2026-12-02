import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { orderStatusLabel, FALLBACK_STATUS_LABELS, ORDER_STATUS_KEYS_ALL } from '../utils/orderStatusLabels';
import { deriveOrderUiState, ORDER_STATUS_LABELS, ORDER_STATUSES } from '../utils/orderState';
import { getOrderStatusInfo } from '../utils/formatters';
import { statusMeta } from '../features/orders/eventTypes';

const contractPath = resolve(__dirname, '../../../wex-api/docs/contracts/order-statuses.json');
const contract = existsSync(contractPath) ? JSON.parse(readFileSync(contractPath, 'utf8')) : null;
const statuses = contract ? contract.definitions.status.enum : Object.values(ORDER_STATUSES);

describe('order status labels: the API label wins, one tiny fallback map', () => {
  it.each(statuses)('%s uses the API status_label when present', (status) => {
    expect(orderStatusLabel({ status, status_label: 'نص من الخادم' })).toBe('نص من الخادم');
    expect(getOrderStatusInfo(status, 'نص من الخادم').label).toBe('نص من الخادم');
  });

  it.each(statuses)('%s falls back to the pinned label when the API label is missing', (status) => {
    const expected = contract ? contract['x-labels'][status] : FALLBACK_STATUS_LABELS[status];
    expect(expected).toBeTruthy();
    expect(orderStatusLabel({ status })).toBe(expected);
    expect(getOrderStatusInfo(status).label).toBe(expected);
    expect(statusMeta(status).label).toBe(expected);
    expect(ORDER_STATUS_LABELS[status]).toBe(expected);
  });

  it('the fallback map and the status list cover exactly the same statuses', () => {
    expect(Object.keys(FALLBACK_STATUS_LABELS).sort()).toEqual([...ORDER_STATUS_KEYS_ALL].sort());
    expect([...statuses].sort()).toEqual([...ORDER_STATUS_KEYS_ALL].sort());
  });

  it('unknown status shows the raw value, never an invented word', () => {
    expect(orderStatusLabel({ status: 'weird' })).toBe('weird');
    expect(orderStatusLabel(null)).toBe('—');
  });

  it('the customer order stage label follows the API label for a settled status', () => {
    const o = { status: 'confirmed', status_label: 'تم التأكيد (من الخادم)', payment: {} };
    expect(deriveOrderUiState(o).label).toBe('تم التأكيد (من الخادم)');
    const c = { status: 'ready_for_pickup', status_label: 'جاهز (من الخادم)' };
    expect(deriveOrderUiState(c).label).toBe('جاهز (من الخادم)');
  });
});

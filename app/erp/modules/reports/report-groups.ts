// Category labels communicate purpose without changing Student Guide §3.7 order.
const CATEGORY_BY_CODE: Record<string, string> = {
  'top-customers': 'Sales performance',
  'top-products': 'Sales performance',
  'top-sales': 'Sales performance',
  'product-master-list': 'Catalogue',
  'active-employees': 'People',
  'all-employees': 'People',
  'employee-job-history': 'People',
};

export function reportCategory(code: string) {
  return CATEGORY_BY_CODE[code] ?? 'Other';
}

/** What a report asks for before it runs, shown on the directory so users know what to expect. */
const CRITERIA_BY_CODE: Record<string, string> = {
  'top-customers': 'Date range and Top N',
  'top-products': 'Date range and Top N',
  'top-sales': 'Date range and Top N',
  'product-master-list': 'No criteria',
  'active-employees': 'No criteria',
  'all-employees': 'No criteria',
  'employee-job-history': 'Choose an employee',
};

export function reportCriteriaHint(code: string) {
  return CRITERIA_BY_CODE[code] ?? 'No criteria';
}

/** Report columns that hold numbers: right-aligned with tabular numerals (DESIGN.md §8). */
export const NUMERIC_REPORT_COLUMNS = new Set(['rank', 'totalQuantity']);
/** Columns holding YYYY-MM-DD calendar dates. */
export const DATE_REPORT_COLUMNS = new Set(['salesDate', 'birthDate', 'hireDate', 'separationDate', 'effectiveDate']);
/** Record key columns rendered as row headers. */
export const KEY_REPORT_COLUMNS = new Set(['customerNo', 'productCode', 'employeeNo', 'transactionNo', 'effectiveDate']);
/** Status columns rendered as text badges. */
export const STATUS_REPORT_COLUMNS = new Set(['employmentStatus', 'recordStatus']);

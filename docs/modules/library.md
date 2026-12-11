# Library Management Module (`backend/src/modules/library`)

## 1. Overview & Multi-Lingual Catalog

The Library Management module provides physical asset tracking, multi-lingual bibliographic cataloging, student and staff patron management, concurrency-safe book circulation, automated overdue fine assessments, and inventory stock-taking for schools, colleges, and madrasas.

### 1.1 Multi-Lingual Support

The catalog accommodates diverse institutional curricula across Bangladesh:

- **Languages Supported:** `BANGLA` (Unicode), `ARABIC` (Madrasa Hadith/Fiqh/Tafsir collections), `ENGLISH`, and `OTHER`.
- UTF-8 normalization preserves diacritics and complex script conjuncts for book titles, author names, and subjects.

### 1.2 Integer Minor Units for Monetary Values

Book replacement values, lost processing charges, and daily overdue fines are strictly tracked in integer minor units (`BigInt` / poisha):

- Daily overdue fine rate (e.g., 500 poisha = 5.00 BDT/day).
- Lost copy processing fee (e.g., 5000 poisha = 50.00 BDT).
- Book replacement cost (`book.price`).

---

## 2. Membership & Loan Policies

### 2.1 Member Types & Limits

Patrons are categorized as either `STUDENT` or `STAFF`:

- **Students:** Restricted to a conservative loan limit (default: 2 books) and loan period (default: 14 days).
- **Staff / Teachers:** Extended loan quotas (default: 5 books) and duration (default: 30 days).
- System verifies active membership status (`ACTIVE`) and checks current active loans against `maxBooksAllowed` before issuing.

```
+---------------+-------------------+--------------------+-------------------+
|  Member Type  | Max Books Allowed | Loan Period (Days) | Max Renewals      |
+---------------+-------------------+--------------------+-------------------+
|  STUDENT      | 2 books           | 14 days            | 2 times           |
|  STAFF        | 5 books           | 30 days            | 2 times           |
+---------------+-------------------+--------------------+-------------------+
```

---

## 3. Concurrency-Safe Circulation

### 3.1 Race Condition Prevention During Issue

To prevent double-issuance of the same physical copy when multiple staff members or barcode scanners process items simultaneously:

1. `LibraryCirculationService.issueBook` uses atomic conditional updates:
   ```ts
   const updated = await tx.libraryCopy.updateMany({
     where: {
       tenantId: principal.tenantId,
       id: copy.id,
       status: 'AVAILABLE',
     },
     data: {
       status: 'ISSUED',
     },
   });
   if (updated.count === 0) {
     throw new ConflictException('Copy is no longer available for issue.');
   }
   ```
2. If two concurrent requests target the same copy, one transaction succeeds with `count = 1` while the other receives `count = 0` and is immediately rejected with HTTP 409 Conflict without dirty writes.

### 3.2 Overdue Fine Engine

Upon returning a borrowed copy:

1. Return date is compared against `dueDate`.
2. Overdue days are calculated. If overdue days exceed the configured grace period (e.g., 2 days grace):
   $$\text{Billable Days} = \text{Overdue Days} - \text{Grace Period}$$
   $$\text{Fine Amount} = \text{Billable Days} \times \text{Daily Fine Rate}$$
3. If returned on time or within the grace period, fine is zero poisha.
4. Fines are recorded on the issue record and can be settled through the institutional finance/fee collection system.

### 3.3 Lost / Damaged Book Protocol

When a patron reports a book lost or returns a severely damaged copy:

- The copy status transitions to `LOST` or `DAMAGED`.
- The patron is assessed:
  $$\text{Total Assessment} = \text{Book Replacement Price} + \text{Lost Processing Fee}$$
- Recorded in the issue ledger for reimbursement tracking.

---

## 4. Inventory & Stock-Taking

The module provides an automated stock-taking endpoint (`GET /library/reports/stock-taking`):

- **Total Titles:** Unique bibliographic records in the catalog.
- **Total Physical Copies:** Total accessioned items across all shelves.
- **Available Copies:** Physical items ready for loan.
- **Issued Copies:** Books currently in circulation.
- **Damaged & Lost:** Count of damaged copies in repair and lost copies.
- **Overdue Count:** Active loans past their due date.
- **Pending Fines:** Total accrued unpaid overdue fines in poisha.

---

## 5. Security & Isolation

### 5.1 Row-Level Security

All 7 library tables (`library_categories`, `library_books`, `library_copies`, `library_members`, `library_issues`, `library_reservations`, `library_fine_rules`) have RLS enabled and forced:

```sql
ALTER TABLE "library_books" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "library_books" FORCE ROW LEVEL SECURITY;

CREATE POLICY "library_books_tenant_isolation" ON "library_books"
  FOR ALL
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
```

### 5.2 Composite Foreign Keys

Cross-tenant references are strictly prevented by composite foreign keys referencing `(tenant_id, id)` on all relational links (e.g. `(tenant_id, book_id)`, `(tenant_id, copy_id)`, `(tenant_id, member_id)`).

---

## 6. REST API & Permissions

| Method  | Endpoint                           | Permission       | Description                                                       |
| :------ | :--------------------------------- | :--------------- | :---------------------------------------------------------------- |
| `POST`  | `/library/categories`              | `library.manage` | Create book category / Dewey classification                       |
| `GET`   | `/library/categories`              | `library.read`   | List categories                                                   |
| `POST`  | `/library/books`                   | `library.manage` | Add bibliographic book record                                     |
| `GET`   | `/library/books`                   | `library.read`   | Paginated book search (`q`, `categoryId`, `language`)             |
| `GET`   | `/library/books/:id`               | `library.read`   | Book details with physical barcoded copies                        |
| `POST`  | `/library/books/:id/copies`        | `library.manage` | Accession physical copies with barcodes (max 200)                 |
| `PATCH` | `/library/copies/:id/status`       | `library.manage` | Update copy status/condition (`DAMAGED`, `LOST`, etc.)            |
| `POST`  | `/library/members`                 | `library.manage` | Register student or staff library member                          |
| `GET`   | `/library/members`                 | `library.manage` | Paginated search of library members (`q`, `memberType`)           |
| `GET`   | `/library/members/:id`             | `library.read`   | Fetch member profile & active issued books                        |
| `POST`  | `/library/circulation/issue`       | `library.issue`  | Concurrency-safe book issue                                       |
| `POST`  | `/library/circulation/return`      | `library.issue`  | Return book and assess overdue fines                              |
| `POST`  | `/library/circulation/renew`       | `library.issue`  | Renew loan (up to 2 renewals)                                     |
| `POST`  | `/library/circulation/lost`        | `library.issue`  | Assess lost book replacement fee                                  |
| `POST`  | `/library/circulation/settle-fine` | `library.issue`  | Collect or waive assessed overdue/lost fines                      |
| `GET`   | `/library/circulation/issues`      | `library.read`   | Paginated circulation ledger (non-staff scoped to own membership) |
| `POST`  | `/library/rules/fines`             | `library.manage` | Configure daily fine rate, grace days & lost fee                  |
| `GET`   | `/library/rules/fines`             | `library.read`   | Read configured fine rules                                        |
| `GET`   | `/library/reports/stock-taking`    | `library.manage` | Generate library inventory & pending fine report                  |

All HTTP responses pass through `serializeLibraryPayload` so Prisma `BigInt` minor-unit fields are JSON-safe with consistent `priceMinorUnits`, `lostProcessingFeeMinorUnits`, and `fineMinorUnits` keys.

---

## 7. Frontend Architecture (`frontend/src/app/(dashboard)/dashboard/library`)

- `page.tsx`: Container coordinating live library APIs, filters, notifications, and sharp PeopleDesk tabs (`#2E7D32`/`#EDF7EE`).
- `_components/types.ts`: Shared TypeScript contracts, paginated extractors, and BDT minor-unit formatting.
- `_components/LibrarySummaryCards.tsx`: Live KPI cards sourced from `/library/reports/stock-taking` and catalog/member totals.
- `_components/LibraryCatalogTab.tsx`: Category & book forms, live search/filters, and physical copy barcode/status inspector modal.
- `_components/LibraryMembersTab.tsx`: Student/teacher member registration and searchable directory.
- `_components/LibraryCirculationTab.tsx`: Issue workflow, searchable ledger, return/renew/report-lost, and fine collection/waiver actions.
- `_components/LibraryRulesTab.tsx`: Late-fine configuration form and live category inventory summary.

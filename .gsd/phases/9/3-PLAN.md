# Phase 9.3 Plan: Transport (Live GPS), Library, Hostel & Cashless RFID Canteen POS

## Goal

Implement operational modules: transport route allocation with live GPS coordinates, library book issue/return with fines, hostel room allocation, and cashless RFID canteen POS.

## Tasks

1. Add Prisma Models:
   - `TransportVehicle`: Bus number, capacity, driver name, driver phone, live GPS coordinates (`currentLat`, `currentLng`, `lastGpsUpdate`).
   - `TransportRoute`: Route name, stops JSON, monthly fee.
   - `StudentTransport`: Student to route allocation.
   - `LibraryBook`: ISBN, title, author, category, totalCopies, availableCopies.
   - `BookIssue`: Issue date, dueDate, returnDate, fineAmount, status (`ISSUED | RETURNED | OVERDUE`).
   - `HostelRoom`: Hostel name, roomNo, capacity, occupied, fee.
   - `CanteenWallet`: Student RFID card number, balance, dailyLimit.
   - `CanteenMenuItem`: Item name, category, price, isAvailable.
   - `CanteenOrder`: Order total, studentId, items JSON, paymentStatus (`PAID`).
2. Operational Services & Unit Tests:
   - Live GPS update endpoint for transport vehicles.
   - Library book issue & return with automatic overdue fine calculation.
   - Cashless Canteen POS order processing verifying wallet balance and daily limits.
   - Verification with unit tests, oxlint, and build.

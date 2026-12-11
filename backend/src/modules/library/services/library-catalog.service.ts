import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { type LibraryBookLanguage, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  AddBookCopiesDto,
  CreateLibraryBookDto,
  CreateLibraryCategoryDto,
  UpdateCopyStatusDto,
} from '../dto/book.dto.js';
import type { LibraryBook, LibraryCategory, LibraryCopy } from '@prisma/client';

@Injectable()
export class LibraryCatalogService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createCategory(
    tenantId: string,
    dto: CreateLibraryCategoryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryCategory> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.libraryCategory.findUnique({
        where: { tenantId_code: { tenantId, code: dto.code } },
      });

      if (existing) {
        throw new ConflictException(`Category code ${dto.code} already exists`);
      }

      const cat = await tx.libraryCategory.create({
        data: {
          tenantId,
          name: dto.name,
          code: dto.code,
          description: dto.description ?? null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_CATEGORY_CREATED',
        entityType: 'LIBRARY_CATEGORY',
        entityId: cat.id,
        newValues: { name: cat.name, code: cat.code },
      });

      return cat;
    });
  }

  async listCategories(tenantId: string): Promise<LibraryCategory[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.libraryCategory.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });
    });
  }

  async createBook(
    tenantId: string,
    dto: CreateLibraryBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryBook> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cat = await tx.libraryCategory.findFirst({
        where: { tenantId, id: dto.categoryId },
      });

      if (!cat) {
        throw new NotFoundException(`Category ${dto.categoryId} not found`);
      }

      const book = await tx.libraryBook.create({
        data: {
          tenantId,
          title: dto.title,
          titleBn: dto.titleBn ?? null,
          titleAr: dto.titleAr ?? null,
          author: dto.author,
          publisher: dto.publisher ?? null,
          isbn: dto.isbn ?? null,
          publicationYear: dto.publicationYear ?? null,
          edition: dto.edition ?? null,
          language: dto.language,
          categoryId: dto.categoryId,
          callNumber: dto.callNumber ?? null,
          shelfLocation: dto.shelfLocation ?? null,
          price: BigInt(dto.priceMinorUnits),
          totalCopies: 0,
          availableCopies: 0,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_BOOK_CREATED',
        entityType: 'LIBRARY_BOOK',
        entityId: book.id,
        newValues: { title: book.title, author: book.author, isbn: book.isbn },
      });

      return book;
    });
  }

  async addBookCopies(
    tenantId: string,
    bookId: string,
    dto: AddBookCopiesDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryCopy[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const book = await tx.libraryBook.findFirst({
        where: { tenantId, id: bookId },
      });

      if (!book) {
        throw new NotFoundException(`Book ${bookId} not found`);
      }

      const createdCopies: LibraryCopy[] = [];
      const prefix = dto.barcodePrefix || 'ACC';

      for (let i = 0; i < dto.numberOfCopies; i++) {
        const uniqueSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const barcode = `${prefix}-${book.title
          .slice(0, 4)
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, 'X')}-${Date.now().toString().slice(-4)}-${uniqueSuffix}`;

        const copy = await tx.libraryCopy.create({
          data: {
            tenantId,
            bookId,
            barcode,
            status: 'AVAILABLE',
            condition: dto.condition ?? 'GOOD',
          },
        });
        createdCopies.push(copy);
      }

      await tx.libraryBook.update({
        where: { tenantId_id: { tenantId, id: bookId } },
        data: {
          totalCopies: { increment: dto.numberOfCopies },
          availableCopies: { increment: dto.numberOfCopies },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_COPIES_ADDED',
        entityType: 'LIBRARY_BOOK',
        entityId: bookId,
        newValues: {
          count: dto.numberOfCopies,
          firstBarcode: createdCopies[0]?.barcode,
        },
      });

      return createdCopies;
    });
  }

  async updateCopyStatus(
    tenantId: string,
    copyId: string,
    dto: UpdateCopyStatusDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryCopy> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const copy = await tx.libraryCopy.findFirst({
        where: { tenantId, id: copyId },
      });

      if (!copy) {
        throw new NotFoundException(`Copy ${copyId} not found`);
      }

      const updated = await tx.libraryCopy.update({
        where: { tenantId_id: { tenantId, id: copyId } },
        data: {
          status: dto.status,
          ...(dto.condition ? { condition: dto.condition } : {}),
          ...(dto.damageNotes !== undefined ? { damageNotes: dto.damageNotes } : {}),
          ...(dto.status === 'LOST' ? { lostAt: new Date() } : {}),
        },
      });

      // Recalculate available copies for book
      const available = await tx.libraryCopy.count({
        where: { tenantId, bookId: copy.bookId, status: 'AVAILABLE' },
      });

      await tx.libraryBook.update({
        where: { tenantId_id: { tenantId, id: copy.bookId } },
        data: { availableCopies: available },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_COPY_STATUS_UPDATED',
        entityType: 'LIBRARY_COPY',
        entityId: copyId,
        oldValues: { status: copy.status },
        newValues: { status: dto.status },
      });

      return updated;
    });
  }

  async searchBooks(
    tenantId: string,
    query?: {
      q?: string | undefined;
      categoryId?: string | undefined;
      language?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ): Promise<{ data: LibraryBook[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.LibraryBookWhereInput = { tenantId };

      if (query?.categoryId) where.categoryId = query.categoryId;
      if (query?.language) where.language = query.language as LibraryBookLanguage;

      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { titleBn: { contains: search, mode: 'insensitive' } },
          { titleAr: { contains: search, mode: 'insensitive' } },
          { author: { contains: search, mode: 'insensitive' } },
          { isbn: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.libraryBook.findMany({
          where,
          include: {
            category: true,
            _count: { select: { copies: true } },
          },
          orderBy: { title: 'asc' },
          skip,
          take: limit,
        }),
        tx.libraryBook.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  async getBookDetails(
    tenantId: string,
    bookId: string,
  ): Promise<LibraryBook & { copies: LibraryCopy[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const book = await tx.libraryBook.findFirst({
        where: { tenantId, id: bookId },
        include: {
          category: true,
          copies: {
            orderBy: { barcode: 'asc' },
          },
        },
      });

      if (!book) {
        throw new NotFoundException(`Book ${bookId} not found`);
      }

      return book;
    });
  }
}

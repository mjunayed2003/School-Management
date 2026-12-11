import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  RequireTimetablePermission,
  TimetablePermissionGuard,
} from './guards/timetable-permission.guard.js';
import { RoomShiftService } from './services/room-shift.service.js';
import { TeacherAvailabilityService } from './services/teacher-availability.service.js';
import { TeachingLoadService } from './services/teaching-load.service.js';
import { SubstituteTeacherService } from './services/substitute-teacher.service.js';
import { TimetableService } from './services/timetable.service.js';
import { CreateRoomDto } from './dto/room.dto.js';
import { CreatePeriodDto, CreateShiftDto } from './dto/shift.dto.js';
import { SetTeacherAvailabilityDto } from './dto/teacher-availability.dto.js';
import { CreateTeachingLoadDto } from './dto/teaching-load.dto.js';
import {
  AddTimetableSlotDto,
  CreateTimetableDto,
  PublishTimetableDto,
  UpdateTimetableSlotDto,
} from './dto/timetable.dto.js';
import { AssignSubstituteDto } from './dto/substitute.dto.js';
import { GenerateTimetableDto } from './dto/generator.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('timetable')
export class TimetableController {
  constructor(
    @Inject(RoomShiftService)
    private readonly roomShiftService: RoomShiftService,
    @Inject(TeacherAvailabilityService)
    private readonly availabilityService: TeacherAvailabilityService,
    @Inject(TeachingLoadService)
    private readonly teachingLoadService: TeachingLoadService,
    @Inject(SubstituteTeacherService)
    private readonly substituteService: SubstituteTeacherService,
    @Inject(TimetableService)
    private readonly timetableService: TimetableService,
  ) {}

  // ==========================================================================
  // Rooms
  // ==========================================================================

  @Post('rooms')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async createRoom(@Req() req: RequestWithPrincipal, @Body() dto: CreateRoomDto) {
    const principal = req.user!;
    return this.roomShiftService.createRoom(principal.tenantId, dto);
  }

  @Get('rooms')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listRooms(@Req() req: RequestWithPrincipal, @Query('roomType') roomType?: string) {
    const principal = req.user!;
    return this.roomShiftService.listRooms(principal.tenantId, roomType);
  }

  @Get('rooms/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getRoom(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.roomShiftService.getRoomById(principal.tenantId, id);
  }

  @Delete('rooms/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteRoom(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.roomShiftService.deleteRoom(principal.tenantId, id);
  }

  // ==========================================================================
  // Shifts & Periods
  // ==========================================================================

  @Post('shifts')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async createShift(@Req() req: RequestWithPrincipal, @Body() dto: CreateShiftDto) {
    const principal = req.user!;
    return this.roomShiftService.createShift(principal.tenantId, dto);
  }

  @Get('shifts')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listShifts(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.roomShiftService.listShifts(principal.tenantId);
  }

  @Post('shifts/:id/periods')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async addPeriod(
    @Req() req: RequestWithPrincipal,
    @Param('id') shiftId: string,
    @Body() dto: CreatePeriodDto,
  ) {
    const principal = req.user!;
    return this.roomShiftService.addPeriod(principal.tenantId, shiftId, dto);
  }

  @Get('shifts/:id/periods')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listPeriods(@Req() req: RequestWithPrincipal, @Param('id') shiftId: string) {
    const principal = req.user!;
    return this.roomShiftService.listPeriods(principal.tenantId, shiftId);
  }

  @Delete('shifts/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteShift(@Req() req: RequestWithPrincipal, @Param('id') shiftId: string) {
    const principal = req.user!;
    return this.roomShiftService.deleteShift(principal.tenantId, shiftId);
  }

  @Delete('shifts/periods/:periodId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deletePeriod(@Req() req: RequestWithPrincipal, @Param('periodId') periodId: string) {
    const principal = req.user!;
    return this.roomShiftService.deletePeriod(principal.tenantId, periodId);
  }

  // ==========================================================================
  // Teacher Availability
  // ==========================================================================

  @Post('teacher-availability')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async setTeacherAvailability(
    @Req() req: RequestWithPrincipal,
    @Body() dto: SetTeacherAvailabilityDto,
  ) {
    const principal = req.user!;
    return this.availabilityService.setAvailability(principal.tenantId, dto);
  }

  @Get('teacher-availability')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listTeacherAvailability(
    @Req() req: RequestWithPrincipal,
    @Query('teacherId') teacherId?: string,
  ) {
    const principal = req.user!;
    return this.availabilityService.listTeacherAvailabilities(principal.tenantId, teacherId);
  }

  @Delete('teacher-availability/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteTeacherAvailability(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.availabilityService.deleteAvailability(principal.tenantId, id);
  }

  // ==========================================================================
  // Teaching Loads
  // ==========================================================================

  @Post('teaching-loads')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async createTeachingLoad(@Req() req: RequestWithPrincipal, @Body() dto: CreateTeachingLoadDto) {
    const principal = req.user!;
    return this.teachingLoadService.createTeachingLoad(principal.tenantId, dto);
  }

  @Get('teaching-loads')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listTeachingLoads(
    @Req() req: RequestWithPrincipal,
    @Query('academicYearId') academicYearId?: string,
    @Query('sectionId') sectionId?: string,
  ) {
    const principal = req.user!;
    return this.teachingLoadService.listTeachingLoads(
      principal.tenantId,
      academicYearId,
      sectionId,
    );
  }

  @Delete('teaching-loads/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteTeachingLoad(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.teachingLoadService.deleteTeachingLoad(principal.tenantId, id);
  }

  // ==========================================================================
  // Substitutions (MUST be before :id routes)
  // ==========================================================================

  @Get('substitutes')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('substitute.assign')
  async listSubstitutes(@Req() req: RequestWithPrincipal, @Query('date') date?: string) {
    const principal = req.user!;
    return this.substituteService.listSubstitutes(principal.tenantId, date);
  }

  @Get('substitutes/suggest')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('substitute.assign')
  async suggestSubstitutes(
    @Req() req: RequestWithPrincipal,
    @Query('date') date: string,
    @Query('periodId') periodId: string,
    @Query('subjectId') subjectId?: string,
  ) {
    if (!date || !periodId) {
      throw new BadRequestException('date and periodId query parameters are required');
    }
    const principal = req.user!;
    return this.substituteService.findAvailableSubstitutes(principal.tenantId, {
      date,
      periodId,
      subjectId,
    });
  }

  @Post('substitutes/assign')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('substitute.assign')
  async assignSubstitute(@Req() req: RequestWithPrincipal, @Body() dto: AssignSubstituteDto) {
    const principal = req.user!;
    return this.substituteService.assignSubstituteTeacher(principal.tenantId, dto, principal);
  }

  @Delete('substitutes/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('substitute.assign')
  async cancelSubstitute(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.substituteService.cancelSubstitute(principal.tenantId, id, principal);
  }

  // ==========================================================================
  // Scoped Routine Views (MUST be before :id routes)
  // ==========================================================================

  @Get('view/teacher/:teacherId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getTeacherRoutine(@Req() req: RequestWithPrincipal, @Param('teacherId') teacherId: string) {
    const principal = req.user!;
    return this.timetableService.getTeacherRoutine(principal.tenantId, teacherId, principal);
  }

  @Get('view/section/:sectionId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getSectionRoutine(@Req() req: RequestWithPrincipal, @Param('sectionId') sectionId: string) {
    const principal = req.user!;
    return this.timetableService.getSectionRoutine(principal.tenantId, sectionId, principal);
  }

  // ==========================================================================
  // Timetables & Generator
  // ==========================================================================

  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async createTimetable(@Req() req: RequestWithPrincipal, @Body() dto: CreateTimetableDto) {
    const principal = req.user!;
    return this.timetableService.createTimetable(principal.tenantId, dto, principal);
  }

  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listTimetables(
    @Req() req: RequestWithPrincipal,
    @Query('academicYearId') academicYearId?: string,
    @Query('status') status?: string,
  ) {
    const principal = req.user!;
    return this.timetableService.listTimetables(principal.tenantId, academicYearId, status);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getTimetable(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.timetableService.getTimetableById(principal.tenantId, id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteTimetable(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.timetableService.deleteTimetable(principal.tenantId, id);
  }

  @Post(':id/generate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async generateRoutine(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: Partial<GenerateTimetableDto>,
  ) {
    const principal = req.user!;
    return this.timetableService.generateDraftTimetable(
      principal.tenantId,
      { ...dto, timetableId: id },
      principal,
      true,
    );
  }

  @Post(':id/slots')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async addSlot(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: AddTimetableSlotDto,
  ) {
    const principal = req.user!;
    return this.timetableService.addSlot(principal.tenantId, id, dto, principal);
  }

  @Put(':id/slots/:slotId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async updateSlot(
    @Req() req: RequestWithPrincipal,
    @Param('slotId') slotId: string,
    @Body() dto: UpdateTimetableSlotDto,
  ) {
    const principal = req.user!;
    return this.timetableService.updateSlot(principal.tenantId, slotId, dto, principal);
  }

  @Delete(':id/slots/:slotId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.manage')
  async deleteSlot(@Req() req: RequestWithPrincipal, @Param('slotId') slotId: string) {
    const principal = req.user!;
    return this.timetableService.deleteSlot(principal.tenantId, slotId, principal);
  }

  @Post(':id/publish')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TimetablePermissionGuard)
  @RequireTimetablePermission('timetable.publish')
  async publishTimetable(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: PublishTimetableDto,
  ) {
    const principal = req.user!;
    return this.timetableService.publishTimetable(principal.tenantId, id, dto, principal);
  }
}

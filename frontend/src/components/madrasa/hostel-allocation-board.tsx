'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export interface HostelBed {
  id: string;
  bedNumber: string;
  isOccupied: boolean;
  studentId?: string;
  studentName?: string;
  studentRoll?: number;
  allocatedAt?: string;
}

export interface HostelRoom {
  id: string;
  roomNumber: string;
  floor: number;
  capacity: number;
  beds: HostelBed[];
}

export interface HostelBuilding {
  id: string;
  name: string;
  rooms: HostelRoom[];
}

export interface HostelAllocationBoardProps {
  buildings?: HostelBuilding[];
  onAllocateBed: (bedId: string, studentId: string) => Promise<void> | void;
  onTransferBed: (
    currentBedId: string,
    targetBedId: string,
    reason: string,
  ) => Promise<void> | void;
  onVacateBed: (bedId: string, reason: string) => Promise<void> | void;
  availableStudents?: Array<{ id: string; name: string; roll: number }>;
}

export function HostelAllocationBoard({
  buildings,
  onAllocateBed,
  onTransferBed,
  onVacateBed,
  availableStudents,
}: HostelAllocationBoardProps) {
  const { bi } = useDashboardI18n();

  const resolvedBuildings: HostelBuilding[] = buildings ?? [
    {
      id: 'bld-1',
      name: bi('Darul Arqam Hall', 'দারুল আরকাম ছাত্রাবাস (Darul Arqam Hall)'),
      rooms: [
        {
          id: 'rm-101',
          roomNumber: bi('101 (Floor 1)', '১০১ (Floor 1)'),
          floor: 1,
          capacity: 4,
          beds: [
            {
              id: 'bed-1',
              bedNumber: bi('101-A', '১০১-ক'),
              isOccupied: true,
              studentId: 'stu-10',
              studentName: bi('Abdullah Bin Yusuf', 'আব্দুল্লাহ বিন ইউসুফ'),
              studentRoll: 101,
              allocatedAt: '2025-01-05',
            },
            {
              id: 'bed-2',
              bedNumber: bi('101-B', '১০১-খ'),
              isOccupied: true,
              studentId: 'stu-11',
              studentName: bi('Muhammad Ubaida', 'মুহাম্মদ উবাইদা'),
              studentRoll: 102,
              allocatedAt: '2025-01-06',
            },
            {
              id: 'bed-3',
              bedNumber: bi('101-C', '১০১-গ'),
              isOccupied: false, // VACANT
            },
            {
              id: 'bed-4',
              bedNumber: bi('101-D', '১০১-ঘ'),
              isOccupied: false, // VACANT
            },
          ],
        },
        {
          id: 'rm-102',
          roomNumber: bi('102 (Floor 1)', '১০২ (Floor 1)'),
          floor: 1,
          capacity: 2,
          beds: [
            {
              id: 'bed-5',
              bedNumber: bi('102-A', '১০২-ক'),
              isOccupied: true,
              studentId: 'stu-12',
              studentName: bi('Hasan Mahmud', 'হাসান মাহমুদ'),
              studentRoll: 103,
              allocatedAt: '2025-01-08',
            },
            {
              id: 'bed-6',
              bedNumber: bi('102-B', '১০২-খ'),
              isOccupied: false, // VACANT
            },
          ],
        },
      ],
    },
  ];

  const resolvedAvailableStudents = availableStudents ?? [
    { id: 'stu-15', name: bi('Saeed Bin Zayed', 'সাঈদ বিন যায়েদ'), roll: 105 },
    { id: 'stu-16', name: bi('Mahbubur Rahman', 'মাহবুবুর রহমান'), roll: 106 },
  ];

  const [selectedBuildingId, setSelectedBuildingId] = useState(resolvedBuildings[0]?.id || '');
  const [allocateModalBed, setAllocateModalBed] = useState<HostelBed | null>(null);
  const [transferModalBed, setTransferModalBed] = useState<HostelBed | null>(null);
  const [vacateModalBed, setVacateModalBed] = useState<HostelBed | null>(null);

  // Form states
  const [studentIdToAllocate, setStudentIdToAllocate] = useState(
    resolvedAvailableStudents[0]?.id || '',
  );
  const [targetBedIdForTransfer, setTargetBedIdForTransfer] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const currentBuilding =
    resolvedBuildings.find((b) => b.id === selectedBuildingId) || resolvedBuildings[0];

  // All vacant beds across current building for transfer target
  const allVacantBeds: Array<{ id: string; label: string }> = [];
  resolvedBuildings.forEach((b) => {
    b.rooms.forEach((r) => {
      r.beds.forEach((bed) => {
        if (!bed.isOccupied) {
          allVacantBeds.push({
            id: bed.id,
            label: `${b.name} > ${bi('Room', 'রুম')} ${r.roomNumber} > ${bi('Bed', 'বেড')} ${bed.bedNumber}`,
          });
        }
      });
    });
  });

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateModalBed) return;
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      await onAllocateBed(allocateModalBed.id, studentIdToAllocate);
      setAllocateModalBed(null);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to allocate bed.', 'বেড বরাদ্দ ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModalBed || !targetBedIdForTransfer) return;
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      await onTransferBed(transferModalBed.id, targetBedIdForTransfer, actionReason);
      setTransferModalBed(null);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to transfer bed.', 'বেড স্থানান্তর ব্যর্থ হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVacateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacateModalBed) return;
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      await onVacateBed(
        vacateModalBed.id,
        actionReason ||
          bi('Leaving hostel or course completion', 'ছাত্রাবাস ত্যাগ বা কোর্স সমাপ্তি'),
      );
      setVacateModalBed(null);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : bi('Failed to vacate bed.', 'বেড খালি করতে সমস্যা হয়েছে।'),
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Building Selector */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <span>🛏️</span>{' '}
            {bi(
              'Hostel Room & Bed Allocation Board',
              'ছাত্রাবাস রুম ও বেড বণ্টন বোর্ড (Hostel Allocation Board)',
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {bi(
              'Duplicate allocation guard active: A student cannot be allocated more than one bed at the same time.',
              'দ্বৈত বরাদ্দ প্রতিরোধ সক্রিয়: একজন শিক্ষার্থী একই সময়ে একটির বেশি বেড বরাদ্দ পেতে পারে না।',
            )}
          </p>
        </div>

        <div className="w-full sm:w-64">
          <Select
            label={bi('Select Building', 'ভবন নির্বাচন (Building)')}
            value={selectedBuildingId}
            onChange={(e) => setSelectedBuildingId(e.target.value)}
            options={resolvedBuildings.map((b) => ({ value: b.id, label: b.name }))}
          />
        </div>
      </div>

      {/* Stats Summary */}
      {currentBuilding && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
            <span className="text-xs text-slate-500 font-medium">
              {bi('Total Rooms', 'মোট রুম সংখ্যা')}
            </span>
            <p className="text-lg font-bold text-slate-800">{currentBuilding.rooms.length}</p>
          </div>
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
            <span className="text-xs text-slate-500 font-medium">
              {bi('Total Bed Capacity', 'মোট বেড ধারণক্ষমতা')}
            </span>
            <p className="text-lg font-bold text-slate-800">
              {currentBuilding.rooms.reduce((acc, r) => acc + r.beds.length, 0)}
            </p>
          </div>
          <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200 shadow-xs">
            <span className="text-xs text-emerald-700 font-medium">
              {bi('Available Beds', 'খালি বেড (Available)')}
            </span>
            <p className="text-lg font-bold text-emerald-700">
              {currentBuilding.rooms.reduce(
                (acc, r) => acc + r.beds.filter((b) => !b.isOccupied).length,
                0,
              )}
            </p>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 shadow-xs">
            <span className="text-xs text-blue-700 font-medium">
              {bi('Occupied Beds', 'বরাদ্দকৃত বেড (Occupied)')}
            </span>
            <p className="text-lg font-bold text-blue-700">
              {currentBuilding.rooms.reduce(
                (acc, r) => acc + r.beds.filter((b) => b.isOccupied).length,
                0,
              )}
            </p>
          </div>
        </div>
      )}

      {/* Visual Rooms and Beds Grid */}
      <div className="space-y-4">
        {currentBuilding?.rooms.map((room) => (
          <div
            key={room.id}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-base">🚪</span>
                <h4 className="text-sm font-bold text-slate-800">
                  {bi('Room', 'রুম')} {room.roomNumber}
                </h4>
                <span className="text-xs text-slate-500">
                  ({bi('Capacity:', 'ধারণক্ষমতা:')} {room.capacity} | {bi('Occupied:', 'ব্যবহৃত:')}{' '}
                  {room.beds.filter((b) => b.isOccupied).length})
                </span>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {bi(`Floor ${room.floor}`, `ফ্লোর ${room.floor}`)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {room.beds.map((bed) => (
                <div
                  key={bed.id}
                  className={`p-3 rounded-xl border transition flex flex-col justify-between ${
                    bed.isOccupied
                      ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                      : 'bg-emerald-50/50 border-dashed border-emerald-300 text-emerald-900'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-white border border-slate-200">
                        {bi('Bed', 'বেড')} {bed.bedNumber}
                      </span>
                      {bed.isOccupied ? (
                        <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">
                          {bi('Occupied', 'বরাদ্দকৃত')}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                          {bi('Vacant', 'খালি')}
                        </span>
                      )}
                    </div>

                    {bed.isOccupied ? (
                      <div className="space-y-0.5 my-1">
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">
                          {bed.studentName}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {bi('Roll:', 'রোল:')} {bed.studentRoll}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {bi('Allocated:', 'বরাদ্দ:')} {bed.allocatedAt}
                        </p>
                      </div>
                    ) : (
                      <div className="my-3 text-center">
                        <p className="text-xs text-emerald-700 font-medium">
                          {bi('Ready for allocation', 'বেডটি বরাদ্দের জন্য প্রস্তুত')}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 flex gap-1.5">
                    {bed.isOccupied ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setTransferModalBed(bed);
                            setTargetBedIdForTransfer(allVacantBeds[0]?.id || '');
                            setActionReason('');
                          }}
                          className="flex-1 py-1 text-[11px] font-semibold bg-white hover:bg-blue-100 text-blue-700 border border-blue-300 rounded transition"
                        >
                          {bi('Transfer', 'স্থানান্তর')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVacateModalBed(bed);
                            setActionReason('');
                          }}
                          className="py-1 px-2 text-[11px] font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 rounded transition"
                        >
                          {bi('Vacate', 'খালি')}
                        </button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="w-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => {
                          setAllocateModalBed(bed);
                          setStudentIdToAllocate(resolvedAvailableStudents[0]?.id || '');
                        }}
                      >
                        {bi('+ Allocate', '+ বরাদ্দ দিন')}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 1. Allocate Modal */}
      {allocateModalBed && (
        <Modal
          isOpen={true}
          onClose={() => setAllocateModalBed(null)}
          title={bi(
            `Allocate Bed: ${allocateModalBed.bedNumber}`,
            `বেড বরাদ্দ (Allocate Bed: ${allocateModalBed.bedNumber})`,
          )}
          description={bi(
            'Allocate bed to a residential student. Duplicate allocation is prohibited.',
            'নতুন আবাসিক শিক্ষার্থীকে বেড বরাদ্দ দিন। দ্বৈত বরাদ্দ নিষিদ্ধ।',
          )}
        >
          <form onSubmit={handleAllocateSubmit} className="space-y-4">
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded text-xs">
                {errorMessage}
              </div>
            )}
            <div>
              <Select
                label={bi('Select Student', 'শিক্ষার্থী নির্বাচন করুন')}
                value={studentIdToAllocate}
                onChange={(e) => setStudentIdToAllocate(e.target.value)}
                options={resolvedAvailableStudents.map((s) => ({
                  value: s.id,
                  label: `${bi(`Roll ${s.roll}`, `রোল ${s.roll}`)} - ${s.name}`,
                }))}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAllocateModalBed(null)}
                disabled={isProcessing}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isProcessing}>
                {bi('Confirm Allocation', 'বরাদ্দ নিশ্চিত করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 2. Transfer Modal */}
      {transferModalBed && (
        <Modal
          isOpen={true}
          onClose={() => setTransferModalBed(null)}
          title={bi(
            `Transfer Bed: ${transferModalBed.bedNumber}`,
            `বেড স্থানান্তর (Transfer Bed: ${transferModalBed.bedNumber})`,
          )}
          description={bi(
            `Move ${transferModalBed.studentName} (Roll ${transferModalBed.studentRoll}) to another vacant bed.`,
            `${transferModalBed.studentName} (রোল ${transferModalBed.studentRoll}) এর বেড অন্য খালি বেডে পরিবর্তন করুন।`,
          )}
        >
          <form onSubmit={handleTransferSubmit} className="space-y-4">
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded text-xs">
                {errorMessage}
              </div>
            )}
            <div>
              <Select
                label={bi('Select Target Vacant Bed', 'গন্তব্য খালি বেড নির্বাচন করুন')}
                value={targetBedIdForTransfer}
                onChange={(e) => setTargetBedIdForTransfer(e.target.value)}
                options={allVacantBeds.map((b) => ({ value: b.id, label: b.label }))}
                required
              />
            </div>
            <div>
              <Textarea
                label={bi('Reason for Transfer', 'স্থানান্তরের কারণ')}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={bi(
                  'e.g., Health convenience or room renovation...',
                  'যেমন: স্বাস্থ্যগত সুবিধা বা রুম সংস্কারের কারণে...',
                )}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransferModalBed(null)}
                disabled={isProcessing}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isProcessing}>
                {bi('Complete Transfer', 'স্থানান্তর সম্পন্ন করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 3. Vacate Modal */}
      {vacateModalBed && (
        <Modal
          isOpen={true}
          onClose={() => setVacateModalBed(null)}
          title={bi(
            `Vacate Bed: ${vacateModalBed.bedNumber}`,
            `বেড খালি ঘোষণা (Vacate Bed: ${vacateModalBed.bedNumber})`,
          )}
          description={bi(
            `Release ${vacateModalBed.studentName}'s allocation and mark this bed vacant.`,
            `${vacateModalBed.studentName}-এর বরাদ্দ বাতিল করে বেডটি উন্মুক্ত করুন।`,
          )}
        >
          <form onSubmit={handleVacateSubmit} className="space-y-4">
            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded text-xs">
                {errorMessage}
              </div>
            )}
            <div>
              <Textarea
                label={bi('Reason for Vacating Bed', 'বেড ছেড়ে দেওয়ার কারণ')}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={bi(
                  'e.g., Leaving hostel, completed studies...',
                  'যেমন: হোস্টেল ত্যাগ, পড়াশোনা সমাপ্ত...',
                )}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVacateModalBed(null)}
                disabled={isProcessing}
              >
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="danger" isLoading={isProcessing}>
                {bi('Vacate Bed', 'বেড খালি করুন')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

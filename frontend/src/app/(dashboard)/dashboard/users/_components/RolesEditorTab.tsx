'use client';

import React, { useState } from 'react';
import { LockIcon } from '@/components/ui/icons';
import { CARD_CLASS, INPUT_CLASS, LABEL_CLASS, PRIMARY_BTN_CLASS, type RoleItem } from './types';

export interface CreateRolePayload {
  name: string;
  description?: string;
  permissionCodes: string[];
}

interface RolesEditorTabProps {
  roles: RoleItem[];
  actorPermissions: string[];
  isSavingRole: boolean;
  bi: (en: string, bn: string) => string;
  onSaveRole: (payload: CreateRolePayload) => Promise<boolean>;
}

export function RolesEditorTab({
  roles,
  actorPermissions,
  isSavingRole,
  bi,
  onSaveRole,
}: RolesEditorTabProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const togglePermission = (perm: string) =>
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSaveRole({
      name: name.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      permissionCodes: selectedPermissions,
    });
    if (ok) {
      setName('');
      setDescription('');
      setSelectedPermissions([]);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className={`${CARD_CLASS} p-5 space-y-5`}>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {bi('Create Custom Role & Permission Matrix', 'কাস্টম রোল তৈরি ও পারমিশন ম্যাট্রিক্স')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <LockIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
            <span>
              {bi(
                'Security Rule: You can only grant permissions that you possess yourself.',
                'নিরাপত্তা নিয়ম: আপনি শুধুমাত্র নিজের অর্জিত পারমিশনসমূহ অন্য কাস্টম রোলে বরাদ্দ করতে পারেন।',
              )}
            </span>
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="customRoleName" className={LABEL_CLASS}>
              {bi('Custom Role Name', 'কাস্টম রোলের নাম')}
            </label>
            <input
              id="customRoleName"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={bi(
                'e.g., Senior Math Teacher & Exam Assistant',
                'যেমন: সিনিয়র গণিত শিক্ষক ও পরীক্ষা সহকারী',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="customRoleDesc" className={LABEL_CLASS}>
              {bi('Role Description', 'রোলের বিবরণ')}
            </label>
            <input
              id="customRoleDesc"
              maxLength={255}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={bi(
                'Briefly describe responsibilities and scope...',
                'দায়িত্ব ও পরিধি সংক্ষেপে লিখুন...',
              )}
              className={INPUT_CLASS}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className={LABEL_CLASS}>
              {bi(
                `Assignable Permissions (${actorPermissions.length} available):`,
                `বরাদ্দযোগ্য পারমিশন তালিকা (${actorPermissions.length} টি উপলব্ধ):`,
              )}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3 border border-slate-200 max-h-64 overflow-y-auto">
              {actorPermissions.map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-2 text-xs cursor-pointer p-1 hover:bg-[#EDF7EE]"
                >
                  <input
                    type="checkbox"
                    checked={selectedPermissions.includes(perm)}
                    onChange={() => togglePermission(perm)}
                    className="accent-[#2E7D32]"
                  />
                  <span className="font-mono text-slate-800">{perm}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={isSavingRole}
            className={PRIMARY_BTN_CLASS}
            data-testid="save-custom-role-btn"
          >
            {isSavingRole
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Custom Role', 'কাস্টম রোল সংরক্ষণ করুন')}
          </button>
        </form>
      </div>

      <div className={`${CARD_CLASS} p-5 space-y-4`}>
        <h2 className="text-sm font-bold text-slate-900">
          {bi('Existing Institution Roles', 'বিদ্যমান প্রাতিষ্ঠানিক রোলসমূহ')}
        </h2>
        {roles.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            {bi('No roles found.', 'কোনো রোল পাওয়া যায়নি।')}
          </p>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto">
            {roles.map((r) => (
              <div key={r.id} className="p-3.5 border border-slate-200 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 font-mono">{r.name}</span>
                  <span className="text-[10px] px-2 py-0.5 border border-slate-200 bg-white text-slate-700 font-semibold">
                    {r.isSystem ? bi('System', 'সিস্টেম') : bi('Custom', 'কাস্টম')}
                  </span>
                </div>
                {r.description ? <p className="text-xs text-slate-600">{r.description}</p> : null}
                <div className="flex flex-wrap gap-1">
                  {r.permissions.slice(0, 8).map((p) => (
                    <span
                      key={p}
                      className="text-[10px] font-mono bg-white border border-slate-200 px-1.5 py-0.5 text-slate-600"
                    >
                      {p}
                    </span>
                  ))}
                  {r.permissions.length > 8 ? (
                    <span className="text-[10px] text-slate-500">
                      +{r.permissions.length - 8} more
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

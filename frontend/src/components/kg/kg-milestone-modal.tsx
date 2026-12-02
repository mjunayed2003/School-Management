'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';

export type MilestoneRating = 'EMERGING' | 'DEVELOPING' | 'ACHIEVED';

export interface MilestoneSkill {
  id: string;
  name: string;
  domainName: string;
  rating: MilestoneRating;
}

export interface MilestoneEvaluationData {
  studentId: string;
  termName: string;
  evaluations: Array<{
    skillId: string;
    rating: MilestoneRating;
    observationNotes?: string | undefined;
  }>;
  overallComments?: string | undefined;
}

export interface KgMilestoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: MilestoneEvaluationData) => Promise<void> | void;
  onDownloadReportPdf?: (studentId: string, termName: string) => Promise<void> | void;
  studentId: string;
  studentName: string;
  studentRoll?: number;
  initialTerm?: string;
}

function getDefaultDomainsSkills(bi: (en: string, bn: string) => string) {
  return [
    {
      id: 'lang',
      domain: bi('Language & Communication', 'ভাষা ও যোগাযোগ (Language & Communication)'),
      skills: [
        {
          id: 'lang-1',
          name: bi(
            'Sentence Building & Clear Pronunciation',
            'ছোট বাক্য তৈরি ও স্পষ্ট উচ্চারণ (Sentence Building & Clarity)',
          ),
        },
        {
          id: 'lang-2',
          name: bi(
            'Listening Comprehension (Rhymes & Stories)',
            'ছড়া ও গল্প শুনে বুঝতে পারা (Listening Comprehension)',
          ),
        },
        {
          id: 'lang-3',
          name: bi(
            'Alphabet & Phonics Recognition',
            'বর্ণমালা ও ধ্বনি সনাক্তকরণ (Alphabet & Phonics)',
          ),
        },
      ],
    },
    {
      id: 'num',
      domain: bi('Early Numeracy & Logic', 'প্রাথমিক সংখ্যাজ্ঞান ও যুক্তি (Early Numeracy & Logic)'),
      skills: [
        {
          id: 'num-1',
          name: bi('Counting 1 to 20', '১ থেকে ২০ পর্যন্ত সংখ্যা গণনা (Counting 1 to 20)'),
        },
        {
          id: 'num-2',
          name: bi(
            'Sorting Shapes & Colors',
            'বস্তুর আকার ও রঙের বিন্যাস (Sorting Shapes & Colors)',
          ),
        },
        {
          id: 'num-3',
          name: bi(
            'Comparative Reasoning (Big/Small, More/Less)',
            'ছোট-বড় ও বেশি-কম তুলনা (Comparative Reasoning)',
          ),
        },
      ],
    },
    {
      id: 'mot',
      domain: bi(
        'Motor & Physical Development',
        'শারীরিক ও মোটর দক্ষতা (Motor & Physical Development)',
      ),
      skills: [
        {
          id: 'mot-1',
          name: bi(
            'Fine Motor Control (Pencil & Scissors)',
            'পেন্সিল ও কাঁচি ধরার নিয়ন্ত্রণ (Fine Motor Control)',
          ),
        },
        {
          id: 'mot-2',
          name: bi(
            'Gross Motor & Balance (Running & Jumping)',
            'দৌড়ানো, লাফানো ও ভারসাম্য রক্ষা (Gross Motor & Balance)',
          ),
        },
      ],
    },
    {
      id: 'soc',
      domain: bi(
        'Social & Emotional Growth',
        'সামাজিক ও আবেগীয় বিকাশ (Social & Emotional Growth)',
      ),
      skills: [
        {
          id: 'soc-1',
          name: bi(
            'Sharing Toys & Empathy with Peers',
            'সহপাঠীদের সাথে খেলনা শেয়ার করা (Sharing & Empathy)',
          ),
        },
        {
          id: 'soc-2',
          name: bi(
            'Attention & Following Teacher Guidance',
            'শিক্ষকের নির্দেশ মনোযোগ দিয়ে শোনা (Attention & Following Guidance)',
          ),
        },
      ],
    },
    {
      id: 'cre',
      domain: bi('Creativity & Arts', 'সৃজনশীলতা ও শিল্পকলা (Creativity & Arts)'),
      skills: [
        {
          id: 'cre-1',
          name: bi(
            'Coloring & Free Drawing',
            'রং ব্যবহার ও মুক্ত চিত্রাঙ্কন (Coloring & Free Drawing)',
          ),
        },
        {
          id: 'cre-2',
          name: bi(
            'Rhythm & Music Expression',
            'ছন্দের সাথে সুর মেলানো (Rhythm & Music Expression)',
          ),
        },
      ],
    },
  ];
}

export function KgMilestoneModal({
  isOpen,
  onClose,
  onSubmit,
  onDownloadReportPdf,
  studentId,
  studentName,
  studentRoll,
  initialTerm = 'Term 1 (প্রথম প্রান্তিক)',
}: KgMilestoneModalProps) {
  const { bi } = useDashboardI18n();
  const domainsSkills = getDefaultDomainsSkills(bi);

  const [termName, setTermName] = useState(initialTerm);
  const [ratings, setRatings] = useState<Record<string, MilestoneRating>>(() => {
    const initial: Record<string, MilestoneRating> = {};
    domainsSkills.forEach((d) =>
      d.skills.forEach((s) => {
        initial[s.id] = 'DEVELOPING';
      }),
    );
    return initial;
  });
  const [observations, setObservations] = useState<Record<string, string>>({});
  const [overallComments, setOverallComments] = useState(() =>
    bi(
      'The student attends class regularly and maintains a friendly relationship with classmates.',
      'শিক্ষার্থী ক্লাসে নিয়মিত এবং সহপাঠীদের সাথে সৌহার্দ্যপূর্ণ সম্পর্ক বজায় রাখে।',
    ),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRatingChange = (skillId: string, rating: MilestoneRating) => {
    setRatings((prev) => ({ ...prev, [skillId]: rating }));
  };

  const handleObservationChange = (skillId: string, notes: string) => {
    setObservations((prev) => ({ ...prev, [skillId]: notes }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const evaluations = Object.entries(ratings).map(([skillId, rating]) => ({
        skillId,
        rating,
        observationNotes: observations[skillId] || undefined,
      }));

      await onSubmit({
        studentId,
        termName,
        evaluations,
        overallComments,
      });
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : bi('Failed to save milestone assessment.', 'দক্ষতা মূল্যায়ন সংরক্ষণ করতে সমস্যা হয়েছে।'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!onDownloadReportPdf) return;
    setIsDownloadingPdf(true);
    try {
      await onDownloadReportPdf(studentId, termName);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi(
        'KG Skill & Milestone Assessment',
        'কেজি দক্ষতা ও মাইলস্টোন মূল্যায়ন (KG Milestone Assessment)',
      )}
      description={bi(
        `Qualitative developmental assessment for ${studentName}${studentRoll ? ` (Roll: ${studentRoll})` : ''}`,
        `${studentName} ${studentRoll ? `(রোল: ${studentRoll})` : ''} - এর গুণগত বিকাশ মূল্যায়ন`,
      )}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Header / Term & Notice */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs">
          <div>
            <p className="font-semibold text-amber-900">
              {bi(
                '📌 Pre-Primary Qualitative Assessment Policy (No Numeric GPA):',
                '📌 প্রাক-প্রাথমিক গুণগত মূল্যায়ন নীতি (No Numeric GPA):',
              )}
            </p>
            <p className="text-amber-800">
              {bi(
                'There are no numeric grades at the KG stage; children are assessed by developmental skill stages.',
                'কেজি স্তরে কোনো সংখ্যাসূচক গ্রেড নেই; শিশুদের মেধা ও দক্ষতা বিকাশের স্তর নির্ধারণ করা হয়।',
              )}
            </p>
          </div>
          <div className="w-full sm:w-48">
            <Select
              label={bi('Assessment Term', 'মূল্যায়ন প্রান্তিক (Term)')}
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              options={[
                {
                  value: 'Term 1 (প্রথম প্রান্তিক)',
                  label: bi('Term 1 (First Term)', 'Term 1 (প্রথম প্রান্তিক)'),
                },
                {
                  value: 'Term 2 (দ্বিতীয় প্রান্তিক)',
                  label: bi('Term 2 (Second Term)', 'Term 2 (দ্বিতীয় প্রান্তিক)'),
                },
                {
                  value: 'Final Term (বার্ষিক)',
                  label: bi('Final Term (Annual Assessment)', 'Final Term (বার্ষিক মূল্যায়ন)'),
                },
              ]}
              required
            />
          </div>
        </div>

        {/* Rating Scale Legend */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="bg-slate-100 p-2 rounded border border-slate-300">
            <span className="font-bold text-slate-800">
              {bi('EMERGING', 'EMERGING (শুরুর পর্যায়)')}
            </span>
            <p className="text-slate-600 text-[11px]">
              {bi('Trying with teacher guidance', 'শিক্ষকের সাহায্য নিয়ে চেষ্টা করছে')}
            </p>
          </div>
          <div className="bg-blue-50 p-2 rounded border border-blue-200">
            <span className="font-bold text-blue-800">
              {bi('DEVELOPING', 'DEVELOPING (বিকাশমান)')}
            </span>
            <p className="text-blue-700 text-[11px]">
              {bi('Steady improvement & often capable', 'ধারাবাহিক উন্নতি ও প্রায়ই সক্ষম')}
            </p>
          </div>
          <div className="bg-emerald-50 p-2 rounded border border-emerald-200">
            <span className="font-bold text-emerald-800">
              {bi('ACHIEVED', 'ACHIEVED (অর্জিত)')}
            </span>
            <p className="text-emerald-700 text-[11px]">
              {bi('Independently proficient', 'স্বতন্ত্রভাবে পারদর্শী')}
            </p>
          </div>
        </div>

        {/* Domains and Skills list */}
        <div className="max-h-[50vh] overflow-y-auto space-y-4 pr-1">
          {domainsSkills.map((domainBlock) => (
            <div
              key={domainBlock.id}
              className="border border-slate-200 rounded-lg p-3 bg-white shadow-sm"
            >
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2.5 pb-1 border-b border-slate-100">
                {domainBlock.domain}
              </h4>
              <div className="space-y-3">
                {domainBlock.skills.map((skill) => {
                  const currentRating = ratings[skill.id] || 'DEVELOPING';
                  return (
                    <div
                      key={skill.id}
                      className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2 rounded bg-slate-50 border border-slate-100"
                    >
                      <div className="flex-1">
                        <p className="text-xs font-medium text-slate-800">{skill.name}</p>
                        <input
                          type="text"
                          placeholder={bi('Comments (Optional)', 'মন্তব্য (ঐচ্ছিক)')}
                          value={observations[skill.id] || ''}
                          onChange={(e) => handleObservationChange(skill.id, e.target.value)}
                          className="mt-1 w-full text-[11px] px-2 py-0.5 border border-slate-200 rounded"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRatingChange(skill.id, 'EMERGING')}
                          className={`text-xs px-2.5 py-1 rounded font-semibold transition ${
                            currentRating === 'EMERGING'
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-amber-50'
                          }`}
                        >
                          Emerging
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRatingChange(skill.id, 'DEVELOPING')}
                          className={`text-xs px-2.5 py-1 rounded font-semibold transition ${
                            currentRating === 'DEVELOPING'
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50'
                          }`}
                        >
                          Developing
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRatingChange(skill.id, 'ACHIEVED')}
                          className={`text-xs px-2.5 py-1 rounded font-semibold transition ${
                            currentRating === 'ACHIEVED'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-emerald-50'
                          }`}
                        >
                          Achieved
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Overall comments */}
        <div>
          <Textarea
            label={bi(
              'Overall Assessment Comments',
              'সার্বিক পর্যবেক্ষণ ও শিক্ষকের মন্তব্য (Overall Assessment Comments)',
            )}
            value={overallComments}
            onChange={(e) => setOverallComments(e.target.value)}
            rows={2}
          />
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2 border-t border-slate-200">
          <div>
            {onDownloadReportPdf && (
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadPdf}
                isLoading={isDownloadingPdf}
              >
                {bi('📄 Download Progress Report PDF', '📄 প্রগ্রেস রিপোর্ট PDF ডাউনলোড')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              {bi('Cancel', 'বাতিল')}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {bi('Save Evaluation', 'মূল্যায়ন সংরক্ষণ করুন')}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

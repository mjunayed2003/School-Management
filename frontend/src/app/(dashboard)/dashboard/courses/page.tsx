'use client';

import React, { useState } from 'react';
import { Can } from '@/components/auth/can';
import { Button, Input, Select, Textarea, Modal, SafeHtml } from '@/components/ui';

interface CourseModule {
  id: string;
  title: string;
  orderIndex: number;
  lessons: CourseLesson[];
}

interface CourseLesson {
  id: string;
  title: string;
  content: string;
  videoUrl?: string | undefined;
  videoProvider?: string | undefined;
  isPublished: boolean;
  attachments: Array<{ id: string; fileName: string; fileSizeBytes: number; signedUrl: string }>;
}

interface Course {
  id: string;
  title: string;
  subject: string;
  section: string;
  status: string;
  isPublished: boolean;
  modules: CourseModule[];
}

export default function CoursesPage() {
  const [activeTab, setActiveTab] = useState<'builder' | 'materials' | 'live' | 'progress'>('builder');
  const [courses, setCourses] = useState<Course[]>([
    {
      id: 'course-101',
      title: 'Class 9 General Mathematics - Geometry & Algebra',
      subject: 'Mathematics',
      section: 'Section Alpha',
      status: 'PUBLISHED',
      isPublished: true,
      modules: [
        {
          id: 'mod-1',
          title: 'Unit 1: Quadratic Equations',
          orderIndex: 1,
          lessons: [
            {
              id: 'les-1',
              title: 'Lesson 1.1: Standard Form of Quadratics',
              content: '<p>A quadratic equation is an equation of the second degree: <strong>ax² + bx + c = 0</strong>.</p>',
              videoUrl: 'https://youtube.com/watch?v=sample123',
              videoProvider: 'YOUTUBE',
              isPublished: true,
              attachments: [
                { id: 'att-1', fileName: 'quadratic_worksheet.pdf', fileSizeBytes: 1048576, signedUrl: '/api/lms/materials/att-1/download?token=valid-hmac-token' },
              ],
            },
          ],
        },
      ],
    },
  ]);

  const [selectedCourse, setSelectedCourse] = useState<Course>(courses[0]!);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Mathematics');
  const [newSection, setNewSection] = useState('Section Alpha');

  // New Lesson form state
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonContent, setNewLessonContent] = useState('');
  const [newLessonVideoUrl, setNewLessonVideoUrl] = useState('');
  const [videoHostError, setVideoHostError] = useState('');

  // Live session state
  const [meetingUrl, setMeetingUrl] = useState('https://meet.google.com/abc-defg-hij');
  const [sessionTime, setSessionTime] = useState('2026-11-25T10:00');
  const [liveSuccessMsg, setLiveSuccessMsg] = useState('');

  // Validate allowlisted video host
  const handleVideoUrlChange = (url: string) => {
    setNewLessonVideoUrl(url);
    if (!url) {
      setVideoHostError('');
      return;
    }
    const isAllowlisted =
      url.includes('youtube.com') ||
      url.includes('youtu.be') ||
      url.includes('vimeo.com') ||
      url.includes('drive.google.com');

    if (!isAllowlisted) {
      setVideoHostError('অননুমোদিত ভিডিও হোস্ট। Disallowed video host. Only YouTube, Vimeo, and Google Drive links are permitted.');
    } else {
      setVideoHostError('');
    }
  };

  const handleAddLesson = (moduleId: string) => {
    if (!newLessonTitle.trim() || videoHostError) return;

    const newLesson: CourseLesson = {
      id: `les-${Date.now()}`,
      title: newLessonTitle.trim(),
      content: newLessonContent.trim() || '<p>Lesson notes pending.</p>',
      videoUrl: newLessonVideoUrl.trim() || undefined,
      videoProvider: newLessonVideoUrl ? 'YOUTUBE' : undefined,
      isPublished: true,
      attachments: [],
    };

    const updatedModules = selectedCourse.modules.map((m) => {
      if (m.id === moduleId) {
        return { ...m, lessons: [...m.lessons, newLesson] };
      }
      return m;
    });

    setSelectedCourse({ ...selectedCourse, modules: updatedModules });
    setNewLessonTitle('');
    setNewLessonContent('');
    setNewLessonVideoUrl('');
  };

  const handleCreateCourse = () => {
    if (!newCourseTitle.trim()) return;
    const newCourse = {
      id: `course-${Date.now()}`,
      title: newCourseTitle.trim(),
      subject: newSubject,
      section: newSection,
      status: 'DRAFT',
      isPublished: false,
      modules: [],
    };
    setCourses([...courses, newCourse]);
    setSelectedCourse(newCourse);
    setShowCreateModal(false);
    setNewCourseTitle('');
  };

  return (
    <Can anyPermissions={['lms.read', 'lms.manage', 'lms.teach']} fallback={<div className="p-6 text-rose-600">অননুমোদিত অ্যাক্সেস। এই পৃষ্ঠা দেখতে LMS পারমিশন প্রয়োজন।</div>}>
      <div className="space-y-6 p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">কোর্স ও ডিজিটাল ক্লাস ম্যানেজমেন্ট (LMS)</h1>
            <p className="text-sm text-slate-500">মডিউল, লেকচার কনটেন্ট, ভিডিও লিঙ্ক, ক্লাস শিডিউল এবং প্রগ্রেস মনিটরিং</p>
          </div>
          <Can permission="lms.manage">
            <Button onClick={() => setShowCreateModal(true)} variant="primary">
              + নতুন কোর্স তৈরি করুন
            </Button>
          </Can>
        </div>

        {/* Course Selector & Tabs */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-4 justify-between items-center">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-slate-700">নির্বাচিত কোর্স:</span>
              <select
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-800"
                value={selectedCourse.id}
                onChange={(e) => {
                  const c = courses.find((item) => item.id === e.target.value);
                  if (c) setSelectedCourse(c);
                }}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.section}) - {c.status}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('builder')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'builder' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                পাঠ্যক্রম বিল্ডার
              </button>
              <button
                onClick={() => setActiveTab('materials')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'materials' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                ফাইল ম্যাটেরিয়ালস
              </button>
              <button
                onClick={() => setActiveTab('live')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'live' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                ভার্চুয়াল লাইভ ক্লাস
              </button>
              <button
                onClick={() => setActiveTab('progress')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'progress' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                সেকশন প্রগ্রেস ড্যাশবোর্ড
              </button>
            </div>
          </div>

          <div className="p-6">
            {/* TAB 1: BUILDER */}
            {activeTab === 'builder' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-bold text-slate-900">মডিউল ও লেসন কাঠামো</h2>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                    {selectedCourse.status}
                  </span>
                </div>

                {selectedCourse.modules.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 border-2 border-dashed border-slate-200 rounded-xl">
                    এই কোর্সে এখনও কোনো মডিউল যোগ করা হয়নি। নিচে মডিউল যোগ করুন।
                  </div>
                ) : (
                  selectedCourse.modules.map((mod) => (
                    <div key={mod.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                      <div className="p-4 bg-slate-100 font-bold text-slate-800 flex justify-between items-center">
                        <span>{mod.title}</span>
                        <span className="text-xs font-normal text-slate-500">{mod.lessons.length} টি পাঠ</span>
                      </div>

                      <div className="p-4 space-y-4">
                        {mod.lessons.map((lesson) => (
                          <div key={lesson.id} className="bg-white p-4 rounded-lg border border-slate-200 shadow-xs space-y-2">
                            <div className="flex justify-between items-center">
                              <h4 className="font-semibold text-slate-900">{lesson.title}</h4>
                              <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">প্রকাশিত</span>
                            </div>
                            <SafeHtml html={lesson.content} className="text-sm text-slate-600" />
                            {lesson.videoUrl && (
                              <div className="text-xs text-blue-600 flex items-center gap-1">
                                <span>🎥 ভিডিও লিঙ্ক:</span>
                                <a href={lesson.videoUrl} target="_blank" rel="noopener noreferrer" className="underline font-mono">
                                  {lesson.videoUrl}
                                </a>
                              </div>
                            )}
                            {lesson.attachments.length > 0 && (
                              <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
                                <span className="text-slate-500">সংযুক্তি:</span>
                                {lesson.attachments.map((att) => (
                                  <a
                                    key={att.id}
                                    href={att.signedUrl}
                                    download
                                    className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded flex items-center gap-1 font-mono"
                                  >
                                    📎 {att.fileName} ({(att.fileSizeBytes / 1024 / 1024).toFixed(1)} MB)
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}

                        {/* Add Lesson Form */}
                        <div className="bg-white p-4 rounded-lg border border-indigo-100 space-y-3">
                          <h5 className="text-sm font-semibold text-indigo-900">+ নতুন পাঠ (Lesson) যোগ করুন</h5>
                          <Input
                            placeholder="পাঠের শিরোনাম (যেমন: Lesson 1.2: Factorization Method)"
                            value={newLessonTitle}
                            onChange={(e) => setNewLessonTitle(e.target.value)}
                          />
                          <Textarea
                            placeholder="পাঠের কনটেন্ট ও নির্দেশনা (HTML ফরম্যাট অনুমোদিত, স্ক্রিপ্ট স্বয়ংক্রিয়ভাবে ফিল্টার হবে)"
                            value={newLessonContent}
                            onChange={(e) => setNewLessonContent(e.target.value)}
                            rows={3}
                          />
                          <div>
                            <Input
                              placeholder="ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)"
                              value={newLessonVideoUrl}
                              onChange={(e) => handleVideoUrlChange(e.target.value)}
                            />
                            {videoHostError && (
                              <p className="text-xs text-rose-600 mt-1 font-semibold">{videoHostError}</p>
                            )}
                          </div>
                          <Button
                            onClick={() => handleAddLesson(mod.id)}
                            variant="primary"
                            disabled={!newLessonTitle.trim() || !!videoHostError}
                          >
                            পাঠ সংরক্ষণ করুন
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: MATERIALS */}
            {activeTab === 'materials' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">ফাইল ম্যাটেরিয়ালস আপলোড ও সিকিউরিটি</h3>
                  <p className="text-sm text-slate-500">ম্যাজিক বাইট ভ্যালিডেশন, সাইজ লিমিট (সর্বোচ্চ ১৫ মেগাবাইট), এবং সাময়িক সাইনড URL সুরক্ষা</p>
                </div>

                <div className="border-2 border-dashed border-indigo-200 rounded-xl p-8 text-center bg-indigo-50/50 space-y-3">
                  <div className="text-4xl">📄</div>
                  <h4 className="font-semibold text-slate-800">লেকচার শিট বা ডকুমেন্ট ফাইল আপলোড করুন</h4>
                  <p className="text-xs text-slate-500">অনুমোদিত ফরম্যাট: PDF, PNG, JPEG, DOCX, XLSX (ম্যালওয়্যার ও এক্সিকিউটেবল ফাইল সরাসরি নিষিদ্ধ)</p>
                  <Button variant="outline" onClick={() => alert('ম্যাটেরিয়াল ফাইল নিরাপদে আপলোড হয়েছে এবং সাইনড টোকেন প্রস্তুত।')}>
                    ফাইল নির্বাচন করুন (সর্বোচ্চ ১৫ এমবি)
                  </Button>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <h4 className="text-sm font-semibold text-slate-800 mb-2">সংরক্ষিত সিকিউর ম্যাটেরিয়াল তালিকা</h4>
                  <ul className="text-sm text-slate-600 space-y-2 font-mono">
                    <li className="flex justify-between items-center bg-white p-2.5 rounded border border-slate-200">
                      <span>📄 algebra_formulas_ch1.pdf (1.2 MB)</span>
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-sans">HMAC সাইনড লিংক সুরক্ষিত</span>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {/* TAB 3: LIVE CLASS */}
            {activeTab === 'live' && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">ভার্চুয়াল লাইভ ক্লাসরুম লিংক</h3>
                  <p className="text-sm text-slate-500">অনুমোদিত প্রোভাইডার: Google Meet, Zoom, MS Teams, Jitsi</p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 space-y-1">
                  <p className="font-bold">🔒 গোপনীয়তা ও সিকিউরিটি উইন্ডো নীতি:</p>
                  <p>ক্লাস শুরুর ৩০ মিনিট পূর্বে শিক্ষার্থীদের কাছে মিটিং লিংক স্বয়ংক্রিয়ভাবে দৃশ্যমান হবে। সময়ের পূর্বে মিটিং পাসওয়ার্ড ও লিঙ্ক লালিত ও সুরক্ষিত থাকবে।</p>
                </div>

                <div className="space-y-4 bg-slate-50 p-6 rounded-xl border border-slate-200">
                  <div>
                    <label className="text-sm font-semibold text-slate-700 block mb-1">মিটিং URL</label>
                    <Input
                      value={meetingUrl}
                      onChange={(e) => setMeetingUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-slate-700 block mb-1">ক্লাসের সময়সূচী</label>
                    <Input
                      type="datetime-local"
                      value={sessionTime}
                      onChange={(e) => setSessionTime(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => setLiveSuccessMsg('লাইভ সেশন সফলভাবে শিডিউল করা হয়েছে।')}
                  >
                    লাইভ সেশন সংরক্ষণ করুন
                  </Button>
                  {liveSuccessMsg && (
                    <p className="text-xs font-semibold text-emerald-600">{liveSuccessMsg}</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: PROGRESS DASHBOARD */}
            {activeTab === 'progress' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">শিক্ষার্থী প্রগ্রেস ট্র্যাকিং ড্যাশবোর্ড</h3>
                  <p className="text-sm text-slate-500">সেকশন: Section Alpha | বিষয়: General Mathematics</p>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="bg-slate-100 text-xs uppercase font-semibold text-slate-600">
                      <tr>
                        <th className="p-3">রোল</th>
                        <th className="p-3">শিক্ষার্থীর নাম</th>
                        <th className="p-3">মোট পাঠ</th>
                        <th className="p-3">সম্পন্ন পাঠ</th>
                        <th className="p-3">সম্পন্নতার হার</th>
                        <th className="p-3">সর্বশেষ সক্রিয়তা</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      <tr>
                        <td className="p-3 font-mono">01</td>
                        <td className="p-3 font-medium">আব্দুর রহমান</td>
                        <td className="p-3">10</td>
                        <td className="p-3 font-semibold text-emerald-600">9</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-slate-200 rounded-full h-2">
                              <div className="bg-emerald-500 h-2 rounded-full" style={{ width: '90%' }}></div>
                            </div>
                            <span className="text-xs font-bold">90%</span>
                          </div>
                        </td>
                        <td className="p-3 text-xs text-slate-500">আজ সকাল ১০:১৫</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-mono">02</td>
                        <td className="p-3 font-medium">আয়েশা খাতুন</td>
                        <td className="p-3">10</td>
                        <td className="p-3 font-semibold text-indigo-600">7</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-slate-200 rounded-full h-2">
                              <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '70%' }}></div>
                            </div>
                            <span className="text-xs font-bold">70%</span>
                          </div>
                        </td>
                        <td className="p-3 text-xs text-slate-500">গতকাল বিকাল ৪:০০</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Create Course Modal */}
        {showCreateModal && (
          <Modal isOpen={showCreateModal} title="নতুন LMS কোর্স তৈরি করুন" onClose={() => setShowCreateModal(false)}>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">কোর্সের শিরোনাম</label>
                <Input
                  placeholder="যেমন: Class 10 Higher Mathematics"
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">বিষয়</label>
                  <Select value={newSubject} onChange={(e) => setNewSubject(e.target.value)}>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Bangla">Bangla</option>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">সেকশন</label>
                  <Select value={newSection} onChange={(e) => setNewSection(e.target.value)}>
                    <option value="Section Alpha">Section Alpha</option>
                    <option value="Section Beta">Section Beta</option>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowCreateModal(false)}>
                  বাতিল
                </Button>
                <Button variant="primary" onClick={handleCreateCourse} disabled={!newCourseTitle.trim()}>
                  কোর্স তৈরি করুন
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Can>
  );
}

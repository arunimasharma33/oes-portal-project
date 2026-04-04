


// import { useState, useEffect, useRef } from 'react';
// import { supabase } from './supabase';

// /** `<input type="datetime-local" />` value (local wall time) → ISO UTC for `timestamptz` */
// function localDatetimeInputToIso(value) {
//   if (!value) return '';
//   const d = new Date(value);
//   return Number.isNaN(d.getTime()) ? value : d.toISOString();
// }

// /** DB `timestamptz` ISO string → value for `datetime-local` in the user's local zone */
// function isoToDatetimeLocalInput(iso) {
//   if (!iso) return '';
//   const d = new Date(iso);
//   if (Number.isNaN(d.getTime())) return '';
//   const pad = (n) => String(n).padStart(2, '0');
//   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
// }

// function formatScheduledAt(iso) {
//   if (!iso) return '—';
//   return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
// }

// function questionHasAnswerKey(q) {
//   return q && q.answer !== null && q.answer !== undefined;
// }

// // ─── SUPABASE DATA STORE ──────────────────────────────────────────────────────
// function useStore() {
//   const [users, setUsers]         = useState([]);
//   const [questions, setQuestions] = useState([]);
//   const [exams, setExams]         = useState([]);
//   const [results, setResults]     = useState([]);
//   const [revalRequests, setRevalRequests] = useState([]);
//   const [notifications, setNotifications] = useState([]);
//   const [currentUser, setCurrentUser] = useState(null);
//   const [loading, setLoading]     = useState(true);

//   useEffect(() => { loadAll(); }, []);

//   // ── Auto-update exam statuses every 30 seconds ──
//   useEffect(() => {
//     const interval = setInterval(() => {
//       setExams(prev => prev.map(e => {
//         const now = new Date();
//         const scheduled = new Date(e.scheduledAt);
//         const endTime = new Date(scheduled.getTime() + e.duration * 60000);
//         if (e.status === 'upcoming' && now >= endTime) {
//           // Update in DB too
//           supabase.from('exams').update({ status: 'completed' }).eq('id', e.id);
//           return { ...e, status: 'completed' };
//         }
//         if (e.status === 'completed' && now < scheduled) {
//           supabase.from('exams').update({ status: 'upcoming' }).eq('id', e.id);
//           return { ...e, status: 'upcoming' };
//         }
//         return e;
//       }));
//     }, 30000);
//     return () => clearInterval(interval);
//   }, []);

//   const loadAll = async () => {
//     setLoading(true);
//     const [u, q, e, r, rv, notifs] = await Promise.all([
//       supabase.from('users').select('*'),
//       supabase.from('questions').select('*'),
//       supabase.from('exams').select('*'),
//       supabase.from('results').select('*'),
//       supabase.from('reval_requests').select('*'),
//       supabase.from('notifications').select('*'),
//     ]);
//     if (u.data) setUsers(u.data.map(mapUser));
//     if (q.data) setQuestions(q.data.map(mapQuestion));
//     if (e.data) {
//       // Auto-fix statuses on load
//       const now = new Date();
//       const fixed = e.data.map(ex => {
//         const scheduled = new Date(ex.scheduled_at);
//         const endTime = new Date(scheduled.getTime() + ex.duration * 60000);
//         let status = ex.status;
//         if (status === 'upcoming' && now >= endTime) status = 'completed';
//         if (status === 'completed' && now < scheduled) status = 'upcoming';
//         if (status !== ex.status) {
//           supabase.from('exams').update({ status }).eq('id', ex.id);
//         }
//         return mapExam({ ...ex, status });
//       });
//       setExams(fixed);
//     }
//     if (r.data) setResults(r.data.map(mapResult));
//     if (rv.data) setRevalRequests(rv.data);
//     if (notifs.data) setNotifications(notifs.data);
//     setLoading(false);
//   };

//   // ── field mappers (snake_case → camelCase) ──
//   const mapUser     = u => ({ ...u, regNo: u.reg_no });
//   const mapQuestion = q => ({ ...q, options: q.options || [], type: q.type || 'mcq' });
//   const mapExam     = e => ({
//     ...e,
//     scheduledAt:       e.scheduled_at,
//     totalMarks:        e.total_marks,
//     questionIds:       e.question_ids       || [],
//     allowedStudents:   e.allowed_students   || [],
//     createdBy:         e.created_by,
//     negativeMarking:   e.negative_marking   ?? false,
//     negativeValue:     e.negative_value     ?? 0,
//     instructions:      e.instructions       || '',
//     resultVisibleAt:   e.result_visible_at  || null,
//   });
//   const mapResult = r => ({
//     ...r,
//     examId:      r.exam_id,
//     studentId:   r.student_id,
//     studentName: r.student_name,
//     totalMarks:  r.total_marks,
//     submittedAt: r.submitted_at,
//   });

//   // ── auth ──
//   const login = (email, password) => {
//     const user = users.find(u => u.email === email && u.password === password);
//     if (user) { setCurrentUser(user); return { success: true, user }; }
//     return { success: false, error: 'Invalid email or password' };
//   };

//   const register = async (data) => {
//     if (users.find(u => u.email === data.email))
//       return { success: false, error: 'Email already registered' };
//     const { data: u, error } = await supabase
//       .from('users')
//       .insert([{ name: data.name, email: data.email, password: data.password, reg_no: data.regNo, role: 'student' }])
//       .select().single();
//     if (error) return { success: false, error: error.message };
//     const mapped = mapUser(u);
//     setUsers(prev => [...prev, mapped]);
//     return { success: true };
//   };

//   const logout = () => setCurrentUser(null);

//   // ── questions ──
//   const addQuestion = async (q) => {
//     const { data, error } = await supabase.from('questions')
//       .insert([{
//         subject: q.subject, text: q.text, options: q.options, answer: q.answer,
//         difficulty: q.difficulty, marks: q.marks, type: q.type || 'mcq',
//       }])
//       .select().single();
//     if (!error && data) setQuestions(prev => [...prev, mapQuestion(data)]);
//     return data;
//   };

//   const updateQuestion = async (id, q) => {
//     await supabase.from('questions')
//       .update({
//         subject: q.subject, text: q.text, options: q.options, answer: q.answer,
//         difficulty: q.difficulty, marks: q.marks, type: q.type || 'mcq',
//       })
//       .eq('id', id);
//     setQuestions(prev => prev.map(x => x.id === id ? { ...x, ...q } : x));
//   };

//   const deleteQuestion = async (id) => {
//     await supabase.from('questions').delete().eq('id', id);
//     setQuestions(prev => prev.filter(x => x.id !== id));
//   };

//   // ── exams ──
//   const addExam = async (e) => {
//     const { data, error } = await supabase.from('exams')
//       .insert([{
//         title: e.title, subject: e.subject, duration: e.duration,
//         total_marks: e.totalMarks, scheduled_at: e.scheduledAt,
//         question_ids: e.questionIds, allowed_students: e.allowedStudents,
//         status: e.status, created_by: currentUser.id,
//         negative_marking: e.negativeMarking || false,
//         negative_value:   e.negativeValue   || 0,
//         instructions:     e.instructions    || '',
//         result_visible_at: e.resultVisibleAt || null,
//       }])
//       .select().single();
//     if (!error && data) setExams(prev => [...prev, mapExam(data)]);
//     return data;
//   };

//   const updateExam = async (id, e) => {
//     await supabase.from('exams')
//       .update({
//         title: e.title, subject: e.subject, duration: e.duration,
//         total_marks: e.totalMarks, scheduled_at: e.scheduledAt,
//         question_ids: e.questionIds, allowed_students: e.allowedStudents,
//         status: e.status,
//         negative_marking: e.negativeMarking || false,
//         negative_value:   e.negativeValue   || 0,
//         instructions:     e.instructions    || '',
//         result_visible_at: e.resultVisibleAt || null,
//       })
//       .eq('id', id);
//     setExams(prev => prev.map(x => x.id === id ? { ...x, ...e } : x));
//   };

//   const deleteExam = async (id) => {
//     await supabase.from('exams').delete().eq('id', id);
//     setExams(prev => prev.filter(x => x.id !== id));
//   };

//   // ── exam submission & evaluation ──
//   const submitExam = async (examId, answers) => {
//     const exam = exams.find(e => e.id === examId);
//     if (!exam) return null;

//     // ── GUARD: prevent double-submission ──
//     const existing = results.find(r => r.examId === examId && r.studentId === currentUser.id);
//     if (existing) return existing;

//     let score = 0;
//     let needsManualReview = false;
//     exam.questionIds.forEach(qid => {
//       const q = questions.find(x => x.id === qid);
//       if (!q) return;
//       if (!questionHasAnswerKey(q)) {
//         needsManualReview = true;
//         return;
//       }
//       if (answers[qid] !== undefined && answers[qid] !== null) {
//         if (q.type === 'mcq' || !q.type) {
//           if (answers[qid] === q.answer) {
//             score += (q.marks || 2);
//           } else if (exam.negativeMarking) {
//             score -= (exam.negativeValue || 0);
//           }
//         } else if (q.type === 'truefalse') {
//           if (String(answers[qid]) === String(q.answer)) {
//             score += (q.marks || 1);
//           } else if (exam.negativeMarking) {
//             score -= (exam.negativeValue || 0);
//           }
//         } else if (q.type === 'shortanswer') {
//           needsManualReview = true;
//         }
//       }
//     });
//     score = Math.max(0, score); // score cannot go below 0
//     const status = needsManualReview
//       ? 'pending_review'
//       : (score >= exam.totalMarks * 0.4 ? 'pass' : 'fail');
//     const payload = {
//       exam_id:      examId,
//       student_id:   currentUser.id,
//       student_name: currentUser.name,
//       score,
//       total_marks:  exam.totalMarks,
//       answers,
//       status,
//     };
//     const { data } = await supabase.from('results').insert([payload]).select().single();
//     if (data) {
//       const mapped = mapResult(data);
//       setResults(prev => {
//         // deduplicate: drop any in-memory duplicates for this student+exam
//         const filtered = prev.filter(r => !(r.examId === examId && r.studentId === currentUser.id));
//         return [...filtered, mapped];
//       });
//       return mapped;
//     }
//     return null;
//   };

//   const getStudentAttempted = (examId) =>
//     results.some(r => r.examId === examId && r.studentId === currentUser?.id);

//   // ── reval ──
//   const submitRevalRequest = async ({ examId, resultId, reason }) => {
//     const already = revalRequests.find(r => r.result_id === resultId && r.student_id === currentUser.id);
//     if (already) return { success: false, error: 'Reval request already submitted for this result.' };
//     const { data, error } = await supabase.from('reval_requests')
//       .insert([{
//         exam_id:    examId,
//         result_id:  resultId,
//         student_id: currentUser.id,
//         student_name: currentUser.name,
//         reason,
//         status: 'pending',
//       }])
//       .select().single();
//     if (error) return { success: false, error: error.message };
//     setRevalRequests(prev => [...prev, data]);
//     return { success: true };
//   };

//   const updateRevalStatus = async (id, status) => {
//     await supabase.from('reval_requests').update({ status }).eq('id', id);
//     setRevalRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r));
//   };

//   return {
//     users, questions, exams, results, revalRequests, currentUser, loading,
//     login, register, logout,
//     addQuestion, updateQuestion, deleteQuestion,
//     addExam, updateExam, deleteExam,
//     submitExam, getStudentAttempted,
//     submitRevalRequest, updateRevalStatus,
//   };
// }

// // ─── STYLES ───────────────────────────────────────────────────────────────────
// const css = `
//   @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap');
//   *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
//   :root {
//     --ink: #0d0d1a;
//     --paper: #f7f5f0;
//     --cream: #faf9f6;
//     --accent: #c84b31;
//     --accent2: #2563eb;
//     --gold: #d4a017;
//     --muted: #6b6b7b;
//     --border: #e2ddd6;
//     --success: #16a34a;
//     --danger: #dc2626;
//     --card: #ffffff;
//     --shadow: 0 2px 16px rgba(13,13,26,0.08);
//     --shadow-lg: 0 8px 40px rgba(13,13,26,0.14);
//   }
//   body { font-family: 'DM Sans', sans-serif; background: var(--paper); color: var(--ink); }
//   h1,h2,h3,h4 { font-family: 'Playfair Display', serif; }
//   .app { min-height: 100vh; display: flex; flex-direction: column; }

//   .nav { background: var(--ink); color: white; padding: 0 2rem; display: flex; align-items: center; justify-content: space-between; height: 60px; position: sticky; top: 0; z-index: 100; }
//   .nav-brand { font-family: 'Playfair Display', serif; font-size: 1.25rem; letter-spacing: -0.02em; display: flex; align-items: center; gap: 0.5rem; }
//   .nav-brand span { color: var(--accent); }
//   .nav-actions { display: flex; align-items: center; gap: 1rem; }
//   .nav-user { font-size: 0.8rem; color: #aaa; }

//   .btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.55rem 1.2rem; border-radius: 6px; font-family: 'DM Sans', sans-serif; font-size: 0.875rem; font-weight: 500; cursor: pointer; border: none; transition: all 0.15s; }
//   .btn-primary { background: var(--accent); color: white; }
//   .btn-primary:hover { background: #b03f28; }
//   .btn-secondary { background: var(--ink); color: white; }
//   .btn-secondary:hover { background: #1e1e35; }
//   .btn-outline { background: transparent; color: var(--ink); border: 1.5px solid var(--border); }
//   .btn-outline:hover { background: var(--paper); border-color: var(--ink); }
//   .btn-ghost { background: transparent; color: var(--muted); }
//   .btn-ghost:hover { color: var(--ink); background: var(--paper); }
//   .btn-danger { background: var(--danger); color: white; }
//   .btn-danger:hover { background: #b91c1c; }
//   .btn-success { background: var(--success); color: white; }
//   .btn-sm { padding: 0.3rem 0.75rem; font-size: 0.8rem; }
//   .btn:disabled { opacity: 0.5; cursor: not-allowed; }

//   .main { display: flex; flex: 1; }
//   .sidebar { width: 220px; background: var(--cream); border-right: 1px solid var(--border); padding: 1.5rem 0; flex-shrink: 0; min-height: calc(100vh - 60px); }
//   .sidebar-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 1.5rem; cursor: pointer; font-size: 0.875rem; color: var(--muted); transition: all 0.15s; border-left: 3px solid transparent; }
//   .sidebar-item:hover { color: var(--ink); background: var(--border); }
//   .sidebar-item.active { color: var(--accent); border-left-color: var(--accent); background: #fff5f3; font-weight: 600; }
//   .sidebar-section { font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.1em; color: #aaa; padding: 1rem 1.5rem 0.3rem; font-weight: 600; }
//   .content { flex: 1; padding: 2rem; overflow-y: auto; background: var(--paper); }

//   .card { background: var(--card); border-radius: 12px; border: 1px solid var(--border); box-shadow: var(--shadow); }
//   .card-header { padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
//   .card-body { padding: 1.5rem; }
//   .card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }

//   .stat-card { background: var(--card); border-radius: 12px; padding: 1.25rem; border: 1px solid var(--border); }
//   .stat-label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
//   .stat-value { font-size: 2rem; font-family: 'Playfair Display', serif; font-weight: 900; margin: 0.25rem 0; }
//   .stat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }

//   .table-wrap { overflow-x: auto; }
//   table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
//   th { background: var(--cream); padding: 0.75rem 1rem; text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 600; border-bottom: 1px solid var(--border); }
//   td { padding: 0.85rem 1rem; border-bottom: 1px solid var(--border); vertical-align: middle; }
//   tr:last-child td { border-bottom: none; }
//   tr:hover td { background: var(--cream); }

//   .form-group { margin-bottom: 1.1rem; }
//   .form-label { display: block; font-size: 0.8rem; font-weight: 600; color: var(--ink); margin-bottom: 0.4rem; text-transform: uppercase; letter-spacing: 0.04em; }
//   .form-input { width: 100%; padding: 0.65rem 0.9rem; border: 1.5px solid var(--border); border-radius: 7px; font-family: 'DM Sans', sans-serif; font-size: 0.9rem; background: white; transition: border 0.15s; outline: none; }
//   .form-input:focus { border-color: var(--accent); }
//   .form-select { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%236b6b7b'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 0.75rem center; padding-right: 2rem; }
//   .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }

//   .badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
//   .badge-pass { background: #dcfce7; color: #16a34a; }
//   .badge-fail { background: #fee2e2; color: #dc2626; }
//   .badge-upcoming { background: #dbeafe; color: #1d4ed8; }
//   .badge-completed { background: #f3f4f6; color: #6b7280; }
//   .badge-pending_review { background: #fef3c7; color: #92400e; }
//   .badge-easy { background: #dcfce7; color: #166534; }
//   .badge-medium { background: #fef3c7; color: #92400e; }
//   .badge-hard { background: #fee2e2; color: #991b1b; }
//   .badge-admin { background: #ede9fe; color: #5b21b6; }
//   .badge-examiner { background: #dbeafe; color: #1e40af; }
//   .badge-student { background: #fce7f3; color: #9d174d; }
//   .badge-pending { background: #fef3c7; color: #92400e; }
//   .badge-approved { background: #dcfce7; color: #16a34a; }
//   .badge-rejected { background: #fee2e2; color: #dc2626; }
//   .badge-mcq { background: #dbeafe; color: #1e40af; }
//   .badge-truefalse { background: #ede9fe; color: #5b21b6; }
//   .badge-shortanswer { background: #fce7f3; color: #9d174d; }

//   .login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--ink); padding: 2rem; }
//   .login-card { background: white; border-radius: 16px; padding: 3rem; width: 100%; max-width: 420px; box-shadow: var(--shadow-lg); }
//   .login-logo { text-align: center; margin-bottom: 2rem; }
//   .login-logo h1 { font-size: 1.8rem; }
//   .login-logo span { color: var(--accent); }
//   .login-logo p { color: var(--muted); font-size: 0.85rem; margin-top: 0.3rem; }
//   .login-tabs { display: flex; border-bottom: 1px solid var(--border); margin-bottom: 1.5rem; }
//   .login-tab { flex: 1; padding: 0.6rem; text-align: center; cursor: pointer; font-size: 0.85rem; color: var(--muted); border-bottom: 2px solid transparent; transition: all 0.15s; }
//   .login-tab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 600; }
//   .demo-creds { background: var(--cream); border-radius: 8px; padding: 0.75rem 1rem; font-size: 0.78rem; color: var(--muted); margin-top: 1rem; line-height: 1.7; }
//   .demo-creds strong { color: var(--ink); }

//   .exam-container { max-width: 800px; margin: 0 auto; }
//   .exam-header { background: var(--ink); color: white; border-radius: 12px; padding: 1.5rem; margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; }
//   .exam-timer { font-family: 'Playfair Display', serif; font-size: 2rem; font-weight: 900; }
//   .exam-timer.warning { color: var(--accent); animation: pulse 1s infinite; }
//   @keyframes pulse { 0%,100%{opacity:1}50%{opacity:0.6} }
//   .question-card { background: white; border-radius: 12px; border: 1px solid var(--border); padding: 1.75rem; margin-bottom: 1rem; }
//   .question-num { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 600; margin-bottom: 0.5rem; }
//   .question-text { font-size: 1.05rem; font-weight: 500; margin-bottom: 1.25rem; line-height: 1.5; }
//   .option { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border: 1.5px solid var(--border); border-radius: 8px; cursor: pointer; margin-bottom: 0.5rem; transition: all 0.15s; font-size: 0.9rem; }
//   .option:hover { border-color: var(--accent2); background: #eff6ff; }
//   .option.selected { border-color: var(--accent2); background: #eff6ff; }
//   .option.correct { border-color: var(--success); background: #f0fdf4; }
//   .option.wrong { border-color: var(--danger); background: #fef2f2; }
//   .option-letter { width: 28px; height: 28px; border-radius: 50%; background: var(--cream); border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 700; flex-shrink: 0; }
//   .option.selected .option-letter { background: var(--accent2); border-color: var(--accent2); color: white; }
//   .option.correct .option-letter { background: var(--success); border-color: var(--success); color: white; }
//   .option.wrong .option-letter { background: var(--danger); border-color: var(--danger); color: white; }
//   .question-nav { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 1rem 0; }
//   .q-dot { width: 32px; height: 32px; border-radius: 6px; border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 600; cursor: pointer; transition: all 0.15s; }
//   .q-dot.answered { background: var(--accent2); border-color: var(--accent2); color: white; }
//   .q-dot.current { border-color: var(--accent); color: var(--accent); }

//   .result-hero { text-align: center; padding: 2.5rem; }
//   .result-score { font-family: 'Playfair Display', serif; font-size: 4rem; font-weight: 900; }
//   .result-score.pass { color: var(--success); }
//   .result-score.fail { color: var(--danger); }
//   .result-score.pending_review { color: var(--gold); }

//   .progress-bar { height: 10px; border-radius: 5px; background: var(--border); overflow: hidden; margin: 0.5rem 0; }
//   .progress-fill { height: 100%; border-radius: 5px; background: var(--accent2); transition: width 0.6s ease; }
//   .progress-fill.pass { background: var(--success); }
//   .progress-fill.fail { background: var(--danger); }
//   .progress-fill.pending_review { background: var(--gold); }

//   .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem; }
//   .modal { background: white; border-radius: 16px; width: 100%; max-width: 580px; max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg); }
//   .modal-header { padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
//   .modal-body { padding: 1.5rem; }
//   .modal-footer { padding: 1rem 1.5rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 0.75rem; }

//   .empty { text-align: center; padding: 3rem; color: var(--muted); }
//   .empty-icon { font-size: 3rem; margin-bottom: 0.75rem; }
//   .empty h3 { font-family: 'DM Sans', sans-serif; font-weight: 600; margin-bottom: 0.4rem; }

//   .page-header { margin-bottom: 1.75rem; display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 1rem; }
//   .page-title { font-size: 1.75rem; font-weight: 900; }
//   .page-subtitle { color: var(--muted); font-size: 0.875rem; margin-top: 0.2rem; }

//   .divider { height: 1px; background: var(--border); margin: 1.25rem 0; }
//   .text-muted { color: var(--muted); }
//   .text-sm { font-size: 0.825rem; }
//   .flex { display: flex; }
//   .items-center { align-items: center; }
//   .gap-2 { gap: 0.5rem; }
//   .gap-3 { gap: 0.75rem; }
//   .font-bold { font-weight: 700; }
//   .alert { padding: 0.75rem 1rem; border-radius: 8px; font-size: 0.875rem; margin-bottom: 1rem; }
//   .alert-error { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
//   .alert-success { background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; }
//   .alert-warning { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
//   .alert-info { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
//   .chip-group { display: flex; flex-wrap: wrap; gap: 0.4rem; }
//   .chip { background: var(--cream); border: 1px solid var(--border); border-radius: 20px; padding: 2px 10px; font-size: 0.75rem; color: var(--ink); cursor: pointer; transition: all 0.12s; }
//   .chip:hover,.chip.active { background: var(--ink); color: white; border-color: var(--ink); }

//   .loading-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--ink); flex-direction: column; gap: 1rem; }
//   .spinner { width: 40px; height: 40px; border: 3px solid rgba(255,255,255,0.1); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; }
//   @keyframes spin { to { transform: rotate(360deg); } }
//   .loading-screen p { color: #aaa; font-size: 0.9rem; }

//   /* Exam Instructions overlay */
//   .instructions-overlay { position: fixed; inset: 0; background: rgba(13,13,26,0.85); z-index: 300; display: flex; align-items: center; justify-content: center; padding: 1rem; }
//   .instructions-card { background: white; border-radius: 16px; width: 100%; max-width: 640px; max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg); }
//   .instructions-header { background: var(--ink); color: white; padding: 1.75rem 2rem; border-radius: 16px 16px 0 0; }
//   .instructions-body { padding: 1.75rem 2rem; }
//   .instructions-footer { padding: 1.25rem 2rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 0.75rem; }
//   .instructions-list { list-style: none; padding: 0; }
//   .instructions-list li { display: flex; gap: 0.75rem; padding: 0.6rem 0; border-bottom: 1px solid var(--border); font-size: 0.9rem; line-height: 1.5; }
//   .instructions-list li:last-child { border-bottom: none; }
//   .instructions-list li::before { content: '›'; color: var(--accent); font-weight: 700; font-size: 1.1rem; flex-shrink: 0; margin-top: 1px; }

//   /* True/False options */
//   .tf-options { display: flex; gap: 1rem; margin-top: 0.5rem; }
//   .tf-btn { flex: 1; padding: 0.85rem; border-radius: 8px; border: 1.5px solid var(--border); cursor: pointer; font-size: 0.95rem; font-weight: 600; text-align: center; transition: all 0.15s; background: white; }
//   .tf-btn:hover { border-color: var(--accent2); background: #eff6ff; }
//   .tf-btn.selected { border-color: var(--accent2); background: #eff6ff; color: var(--accent2); }
//   .tf-btn.correct { border-color: var(--success); background: #f0fdf4; color: var(--success); }
//   .tf-btn.wrong { border-color: var(--danger); background: #fef2f2; color: var(--danger); }
// `;

// // ─── ICONS ────────────────────────────────────────────────────────────────────
// const Icon = ({ name, size = 16, color = 'currentColor' }) => {
//   const paths = {
//     dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
//     exam:      'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z',
//     question:  'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z',
//     users:     'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
//     result:    'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z',
//     logout:    'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
//     add:       'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
//     edit:      'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
//     delete:    'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
//     check:     'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
//     close:     'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
//     clock:     'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z',
//     play:      'M8 5v14l11-7z',
//     chart:     'M9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4zm2.5 2.1h-15V5h15v14.1zm0-16.1h-15c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
//     shield:    'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
//     reval:     'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z',
//     info:      'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
//   };
//   return (
//     <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
//       <path d={paths[name] || ''} />
//     </svg>
//   );
// };

// // ─── MODAL ────────────────────────────────────────────────────────────────────
// function Modal({ open, onClose, title, children, footer }) {
//   if (!open) return null;
//   return (
//     <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
//       <div className="modal">
//         <div className="modal-header">
//           <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontSize: '1.1rem', fontWeight: 700 }}>{title}</h3>
//           <button className="btn btn-ghost btn-sm" onClick={onClose}><Icon name="close" size={18} /></button>
//         </div>
//         <div className="modal-body">{children}</div>
//         {footer && <div className="modal-footer">{footer}</div>}
//       </div>
//     </div>
//   );
// }

// // ─── LOGIN PAGE ───────────────────────────────────────────────────────────────
// function LoginPage({ onLogin, onRegister }) {
//   const [tab, setTab]   = useState('login');
//   const [form, setForm] = useState({ email: '', password: '', name: '', regNo: '' });
//   const [error, setError] = useState('');

//   const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

//   const handleLogin = () => {
//     setError('');
//     const res = onLogin(form.email, form.password);
//     if (!res.success) setError(res.error);
//   };

//   const handleRegister = () => {
//     setError('');
//     if (!form.name || !form.email || !form.password || !form.regNo) {
//       setError('All fields are required'); return;
//     }
//     const res = onRegister(form);
//     if (res && res.success === false) setError(res.error);
//     else { setTab('login'); setError(''); }
//   };

//   return (
//     <div className="login-page">
//       <div className="login-card">
//         <div className="login-logo">
//           <h1>OES <span>Portal</span></h1>
//           <p>Online Examination System · VIT Vellore</p>
//         </div>
//         <div className="login-tabs">
//           <div className={`login-tab ${tab === 'login' ? 'active' : ''}`}
//             onClick={() => { setTab('login'); setError(''); }}>Sign In</div>
//           <div className={`login-tab ${tab === 'register' ? 'active' : ''}`}
//             onClick={() => { setTab('register'); setError(''); }}>Register</div>
//         </div>
//         {error && <div className="alert alert-error">{error}</div>}
//         {tab === 'login' ? (
//           <>
//             <div className="form-group">
//               <label className="form-label">Email</label>
//               <input className="form-input" type="email" placeholder="your@email.edu"
//                 value={form.email} onChange={e => set('email', e.target.value)}
//                 onKeyDown={e => e.key === 'Enter' && handleLogin()} />
//             </div>
//             <div className="form-group">
//               <label className="form-label">Password</label>
//               <input className="form-input" type="password" placeholder="••••••••"
//                 value={form.password} onChange={e => set('password', e.target.value)}
//                 onKeyDown={e => e.key === 'Enter' && handleLogin()} />
//             </div>
//             <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleLogin}>
//               Sign In
//             </button>
//             <div className="demo-creds">
//               <strong>Demo credentials:</strong><br />
//               Admin: admin@oes.edu / admin123<br />
//               Examiner: smith@oes.edu / exam123<br />
//               Student: arunima@oes.edu / student123
//             </div>
//           </>
//         ) : (
//           <>
//             <div className="form-group">
//               <label className="form-label">Full Name</label>
//               <input className="form-input" placeholder="Your full name"
//                 value={form.name} onChange={e => set('name', e.target.value)} />
//             </div>
//             <div className="form-row">
//               <div className="form-group">
//                 <label className="form-label">Email</label>
//                 <input className="form-input" type="email" placeholder="you@oes.edu"
//                   value={form.email} onChange={e => set('email', e.target.value)} />
//               </div>
//               <div className="form-group">
//                 <label className="form-label">Reg. No</label>
//                 <input className="form-input" placeholder="23BITXXXX"
//                   value={form.regNo} onChange={e => set('regNo', e.target.value)} />
//               </div>
//             </div>
//             <div className="form-group">
//               <label className="form-label">Password</label>
//               <input className="form-input" type="password" placeholder="Create a password"
//                 value={form.password} onChange={e => set('password', e.target.value)} />
//             </div>
//             <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleRegister}>
//               Create Account
//             </button>
//           </>
//         )}
//       </div>
//     </div>
//   );
// }

// // ─── DASHBOARD ────────────────────────────────────────────────────────────────
// function Dashboard({ store }) {
//   const { currentUser, exams, results, questions, users } = store;
//   const role = currentUser.role;

//   if (role === 'student') {
//     const myResults  = results.filter(r => r.studentId === currentUser.id);
//     const available  = exams.filter(e => e.status === 'upcoming' && e.allowedStudents?.includes(currentUser.id));
//     const attempted  = myResults.length;
//     const graded = myResults.filter(r => r.status !== 'pending_review');
//     const avgScore   = graded.length ? Math.round(graded.reduce((a, r) => a + (r.score / r.totalMarks * 100), 0) / graded.length) : 0;
//     const passRate   = graded.length ? Math.round(graded.filter(r => r.status === 'pass').length / graded.length * 100) : 0;
//     return (
//       <div>
//         <div className="page-header">
//           <div>
//             <h2 className="page-title">Welcome back, {currentUser.name}</h2>
//             <p className="page-subtitle">Reg No: {currentUser.regNo || '—'}</p>
//           </div>
//         </div>
//         <div className="stat-grid">
//           <div className="stat-card"><div className="stat-label">Available Exams</div><div className="stat-value" style={{ color: 'var(--accent2)' }}>{available.length}</div></div>
//           <div className="stat-card"><div className="stat-label">Exams Attempted</div><div className="stat-value">{attempted}</div></div>
//           <div className="stat-card"><div className="stat-label">Avg Score</div><div className="stat-value" style={{ color: 'var(--success)' }}>{avgScore}%</div></div>
//           <div className="stat-card"><div className="stat-label">Pass Rate</div><div className="stat-value">{passRate}%</div></div>
//         </div>
//         <div className="card">
//           <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Results</span></div>
//           <div className="table-wrap">
//             <table>
//               <thead><tr><th>Exam</th><th>Score</th><th>Status</th><th>Date</th></tr></thead>
//               <tbody>
//                 {myResults.slice(-5).reverse().map(r => {
//                   const exam = exams.find(e => e.id === r.examId);
//                   return (
//                     <tr key={r.id}>
//                       <td className="font-bold">{exam?.title || r.examId}</td>
//                       <td>{r.score}/{r.totalMarks}{r.totalMarks ? ` (${Math.round(r.score / r.totalMarks * 100)}%)` : ''}</td>
//                       <td><span className={`badge badge-${r.status}`}>{r.status.replace(/_/g, ' ')}</span></td>
//                       <td className="text-muted text-sm">{new Date(r.submittedAt).toLocaleDateString()}</td>
//                     </tr>
//                   );
//                 })}
//                 {!myResults.length && (
//                   <tr><td colSpan={4} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No exams attempted yet</td></tr>
//                 )}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   const stats = role === 'admin'
//     ? [
//         { label: 'Total Users',    value: users.length,    color: 'var(--accent2)' },
//         { label: 'Total Exams',    value: exams.length },
//         { label: 'Questions',      value: questions.length },
//         { label: 'Results',        value: results.length,  color: 'var(--success)' },
//       ]
//     : [
//         { label: 'My Exams',       value: exams.filter(e => e.createdBy === currentUser.id).length },
//         { label: 'Questions',      value: questions.length },
//         { label: 'Submissions',    value: results.filter(r => exams.find(e => e.id === r.examId && e.createdBy === currentUser.id)).length, color: 'var(--success)' },
//         { label: 'Pass Rate',      value: (() => { const ids = exams.filter(e => e.createdBy === currentUser.id).map(e => e.id); const rel = results.filter(r => ids.includes(r.examId) && r.status !== 'pending_review'); return rel.length ? Math.round(rel.filter(r => r.status === 'pass').length / rel.length * 100) + '%' : '—'; })() },
//       ];

//   const pendingManual = results.filter(r => r.status === 'pending_review').length;

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">Dashboard</h2><p className="page-subtitle">Overview of the Online Examination System</p></div>
//       </div>
//       {!!pendingManual && (
//         <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
//           <strong>{pendingManual}</strong> submission{pendingManual === 1 ? '' : 's'} flagged for manual review (missing answer key). Open <strong>Results</strong> to review.
//         </div>
//       )}
//       <div className="stat-grid">
//         {stats.map((s, i) => (
//           <div key={i} className="stat-card">
//             <div className="stat-label">{s.label}</div>
//             <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
//           </div>
//         ))}
//       </div>
//       <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
//         <div className="card">
//           <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Exams</span></div>
//           <div className="table-wrap">
//             <table>
//               <thead><tr><th>Title</th><th>Status</th><th>Marks</th></tr></thead>
//               <tbody>
//                 {exams.slice(-5).reverse().map(e => (
//                   <tr key={e.id}>
//                     <td className="font-bold">{e.title}</td>
//                     <td><span className={`badge badge-${e.status}`}>{e.status}</span></td>
//                     <td>{e.totalMarks}</td>
//                   </tr>
//                 ))}
//                 {!exams.length && <tr><td colSpan={3} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No exams yet</td></tr>}
//               </tbody>
//             </table>
//           </div>
//         </div>
//         <div className="card">
//           <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Submissions</span></div>
//           <div className="table-wrap">
//             <table>
//               <thead><tr><th>Student</th><th>Score</th><th>Status</th></tr></thead>
//               <tbody>
//                 {results.slice(-5).reverse().map(r => (
//                   <tr key={r.id}>
//                     <td className="font-bold">{r.studentName}</td>
//                     <td>{r.score}/{r.totalMarks}</td>
//                     <td><span className={`badge badge-${r.status}`}>{r.status}</span></td>
//                   </tr>
//                 ))}
//                 {!results.length && <tr><td colSpan={3} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No submissions yet</td></tr>}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }

// // ─── QUESTION BANK ────────────────────────────────────────────────────────────
// function QuestionBank({ store }) {
//   const { questions, addQuestion, updateQuestion, deleteQuestion } = store;
//   const [modal, setModal]   = useState(false);
//   const [editing, setEditing] = useState(null);
//   const [filter, setFilter] = useState('all');
//   const [confirm, setConfirm] = useState(null);
//   const blank = { subject: '', text: '', type: 'mcq', options: ['', '', '', ''], answer: 0, difficulty: 'Easy', marks: 2, noAnswerKey: false };
//   const [form, setForm] = useState(blank);

//   const subjects = [...new Set(questions.map(q => q.subject))];

//   const openAdd  = () => { setEditing(null); setForm(blank); setModal(true); };
//   const openEdit = (q) => {
//     setEditing(q.id);
//     const qType = q.type || 'mcq';
//     setForm({
//       ...q,
//       type: qType,
//       options: qType === 'truefalse' ? ['True', 'False'] : [...(q.options || ['', '', '', ''])],
//       noAnswerKey: !questionHasAnswerKey(q),
//     });
//     setModal(true);
//   };

//   const handleTypeChange = (newType) => {
//     setForm(f => ({
//       ...f,
//       type: newType,
//       options: newType === 'truefalse' ? ['True', 'False'] : (newType === 'mcq' ? ['', '', '', ''] : []),
//       answer: newType === 'truefalse' ? 0 : (newType === 'shortanswer' ? '' : 0),
//       noAnswerKey: newType === 'shortanswer' ? true : f.noAnswerKey,
//     }));
//   };

//   const handleSave = () => {
//     if (!form.text || !form.subject) return;
//     if (form.type === 'mcq' && form.options.some(o => !o)) return;
//     if (!form.noAnswerKey && form.type !== 'shortanswer' && (form.answer === null || form.answer === undefined)) return;
//     const { noAnswerKey, ...rest } = form;
//     const payload = {
//       ...rest,
//       answer: (noAnswerKey || form.type === 'shortanswer') ? null : form.answer,
//       options: form.type === 'shortanswer' ? [] : form.options,
//     };
//     if (editing) updateQuestion(editing, payload);
//     else addQuestion(payload);
//     setModal(false);
//   };

//   const filtered = filter === 'all' ? questions : questions.filter(q => q.subject === filter);

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">Question Bank</h2><p className="page-subtitle">{questions.length} questions · {subjects.length} subjects</p></div>
//         <button className="btn btn-primary" onClick={openAdd}><Icon name="add" size={16} />Add Question</button>
//       </div>
//       <div className="chip-group" style={{ marginBottom: '1rem' }}>
//         <div className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</div>
//         {subjects.map(s => <div key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s}</div>)}
//       </div>
//       <div className="card">
//         <div className="table-wrap">
//           <table>
//             <thead><tr><th>#</th><th>Question</th><th>Type</th><th>Subject</th><th>Difficulty</th><th>Marks</th><th>Actions</th></tr></thead>
//             <tbody>
//               {filtered.map((q, i) => (
//                 <tr key={q.id}>
//                   <td className="text-muted text-sm">{i + 1}</td>
//                   <td style={{ maxWidth: 300 }}>
//                     <div style={{ fontWeight: 500 }}>{q.text}</div>
//                     {(q.type === 'mcq' || !q.type) && (
//                       <div className="text-muted text-sm">{q.options.map((o, j) => <span key={j} style={{ marginRight: 8 }}>{String.fromCharCode(65 + j)}) {o}</span>)}</div>
//                     )}
//                     {q.type === 'truefalse' && <div className="text-muted text-sm">True / False</div>}
//                     {q.type === 'shortanswer' && <div className="text-muted text-sm">Short answer (manual review)</div>}
//                   </td>
//                   <td><span className={`badge badge-${q.type || 'mcq'}`}>{q.type || 'mcq'}</span></td>
//                   <td>{q.subject}</td>
//                   <td>
//                     <span className={`badge badge-${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
//                     {!questionHasAnswerKey(q) && q.type !== 'shortanswer' && <span className="badge badge-pending_review" style={{ marginLeft: 6 }}>No answer key</span>}
//                   </td>
//                   <td>{q.marks}</td>
//                   <td>
//                     <div className="flex gap-2">
//                       <button className="btn btn-outline btn-sm" onClick={() => openEdit(q)}><Icon name="edit" size={14} /></button>
//                       <button className="btn btn-danger btn-sm" onClick={() => setConfirm(q.id)}><Icon name="delete" size={14} /></button>
//                     </div>
//                   </td>
//                 </tr>
//               ))}
//               {!filtered.length && (
//                 <tr><td colSpan={7}>
//                   <div className="empty"><div className="empty-icon">📋</div><h3>No questions found</h3></div>
//                 </td></tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Question' : 'Add Question'}
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button>
//             <button className="btn btn-primary" onClick={handleSave}>Save Question</button>
//           </>
//         }>
//         <div className="form-row">
//           <div className="form-group">
//             <label className="form-label">Subject</label>
//             <input className="form-input" placeholder="e.g. Data Structures"
//               value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
//           </div>
//           <div className="form-group">
//             <label className="form-label">Question Type</label>
//             <select className="form-input form-select" value={form.type || 'mcq'}
//               onChange={e => handleTypeChange(e.target.value)}>
//               <option value="mcq">Multiple Choice (MCQ)</option>
//               <option value="truefalse">True / False</option>
//               <option value="shortanswer">Short Answer</option>
//             </select>
//           </div>
//         </div>
//         <div className="form-row">
//           <div className="form-group">
//             <label className="form-label">Difficulty</label>
//             <select className="form-input form-select" value={form.difficulty}
//               onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}>
//               <option>Easy</option><option>Medium</option><option>Hard</option>
//             </select>
//           </div>
//           <div className="form-group">
//             <label className="form-label">Marks</label>
//             <input className="form-input" type="number" min={1} max={10}
//               value={form.marks} onChange={e => setForm(f => ({ ...f, marks: +e.target.value }))} />
//           </div>
//         </div>
//         <div className="form-group">
//           <label className="form-label">Question Text</label>
//           <textarea className="form-input" rows={3} placeholder="Enter the question..."
//             value={form.text} onChange={e => setForm(f => ({ ...f, text: e.target.value }))}
//             style={{ resize: 'vertical' }} />
//         </div>

//         {/* MCQ Options */}
//         {(form.type === 'mcq' || !form.type) && (
//           <>
//             <div className="form-group">
//               <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
//                 <input type="checkbox" checked={form.noAnswerKey}
//                   onChange={e => setForm(f => ({ ...f, noAnswerKey: e.target.checked }))} />
//                 No answer key yet (submission will be flagged for manual review)
//               </label>
//             </div>
//             {form.options.map((o, i) => (
//               <div className="form-group" key={i}>
//                 <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
//                   <input type="radio" checked={form.answer === i} disabled={form.noAnswerKey}
//                     onChange={() => setForm(f => ({ ...f, answer: i }))} />
//                   Option {String.fromCharCode(65 + i)}
//                   {!form.noAnswerKey && form.answer === i && <span style={{ color: 'var(--success)', fontSize: '0.7rem', fontWeight: 600 }}>✓ Correct Answer</span>}
//                 </label>
//                 <input className="form-input" placeholder={`Option ${String.fromCharCode(65 + i)}`} value={o}
//                   onChange={e => { const opts = [...form.options]; opts[i] = e.target.value; setForm(f => ({ ...f, options: opts })); }} />
//               </div>
//             ))}
//           </>
//         )}

//         {/* True/False */}
//         {form.type === 'truefalse' && (
//           <div className="form-group">
//             <label className="form-label">Correct Answer</label>
//             <div className="flex gap-2">
//               {['True', 'False'].map((val, i) => (
//                 <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.5rem 1rem', border: '1.5px solid var(--border)', borderRadius: 7, flex: 1, justifyContent: 'center', background: form.answer === i ? '#eff6ff' : 'white', borderColor: form.answer === i ? 'var(--accent2)' : 'var(--border)' }}>
//                   <input type="radio" checked={form.answer === i} onChange={() => setForm(f => ({ ...f, answer: i }))} />
//                   {val}
//                 </label>
//               ))}
//             </div>
//           </div>
//         )}

//         {/* Short Answer */}
//         {form.type === 'shortanswer' && (
//           <div className="alert alert-info">
//             Short answer questions are always sent for manual review. Students type a free-text response.
//           </div>
//         )}
//       </Modal>

//       <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete Question"
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
//             <button className="btn btn-danger" onClick={() => { deleteQuestion(confirm); setConfirm(null); }}>Delete</button>
//           </>
//         }>
//         <p>Are you sure you want to delete this question? This cannot be undone.</p>
//       </Modal>
//     </div>
//   );
// }

// // ─── EXAM MANAGEMENT ──────────────────────────────────────────────────────────
// function ExamManagement({ store }) {
//   const { exams, questions, users, addExam, updateExam, deleteExam, currentUser } = store;
//   const [modal, setModal]     = useState(false);
//   const [editing, setEditing] = useState(null);
//   const [confirm, setConfirm] = useState(null);
//   const blank = {
//     title: '', subject: '', duration: 30, totalMarks: 0, scheduledAt: '',
//     questionIds: [], allowedStudents: [],
//     negativeMarking: false, negativeValue: 0,
//     instructions: '',
//     resultVisibleAt: '',
//   };
//   const [form, setForm] = useState(blank);

//   const students = users.filter(u => u.role === 'student');
//   const subjects = [...new Set(questions.map(q => q.subject))];
//   const filteredQs = form.subject ? questions.filter(q => q.subject === form.subject) : questions;

//   const openAdd = () => {
//     setEditing(null);
//     setForm({ ...blank, allowedStudents: students.map(s => s.id) });
//     setModal(true);
//   };
//   const openEdit = (e) => {
//     setEditing(e.id);
//     setForm({
//       ...e,
//       scheduledAt: isoToDatetimeLocalInput(e.scheduledAt),
//       resultVisibleAt: isoToDatetimeLocalInput(e.resultVisibleAt),
//       questionIds: [...e.questionIds],
//       allowedStudents: [...(e.allowedStudents || [])],
//       negativeMarking: e.negativeMarking || false,
//       negativeValue: e.negativeValue || 0,
//       instructions: e.instructions || '',
//     });
//     setModal(true);
//   };

//   const toggleQ = (qid) => {
//     setForm(f => {
//       const ids = f.questionIds.includes(qid)
//         ? f.questionIds.filter(id => id !== qid)
//         : [...f.questionIds, qid];
//       const marks = ids.reduce((sum, id) => {
//         const q = questions.find(q => q.id === id);
//         return sum + (q?.marks || 2);
//       }, 0);
//       return { ...f, questionIds: ids, totalMarks: marks };
//     });
//   };

//   const toggleStudent = (sid) => setForm(f => ({
//     ...f,
//     allowedStudents: f.allowedStudents.includes(sid)
//       ? f.allowedStudents.filter(id => id !== sid)
//       : [...f.allowedStudents, sid],
//   }));

//   const handleSave = () => {
//     if (!form.title || !form.scheduledAt || !form.questionIds.length) return;
//     const scheduledAt = localDatetimeInputToIso(form.scheduledAt);
//     const resultVisibleAt = form.resultVisibleAt ? localDatetimeInputToIso(form.resultVisibleAt) : null;
//     const status = new Date(scheduledAt) > new Date() ? 'upcoming' : 'completed';
//     if (editing) updateExam(editing, { ...form, scheduledAt, status, resultVisibleAt });
//     else addExam({ ...form, scheduledAt, status, resultVisibleAt });
//     setModal(false);
//   };

//   const myExams = currentUser.role === 'admin' ? exams : exams.filter(e => e.createdBy === currentUser.id);

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">Exam Management</h2><p className="page-subtitle">{myExams.length} exams</p></div>
//         <button className="btn btn-primary" onClick={openAdd}><Icon name="add" size={16} />Create Exam</button>
//       </div>
//       <div className="card">
//         <div className="table-wrap">
//           <table>
//             <thead><tr><th>Title</th><th>Subject</th><th>Duration</th><th>Questions</th><th>Marks</th><th>Scheduled</th><th>Status</th><th>Neg. Marking</th><th>Actions</th></tr></thead>
//             <tbody>
//               {myExams.map(e => (
//                 <tr key={e.id}>
//                   <td className="font-bold">{e.title}</td>
//                   <td>{e.subject}</td>
//                   <td>{e.duration} min</td>
//                   <td>{e.questionIds.length}</td>
//                   <td>{e.totalMarks}</td>
//                   <td className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</td>
//                   <td><span className={`badge badge-${e.status}`}>{e.status}</span></td>
//                   <td>
//                     {e.negativeMarking
//                       ? <span className="badge badge-fail">−{e.negativeValue} per wrong</span>
//                       : <span className="text-muted text-sm">None</span>
//                     }
//                   </td>
//                   <td>
//                     <div className="flex gap-2">
//                       <button className="btn btn-outline btn-sm" onClick={() => openEdit(e)}><Icon name="edit" size={14} /></button>
//                       <button className="btn btn-danger btn-sm" onClick={() => setConfirm(e.id)}><Icon name="delete" size={14} /></button>
//                     </div>
//                   </td>
//                 </tr>
//               ))}
//               {!myExams.length && (
//                 <tr><td colSpan={9}>
//                   <div className="empty"><div className="empty-icon">📝</div><h3>No exams yet</h3><p>Create your first exam above</p></div>
//                 </td></tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Exam' : 'Create Exam'}
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button>
//             <button className="btn btn-primary" onClick={handleSave}>Save Exam</button>
//           </>
//         }>
//         <div className="form-row">
//           <div className="form-group" style={{ gridColumn: '1/-1' }}>
//             <label className="form-label">Exam Title</label>
//             <input className="form-input" placeholder="e.g. Data Structures Midterm"
//               value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
//           </div>
//           <div className="form-group">
//             <label className="form-label">Subject</label>
//             <select className="form-input form-select" value={form.subject}
//               onChange={e => setForm(f => ({ ...f, subject: e.target.value, questionIds: [], totalMarks: 0 }))}>
//               <option value="">All Subjects</option>
//               {subjects.map(s => <option key={s}>{s}</option>)}
//             </select>
//           </div>
//           <div className="form-group">
//             <label className="form-label">Duration (minutes)</label>
//             <input className="form-input" type="number" min={5}
//               value={form.duration} onChange={e => setForm(f => ({ ...f, duration: +e.target.value }))} />
//           </div>
//           <div className="form-group" style={{ gridColumn: '1/-1' }}>
//             <label className="form-label">Schedule Date & Time</label>
//             <input className="form-input" type="datetime-local"
//               value={isoToDatetimeLocalInput(form.scheduledAt) || ''}
//               onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} />
//           </div>
//           {/* ── Result Visibility Date ── */}
//           <div className="form-group" style={{ gridColumn: '1/-1' }}>
//             <label className="form-label">Result Visible From (optional)</label>
//             <input className="form-input" type="datetime-local"
//               value={isoToDatetimeLocalInput(form.resultVisibleAt) || ''}
//               onChange={e => setForm(f => ({ ...f, resultVisibleAt: e.target.value }))} />
//             <div className="text-muted text-sm" style={{ marginTop: '0.3rem' }}>
//               Leave blank to show results immediately. Students cannot see pass/fail before this date.
//             </div>
//           </div>
//         </div>

//         {/* ── Negative Marking ── */}
//         <div className="form-group">
//           <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
//             <input type="checkbox" checked={form.negativeMarking}
//               onChange={e => setForm(f => ({ ...f, negativeMarking: e.target.checked, negativeValue: e.target.checked ? (f.negativeValue || 0.5) : 0 }))} />
//             Enable Negative Marking for wrong answers
//           </label>
//         </div>
//         {form.negativeMarking && (
//           <div className="form-group">
//             <label className="form-label">Marks deducted per wrong answer</label>
//             <input className="form-input" type="number" min={0.25} max={5} step={0.25}
//               value={form.negativeValue}
//               onChange={e => setForm(f => ({ ...f, negativeValue: +e.target.value }))} />
//           </div>
//         )}

//         {/* ── Exam Instructions ── */}
//         <div className="form-group">
//           <label className="form-label">Exam Instructions (shown to students before starting)</label>
//           <textarea className="form-input" rows={4}
//             placeholder="Enter instructions, rules, or guidelines for this exam..."
//             value={form.instructions}
//             onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
//             style={{ resize: 'vertical' }} />
//           <div className="text-muted text-sm" style={{ marginTop: '0.3rem' }}>
//             Tip: Enter one instruction per line. Each line will appear as a separate bullet.
//           </div>
//         </div>

//         <div className="form-group">
//           <label className="form-label">Select Questions (Total: {form.totalMarks} marks)</label>
//           <div style={{ maxHeight: 200, overflowY: 'auto', border: '1.5px solid var(--border)', borderRadius: 7, padding: '0.5rem' }}>
//             {filteredQs.map(q => (
//               <div key={q.id} onClick={() => toggleQ(q.id)}
//                 style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.4rem', cursor: 'pointer', borderRadius: 4, background: form.questionIds.includes(q.id) ? '#eff6ff' : '' }}>
//                 <input type="checkbox" checked={form.questionIds.includes(q.id)} readOnly style={{ marginTop: 3 }} />
//                 <div>
//                   <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{q.text}</div>
//                   <div className="text-muted text-sm">{q.subject} · {q.difficulty} · {q.marks} marks · <span className={`badge badge-${q.type || 'mcq'}`} style={{ fontSize: '0.6rem' }}>{q.type || 'mcq'}</span></div>
//                 </div>
//               </div>
//             ))}
//             {!filteredQs.length && <div className="text-muted text-sm" style={{ padding: '0.5rem' }}>No questions available</div>}
//           </div>
//         </div>
//         <div className="form-group">
//           <label className="form-label">Allowed Students</label>
//           <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
//             {students.map(s => (
//               <div key={s.id} className={`chip ${form.allowedStudents.includes(s.id) ? 'active' : ''}`}
//                 onClick={() => toggleStudent(s.id)}>{s.name}</div>
//             ))}
//             {!students.length && <span className="text-muted text-sm">No students registered yet</span>}
//           </div>
//         </div>
//       </Modal>

//       <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete Exam"
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
//             <button className="btn btn-danger" onClick={() => { deleteExam(confirm); setConfirm(null); }}>Delete</button>
//           </>
//         }>
//         <p>Delete this exam? The exam will be removed but existing results will remain.</p>
//       </Modal>
//     </div>
//   );
// }

// // ─── EXAM INSTRUCTIONS SCREEN ─────────────────────────────────────────────────
// function ExamInstructionsScreen({ exam, questions, onStart, onCancel }) {
//   const qs = exam.questionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
//   const typeCount = qs.reduce((acc, q) => { acc[q.type || 'mcq'] = (acc[q.type || 'mcq'] || 0) + 1; return acc; }, {});
//   const customLines = exam.instructions ? exam.instructions.split('\n').filter(l => l.trim()) : [];

//   return (
//     <div className="instructions-overlay">
//       <div className="instructions-card">
//         <div className="instructions-header">
//           <div style={{ fontSize: '0.75rem', color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem' }}>Exam Instructions</div>
//           <h2 style={{ color: 'white', fontSize: '1.4rem', marginBottom: '0.4rem' }}>{exam.title}</h2>
//           <div style={{ color: '#ccc', fontSize: '0.875rem' }}>{exam.subject} · {exam.duration} min · {exam.totalMarks} marks</div>
//         </div>
//         <div className="instructions-body">
//           {/* Exam meta */}
//           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
//             <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
//               <div className="text-muted text-sm">Questions</div>
//               <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{qs.length}</div>
//             </div>
//             <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
//               <div className="text-muted text-sm">Duration</div>
//               <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{exam.duration} min</div>
//             </div>
//             <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
//               <div className="text-muted text-sm">Total Marks</div>
//               <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{exam.totalMarks}</div>
//             </div>
//           </div>

//           {/* Question type breakdown */}
//           {Object.keys(typeCount).length > 1 && (
//             <div style={{ marginBottom: '1rem' }}>
//               <div className="form-label">Question Types</div>
//               <div className="flex gap-2" style={{ flexWrap: 'wrap', marginTop: '0.3rem' }}>
//                 {Object.entries(typeCount).map(([t, c]) => (
//                   <span key={t} className={`badge badge-${t}`}>{c} × {t}</span>
//                 ))}
//               </div>
//             </div>
//           )}

//           {/* Negative marking warning */}
//           {exam.negativeMarking && (
//             <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
//               ⚠ <strong>Negative Marking is enabled.</strong> Each wrong answer will deduct <strong>{exam.negativeValue} mark{exam.negativeValue !== 1 ? 's' : ''}</strong>. Unanswered questions carry no penalty.
//             </div>
//           )}

//           {/* Default instructions */}
//           <ul className="instructions-list">
//             <li>Once the exam begins, the timer cannot be paused.</li>
//             <li>The exam will auto-submit when the timer reaches zero.</li>
//             <li>You can navigate between questions using the question palette.</li>
//             <li>Ensure a stable internet connection throughout the exam.</li>
//             <li>Do not refresh or close the browser tab during the exam.</li>
//             {customLines.map((line, i) => <li key={i}>{line}</li>)}
//           </ul>
//         </div>
//         <div className="instructions-footer">
//           <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
//           <button className="btn btn-success" onClick={onStart}>
//             <Icon name="play" size={15} /> I Understand, Start Exam
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// }

// // ─── EXAM TAKING ──────────────────────────────────────────────────────────────
// function ExamTaking({ exam, questions, onSubmit, onCancel }) {
//   const qs = exam.questionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
//   const [current, setCurrent]   = useState(0);
//   const [answers, setAnswers]   = useState({});
//   const [timeLeft, setTimeLeft] = useState(exam.duration * 60);
//   const [submitted, setSubmitted] = useState(false);
//   const [result, setResult]     = useState(null);
//   const [confirmSubmit, setConfirmSubmit] = useState(false);
//   const submittingRef = useRef(false);  // ← guard against double-submit

//   useEffect(() => {
//     if (submitted) return;
//     const t = setInterval(() => setTimeLeft(prev => {
//       if (prev <= 1) { clearInterval(t); doSubmit(); return 0; }
//       return prev - 1;
//     }), 1000);
//     return () => clearInterval(t);
//   // eslint-disable-next-line
//   }, [submitted]);

//   const doSubmit = async () => {
//     if (submittingRef.current) return;   // ← prevent double-submit
//     submittingRef.current = true;
//     const res = await onSubmit(exam.id, answers);
//     setResult(res);
//     setSubmitted(true);
//     setConfirmSubmit(false);
//   };

//   const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

//   if (submitted && result) {
//     const hideSolutionKey = result.status === 'pending_review';
//     const pct = result.totalMarks ? Math.round(result.score / result.totalMarks * 100) : 0;
//     return (
//       <div className="exam-container">
//         <div className="card">
//           <div className="result-hero">
//             <div className="text-muted text-sm" style={{ marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600 }}>{exam.title} — Result</div>
//             <div className={`result-score ${result.status}`}>{result.score}/{result.totalMarks}</div>
//             <div className="progress-bar" style={{ width: 200, margin: '0.75rem auto' }}>
//               <div className={`progress-fill ${result.status}`} style={{ width: `${pct}%` }} />
//             </div>
//             <p style={{ color: 'var(--muted)' }}>{pct}% · <span className={`badge badge-${result.status}`}>{result.status.replace(/_/g, ' ').toUpperCase()}</span></p>
//             {exam.negativeMarking && (
//               <p className="text-muted text-sm" style={{ marginTop: '0.5rem' }}>Negative marking applied: −{exam.negativeValue} per wrong answer</p>
//             )}
//             {hideSolutionKey && (
//               <p className="alert alert-warning" style={{ marginTop: '1rem', textAlign: 'left', maxWidth: 420, margin: '1rem auto 0' }}>
//                 One or more questions had no answer key in the system. Your attempt is flagged for manual review; correct answers are not shown until evaluation is complete.
//               </p>
//             )}
//           </div>
//           <div className="divider" />
//           <div className="card-body">
//             <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '1rem' }}>{hideSolutionKey ? 'Your responses' : 'Answer Review'}</h3>
//             {qs.map((q, i) => {
//               const userAns = answers[q.id];
//               const correct = q.answer;
//               const qType = q.type || 'mcq';
//               return (
//                 <div key={q.id} style={{ marginBottom: '1.5rem' }}>
//                   <div className="question-num">Question {i + 1} · {q.marks} marks · <span className={`badge badge-${qType}`}>{qType}</span></div>
//                   <div className="question-text">{q.text}</div>

//                   {/* MCQ review */}
//                   {qType === 'mcq' && q.options.map((o, j) => {
//                     let cls = 'option';
//                     if (!hideSolutionKey && questionHasAnswerKey(q)) {
//                       if (j === correct) cls += ' correct';
//                       else if (j === userAns && userAns !== correct) cls += ' wrong';
//                     } else if (j === userAns) cls += ' selected';
//                     return (
//                       <div key={j} className={cls}>
//                         <div className="option-letter">{String.fromCharCode(65 + j)}</div>
//                         {o}
//                         {!hideSolutionKey && questionHasAnswerKey(q) && j === correct && <Icon name="check" size={14} color="var(--success)" />}
//                       </div>
//                     );
//                   })}

//                   {/* True/False review */}
//                   {qType === 'truefalse' && (
//                     <div className="tf-options">
//                       {['True', 'False'].map((val, j) => {
//                         let cls = 'tf-btn';
//                         if (!hideSolutionKey && questionHasAnswerKey(q)) {
//                           if (j === correct) cls += ' correct';
//                           else if (j === userAns && userAns !== correct) cls += ' wrong';
//                         } else if (j === userAns) cls += ' selected';
//                         return <div key={j} className={cls}>{val}</div>;
//                       })}
//                     </div>
//                   )}

//                   {/* Short Answer review */}
//                   {qType === 'shortanswer' && (
//                     <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', fontSize: '0.9rem', marginTop: '0.5rem' }}>
//                       <span className="text-muted text-sm">Your answer: </span>
//                       {userAns || <em className="text-muted">Not answered</em>}
//                     </div>
//                   )}

//                   {hideSolutionKey && !questionHasAnswerKey(q) && qType !== 'shortanswer' && (
//                     <div className="text-muted text-sm" style={{ marginTop: '0.4rem' }}>Answer key not available — pending manual marking.</div>
//                   )}
//                   {userAns === undefined && qType !== 'shortanswer' && <div className="text-muted text-sm" style={{ marginTop: '0.4rem' }}>⚠ Not answered</div>}
//                 </div>
//               );
//             })}
//             <button className="btn btn-secondary" onClick={onCancel}>← Back to Exams</button>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   const q = qs[current];
//   if (!q) return null;
//   const answered = Object.keys(answers).length;
//   const qType = q.type || 'mcq';

//   return (
//     <div className="exam-container">
//       <div className="exam-header">
//         <div>
//           <div style={{ fontSize: '0.75rem', color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{exam.title}</div>
//           <div style={{ marginTop: '0.25rem', color: '#ddd', fontSize: '0.85rem' }}>{answered}/{qs.length} answered</div>
//           {exam.negativeMarking && <div style={{ marginTop: '0.15rem', color: '#f87171', fontSize: '0.75rem' }}>−{exam.negativeValue} per wrong answer</div>}
//         </div>
//         <div style={{ textAlign: 'right' }}>
//           <div className={`exam-timer ${timeLeft < 120 ? 'warning' : ''}`}>{fmt(timeLeft)}</div>
//           <div style={{ fontSize: '0.7rem', color: '#aaa' }}>remaining</div>
//         </div>
//       </div>

//       <div className="question-nav">
//         {qs.map((_, i) => (
//           <div key={i}
//             className={`q-dot ${answers[qs[i].id] !== undefined ? 'answered' : ''} ${i === current ? 'current' : ''}`}
//             onClick={() => setCurrent(i)}>{i + 1}</div>
//         ))}
//       </div>

//       <div className="question-card">
//         <div className="question-num">
//           Question {current + 1} of {qs.length} · {q.marks} marks · {q.difficulty} · <span className={`badge badge-${qType}`}>{qType}</span>
//         </div>
//         <div className="question-text">{q.text}</div>

//         {/* MCQ options */}
//         {qType === 'mcq' && q.options.map((o, j) => (
//           <div key={j} className={`option ${answers[q.id] === j ? 'selected' : ''}`}
//             onClick={() => setAnswers(a => ({ ...a, [q.id]: j }))}>
//             <div className="option-letter">{String.fromCharCode(65 + j)}</div>
//             {o}
//           </div>
//         ))}

//         {/* True/False options */}
//         {qType === 'truefalse' && (
//           <div className="tf-options">
//             {['True', 'False'].map((val, j) => (
//               <div key={j}
//                 className={`tf-btn ${answers[q.id] === j ? 'selected' : ''}`}
//                 onClick={() => setAnswers(a => ({ ...a, [q.id]: j }))}>
//                 {val}
//               </div>
//             ))}
//           </div>
//         )}

//         {/* Short Answer */}
//         {qType === 'shortanswer' && (
//           <textarea
//             className="form-input"
//             rows={4}
//             placeholder="Type your answer here..."
//             value={answers[q.id] || ''}
//             onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
//             style={{ resize: 'vertical', marginTop: '0.5rem' }}
//           />
//         )}
//       </div>

//       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
//         <div className="flex gap-2">
//           <button className="btn btn-outline" disabled={current === 0} onClick={() => setCurrent(c => c - 1)}>← Previous</button>
//           <button className="btn btn-outline" disabled={current === qs.length - 1} onClick={() => setCurrent(c => c + 1)}>Next →</button>
//         </div>
//         <div className="flex gap-2">
//           <button className="btn btn-ghost" onClick={onCancel}>Exit</button>
//           <button className="btn btn-success" onClick={() => setConfirmSubmit(true)}>Submit Exam</button>
//         </div>
//       </div>

//       <Modal open={confirmSubmit} onClose={() => setConfirmSubmit(false)} title="Submit Exam?"
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setConfirmSubmit(false)}>Continue Exam</button>
//             <button className="btn btn-success" onClick={doSubmit}>Submit Now</button>
//           </>
//         }>
//         <p>You have answered <strong>{answered}</strong> of <strong>{qs.length}</strong> questions.</p>
//         {answered < qs.length && <p style={{ marginTop: '0.5rem', color: 'var(--danger)' }}>⚠ {qs.length - answered} question(s) unanswered. Submit anyway?</p>}
//         {exam.negativeMarking && <p style={{ marginTop: '0.5rem', color: 'var(--muted)', fontSize: '0.85rem' }}>Reminder: Negative marking is enabled (−{exam.negativeValue} per wrong answer).</p>}
//       </Modal>
//     </div>
//   );
// }

// // ─── STUDENT EXAMS ────────────────────────────────────────────────────────────
// function StudentExams({ store }) {
//   const { exams, questions, currentUser, submitExam, getStudentAttempted } = store;
//   const [taking, setTaking]   = useState(null);
//   const [showInstructions, setShowInstructions] = useState(null);

//   const myExams  = exams.filter(e => !e.allowedStudents?.length || e.allowedStudents.includes(currentUser.id));
//   const upcoming = myExams.filter(e => e.status === 'upcoming');
//   const past     = myExams.filter(e => e.status !== 'upcoming');

//   const handleStartClick = (e) => {
//     // Show instructions first
//     setShowInstructions(e);
//   };

//   if (showInstructions) {
//     return (
//       <ExamInstructionsScreen
//         exam={showInstructions}
//         questions={questions}
//         onStart={() => { setTaking(showInstructions); setShowInstructions(null); }}
//         onCancel={() => setShowInstructions(null)}
//       />
//     );
//   }

//   if (taking) return <ExamTaking exam={taking} questions={questions} onSubmit={submitExam} onCancel={() => setTaking(null)} />;

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">My Exams</h2><p className="page-subtitle">{upcoming.length} upcoming · {past.length} past</p></div>
//       </div>

//       <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.75rem' }}>Available Exams</h3>
//       <div className="card-grid" style={{ marginBottom: '2rem' }}>
//         {upcoming.map(e => {
//           const attempted = getStudentAttempted(e.id);
//           const now = new Date();
//           const scheduled = new Date(e.scheduledAt);
//           const notYet = now < scheduled;
//           // ← Allow early start (removed the "before scheduled time" block)
//           return (
//             <div key={e.id} className="card" style={{ padding: '1.5rem' }}>
//               <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
//                 <span className={`badge badge-${attempted ? 'completed' : 'upcoming'}`}>{attempted ? 'Completed' : 'Available'}</span>
//                 <span className="text-muted text-sm">{e.duration} min</span>
//               </div>
//               <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.25rem' }}>{e.title}</h3>
//               <p className="text-muted text-sm">{e.subject} · {e.questionIds.length} questions · {e.totalMarks} marks</p>
//               {e.negativeMarking && (
//                 <p className="text-sm" style={{ color: 'var(--danger)', marginTop: '0.2rem' }}>⚠ Negative marking: −{e.negativeValue} per wrong</p>
//               )}
//               <div className="divider" />
//               <div className="flex items-center gap-2" style={{ marginBottom: '1rem' }}>
//                 <Icon name="clock" size={14} color="var(--muted)" />
//                 <span className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</span>
//               </div>
//               <button
//       className="btn btn-primary"
//       style={{ width: '100%' }}
//       disabled={attempted || notYet}
//       onClick={() => handleStartClick(e)}
//       title={notYet ? `Exam starts at ${formatScheduledAt(e.scheduledAt)}` : ''}
//     >
//       {attempted
//         ? 'Already Attempted'
//         : notYet
//           ? <><Icon name="clock" size={14} />Starts {formatScheduledAt(e.scheduledAt)}</>
//           : <><Icon name="play" size={14} />Start Exam</>
//       }
//     </button>
//             </div>
//           );
//         })}
//         {!upcoming.length && (
//           <div className="empty" style={{ gridColumn: '1/-1' }}>
//             <div className="empty-icon">📅</div>
//             <h3>No upcoming exams</h3>
//             <p>Check back later</p>
//           </div>
//         )}
//       </div>

//       {!!past.length && (
//         <>
//           <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.75rem' }}>Past Exams</h3>
//           <div className="card">
//             <div className="table-wrap">
//               <table>
//                 <thead><tr><th>Title</th><th>Subject</th><th>Marks</th><th>Date</th></tr></thead>
//                 <tbody>
//                   {past.map(e => (
//                     <tr key={e.id}>
//                       <td className="font-bold">{e.title}</td>
//                       <td>{e.subject}</td>
//                       <td>{e.totalMarks}</td>
//                       <td className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           </div>
//         </>
//       )}
//     </div>
//   );
// }

// // ─── RESULTS ─────────────────────────────────────────────────────────────────
// function Results({ store }) {
//   const { results, exams, currentUser, revalRequests, submitRevalRequest, updateRevalStatus } = store;
//   const isStudent = currentUser.role === 'student';
//   const myResults = isStudent ? results.filter(r => r.studentId === currentUser.id) : results;
//   const graded    = myResults.filter(r => r.status !== 'pending_review');
//   const passes    = graded.filter(r => r.status === 'pass').length;
//   const avg       = graded.length ? Math.round(graded.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / graded.length) : 0;

//   const [revalModal, setRevalModal] = useState(null); // result object
//   const [revalReason, setRevalReason] = useState('');
//   const [revalMsg, setRevalMsg] = useState('');

//   const handleRevalSubmit = async () => {
//     if (!revalReason.trim()) { setRevalMsg('Please provide a reason.'); return; }
//     const res = await submitRevalRequest({ examId: revalModal.examId, resultId: revalModal.id, reason: revalReason });
//     if (res.success) {
//       setRevalMsg('✓ Reval request submitted successfully.');
//       setRevalReason('');
//     } else {
//       setRevalMsg(res.error);
//     }
//   };

//   // Check if result is visible to student
//   const isResultVisible = (result) => {
//     const exam = exams.find(e => e.id === result.examId);
//     if (!exam || !exam.resultVisibleAt) return true;
//     return new Date() >= new Date(exam.resultVisibleAt);
//   };

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">{isStudent ? 'My Results' : 'All Results'}</h2><p className="page-subtitle">{myResults.length} total submissions</p></div>
//       </div>
//       {!isStudent && (
//         <div className="stat-grid">
//           <div className="stat-card"><div className="stat-label">Submissions</div><div className="stat-value">{myResults.length}</div></div>
//           <div className="stat-card"><div className="stat-label">Pass Rate</div><div className="stat-value" style={{ color: 'var(--success)' }}>{graded.length ? Math.round(passes / graded.length * 100) : 0}%</div></div>
//           <div className="stat-card"><div className="stat-label">Avg Score</div><div className="stat-value">{avg}%</div></div>
//           <div className="stat-card"><div className="stat-label">Fails</div><div className="stat-value" style={{ color: 'var(--danger)' }}>{myResults.length - passes}</div></div>
//         </div>
//       )}
//       <div className="card" style={{ marginBottom: '1.5rem' }}>
//         <div className="table-wrap">
//           <table>
//             <thead>
//               <tr>
//                 {!isStudent && <th>Student</th>}
//                 <th>Exam</th><th>Score</th><th>Percentage</th><th>Status</th><th>Submitted</th>
//                 {isStudent && <th>Reval</th>}
//                 {!isStudent && <th>Result Visible</th>}
//               </tr>
//             </thead>
//             <tbody>
//               {myResults.map(r => {
//                 const exam = exams.find(e => e.id === r.examId);
//                 const pct  = r.totalMarks ? Math.round(r.score / r.totalMarks * 100) : 0;
//                 const visible = isResultVisible(r);
//                 const hasReval = revalRequests.some(rv => rv.result_id === r.id && rv.student_id === currentUser.id);
//                 return (
//                   <tr key={r.id}>
//                     {!isStudent && <td className="font-bold">{r.studentName}</td>}
//                     <td>{exam?.title || r.examId}</td>
//                     <td>{r.score}/{r.totalMarks}</td>
//                     <td>
//                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
//                         <div className="progress-bar" style={{ width: 80, margin: 0 }}>
//                           <div className={`progress-fill ${visible ? r.status : ''}`} style={{ width: `${r.totalMarks && visible ? pct : 0}%` }} />
//                         </div>
//                         <span className="text-sm">{r.totalMarks && visible ? `${pct}%` : '—'}</span>
//                       </div>
//                     </td>
//                     <td>
//                       {visible
//                         ? <span className={`badge badge-${r.status}`}>{r.status.replace(/_/g, ' ')}</span>
//                         : <span className="badge badge-upcoming">Results Pending</span>
//                       }
//                     </td>
//                     <td className="text-muted text-sm">{new Date(r.submittedAt).toLocaleString()}</td>
//                     {isStudent && (
//                       <td>
//                         {visible && r.status !== 'pending_review' ? (
//                           hasReval
//                             ? <span className="badge badge-pending">Reval Requested</span>
//                             : <button className="btn btn-outline btn-sm" onClick={() => { setRevalModal(r); setRevalMsg(''); setRevalReason(''); }}>Request Reval</button>
//                         ) : <span className="text-muted text-sm">—</span>}
//                       </td>
//                     )}
//                     {!isStudent && (
//                       <td className="text-muted text-sm">
//                         {exam?.resultVisibleAt ? formatScheduledAt(exam.resultVisibleAt) : 'Immediate'}
//                       </td>
//                     )}
//                   </tr>
//                 );
//               })}
//               {!myResults.length && (
//                 <tr><td colSpan={isStudent ? 6 : 7}>
//                   <div className="empty"><div className="empty-icon">📊</div><h3>No results yet</h3></div>
//                 </td></tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       {/* Reval Requests section for admin/examiner */}
//       {!isStudent && revalRequests.length > 0 && (
//         <div className="card">
//           <div className="card-header"><span style={{ fontWeight: 700 }}>Reval Requests</span></div>
//           <div className="table-wrap">
//             <table>
//               <thead><tr><th>Student</th><th>Exam</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
//               <tbody>
//                 {revalRequests.map(rv => {
//                   const exam = exams.find(e => e.id === rv.exam_id);
//                   return (
//                     <tr key={rv.id}>
//                       <td className="font-bold">{rv.student_name}</td>
//                       <td>{exam?.title || rv.exam_id}</td>
//                       <td style={{ maxWidth: 240, fontSize: '0.85rem' }}>{rv.reason}</td>
//                       <td><span className={`badge badge-${rv.status}`}>{rv.status}</span></td>
//                       <td>
//                         {rv.status === 'pending' && (
//                           <div className="flex gap-2">
//                             <button className="btn btn-success btn-sm" onClick={() => updateRevalStatus(rv.id, 'approved')}>Approve</button>
//                             <button className="btn btn-danger btn-sm" onClick={() => updateRevalStatus(rv.id, 'rejected')}>Reject</button>
//                           </div>
//                         )}
//                       </td>
//                     </tr>
//                   );
//                 })}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       )}

//       {/* Reval Request Modal */}
//       <Modal open={!!revalModal} onClose={() => setRevalModal(null)} title="Request Re-evaluation"
//         footer={
//           <>
//             <button className="btn btn-outline" onClick={() => setRevalModal(null)}>Close</button>
//             {!revalMsg.startsWith('✓') && (
//               <button className="btn btn-primary" onClick={handleRevalSubmit}>Submit Request</button>
//             )}
//           </>
//         }>
//         {revalMsg && (
//           <div className={`alert ${revalMsg.startsWith('✓') ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1rem' }}>{revalMsg}</div>
//         )}
//         {!revalMsg.startsWith('✓') && (
//           <div className="form-group">
//             <label className="form-label">Reason for Re-evaluation</label>
//             <textarea className="form-input" rows={4}
//               placeholder="Describe why you believe your answers deserve re-evaluation..."
//               value={revalReason}
//               onChange={e => setRevalReason(e.target.value)}
//               style={{ resize: 'vertical' }} />
//           </div>
//         )}
//       </Modal>
//     </div>
//   );
// }

// // ─── USER MANAGEMENT ─────────────────────────────────────────────────────────
// function UserManagement({ store }) {
//   const { users } = store;
//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">User Management</h2><p className="page-subtitle">{users.length} registered users</p></div>
//       </div>
//       <div className="stat-grid">
//         {['admin', 'examiner', 'student'].map(role => (
//           <div key={role} className="stat-card">
//             <div className="stat-label">{role}s</div>
//             <div className="stat-value">{users.filter(u => u.role === role).length}</div>
//           </div>
//         ))}
//       </div>
//       <div className="card">
//         <div className="table-wrap">
//           <table>
//             <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Reg. No</th></tr></thead>
//             <tbody>
//               {users.map(u => (
//                 <tr key={u.id}>
//                   <td className="font-bold">{u.name}</td>
//                   <td className="text-muted">{u.email}</td>
//                   <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
//                   <td className="text-muted text-sm">{u.regNo || '—'}</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   );
// }

// // ─── REPORTS ─────────────────────────────────────────────────────────────────
// function Reports({ store }) {
//   const { exams, results, questions, users } = store;
//   const subjects = [...new Set(questions.map(q => q.subject))];

//   const subjectStats = subjects.map(s => {
//     const qCount   = questions.filter(q => q.subject === s).length;
//     const sExams   = exams.filter(e => e.subject === s);
//     const sResults = results.filter(r => sExams.some(e => e.id === r.examId));
//     const avg = sResults.length
//       ? Math.round(sResults.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / sResults.length)
//       : 0;
//     return { subject: s, questions: qCount, exams: sExams.length, submissions: sResults.length, avg };
//   });

//   return (
//     <div>
//       <div className="page-header">
//         <div><h2 className="page-title">Reports & Analytics</h2><p className="page-subtitle">System-wide performance overview</p></div>
//       </div>
//       <div className="stat-grid">
//         <div className="stat-card"><div className="stat-label">Total Users</div><div className="stat-value">{users.length}</div></div>
//         <div className="stat-card"><div className="stat-label">Total Exams</div><div className="stat-value">{exams.length}</div></div>
//         <div className="stat-card"><div className="stat-label">Submissions</div><div className="stat-value">{results.length}</div></div>
//         <div className="stat-card"><div className="stat-label">Pass Rate</div>
//           <div className="stat-value" style={{ color: 'var(--success)' }}>
//             {(() => { const g = results.filter(r => r.status !== 'pending_review'); return g.length ? Math.round(g.filter(r => r.status === 'pass').length / g.length * 100) : 0; })()}%
//           </div>
//         </div>
//       </div>

//       <div className="card" style={{ marginBottom: '1rem' }}>
//         <div className="card-header"><span style={{ fontWeight: 700 }}>Subject-wise Performance</span></div>
//         <div className="table-wrap">
//           <table>
//             <thead><tr><th>Subject</th><th>Questions</th><th>Exams</th><th>Submissions</th><th>Avg Score</th></tr></thead>
//             <tbody>
//               {subjectStats.map(s => (
//                 <tr key={s.subject}>
//                   <td className="font-bold">{s.subject}</td>
//                   <td>{s.questions}</td><td>{s.exams}</td><td>{s.submissions}</td>
//                   <td>
//                     <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
//                       <div className="progress-bar" style={{ width: 80, margin: 0 }}>
//                         <div className="progress-fill pass" style={{ width: `${s.avg}%` }} />
//                       </div>
//                       <span>{s.avg}%</span>
//                     </div>
//                   </td>
//                 </tr>
//               ))}
//               {!subjectStats.length && <tr><td colSpan={5} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)' }}>No data yet</td></tr>}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       <div className="card">
//         <div className="card-header"><span style={{ fontWeight: 700 }}>Exam-wise Statistics</span></div>
//         <div className="table-wrap">
//           <table>
//             <thead><tr><th>Exam</th><th>Submissions</th><th>Avg Score</th><th>Pass Rate</th></tr></thead>
//             <tbody>
//               {exams.map(e => {
//                 const eResults = results.filter(r => r.examId === e.id);
//                 const avg = eResults.length ? Math.round(eResults.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / eResults.length) : 0;
//                 const pr  = eResults.length ? Math.round(eResults.filter(r => r.status === 'pass').length / eResults.length * 100) : 0;
//                 return (
//                   <tr key={e.id}>
//                     <td className="font-bold">{e.title}</td>
//                     <td>{eResults.length}</td>
//                     <td>{avg}%</td>
//                     <td><span className={`badge ${pr >= 50 ? 'badge-pass' : 'badge-fail'}`}>{pr}%</span></td>
//                   </tr>
//                 );
//               })}
//               {!exams.length && <tr><td colSpan={4} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)' }}>No exams yet</td></tr>}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   );
// }

// // ─── MAIN APP ─────────────────────────────────────────────────────────────────
// export default function App() {
//   const store = useStore();
//   const { currentUser, login, register, logout, loading } = store;
//   const [page, setPage] = useState('dashboard');

//   useEffect(() => { setPage('dashboard'); }, [currentUser]);
//   // ── Auto-notify students when result visibility date is reached ──
// useEffect(() => {
//   if (!currentUser) return;
//   const interval = setInterval(async () => {
//     const now = new Date();
//     for (const exam of exams) {
//       if (!exam.resultVisibleAt) continue;
//       if (now < new Date(exam.resultVisibleAt)) continue;

//       // Only notify students who appeared in this exam
//       const examResults = results.filter(r => r.examId === exam.id);
//       for (const result of examResults) {
//         // Check if notification already exists for this student+exam
//         const alreadyNotified = notifications.some(
//           n => n.exam_id === exam.id && n.user_id === result.studentId
//         );
//         if (alreadyNotified) continue;

//         const message = `Your result for "${exam.title}" is now available. Check your Results page.`;
//         const { data } = await supabase.from('notifications')
//           .insert([{ user_id: result.studentId, exam_id: exam.id, message, is_read: false }])
//           .select().single();
//         if (data) setNotifications(prev => [...prev, data]);
//       }
//     }
//   }, 30000);
//   return () => clearInterval(interval);
// // eslint-disable-next-line
// }, [exams, results, notifications, currentUser]);
//   if (loading) {
//     return (
//       <>
//         <style>{css}</style>
//         <div className="loading-screen">
//           <div className="spinner" />
//           <p>Connecting to database…</p>
//         </div>
//       </>
//     );
//   }

//   if (!currentUser) {
//     return (
//       <>
//         <style>{css}</style>
//         <LoginPage onLogin={login} onRegister={register} />
//       </>
//     );
//   }

//   const role = currentUser.role;
//   const nav = {
//     admin: [
//       { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
//       { key: 'exams',     label: 'Exam Management',  icon: 'exam'      },
//       { key: 'questions', label: 'Question Bank',    icon: 'question'  },
//       { key: 'results',   label: 'Results',          icon: 'result'    },
//       { key: 'users',     label: 'User Management',  icon: 'users'     },
//       { key: 'reports',   label: 'Reports',          icon: 'chart'     },
//     ],
//     examiner: [
//       { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
//       { key: 'exams',     label: 'My Exams',         icon: 'exam'      },
//       { key: 'questions', label: 'Question Bank',    icon: 'question'  },
//       { key: 'results',   label: 'Results',          icon: 'result'    },
//       { key: 'reports',   label: 'Reports',          icon: 'chart'     },
//     ],
//     student: [
//       { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
//       { key: 'exams',     label: 'My Exams',         icon: 'exam'      },
//       { key: 'results',   label: 'My Results',       icon: 'result'    },
//     ],
//   }[role] || [];

//   const renderPage = () => {
//     switch (page) {
//       case 'dashboard': return <Dashboard store={store} />;
//       case 'questions': return role !== 'student' ? <QuestionBank store={store} /> : <Dashboard store={store} />;
//       case 'exams':     return role === 'student'  ? <StudentExams store={store} /> : <ExamManagement store={store} />;
//       case 'results':   return <Results store={store} />;
//       case 'users':     return role === 'admin' ? <UserManagement store={store} /> : <Dashboard store={store} />;
//       case 'reports':   return <Reports store={store} />;
//       default:          return <Dashboard store={store} />;
//     }
//   };

//   return (
//     <>
//       <style>{css}</style>
//       <div className="app">
//         <nav className="nav">
//           <div className="nav-brand">OES <span>Portal</span></div>
//           <div className="nav-actions">
//             <div>
//               <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'white' }}>{currentUser.name}</div>
//               <div className="nav-user">{currentUser.email}</div>
//             </div>
//             <span className="badge" style={{
//               background: role === 'admin' ? '#7c3aed' : role === 'examiner' ? '#1d4ed8' : '#be185d',
//               color: 'white', fontSize: '0.65rem',
//             }}>{role}</span>
//             <button className="btn btn-ghost" onClick={logout} title="Logout">
//               <Icon name="logout" size={18} color="#aaa" />
//             </button>
//           </div>
//         </nav>
//         <div className="main">
//           <aside className="sidebar">
//             <div className="sidebar-section">Navigation</div>
//             {nav.map(item => (
//               <div key={item.key}
//                 className={`sidebar-item ${page === item.key ? 'active' : ''}`}
//                 onClick={() => setPage(item.key)}>
//                 <Icon name={item.icon} size={16} color={page === item.key ? 'var(--accent)' : 'var(--muted)'} />
//                 {item.label}
//               </div>
//             ))}
//           </aside>
//           <main className="content">{renderPage()}</main>
//         </div>
//       </div>
//     </>
//   );
// }


import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';

/** `<input type="datetime-local" />` value (local wall time) → ISO UTC for `timestamptz` */
function localDatetimeInputToIso(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toISOString();
}

/** DB `timestamptz` ISO string → value for `datetime-local` in the user's local zone */
function isoToDatetimeLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatScheduledAt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function questionHasAnswerKey(q) {
  return q && q.answer !== null && q.answer !== undefined;
}

// ─── SUPABASE DATA STORE ──────────────────────────────────────────────────────
function useStore() {
  const [users, setUsers]         = useState([]);
  const [questions, setQuestions] = useState([]);
  const [exams, setExams]         = useState([]);
  const [results, setResults]     = useState([]);
  const [revalRequests, setRevalRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading]     = useState(true);

  useEffect(() => { loadAll(); }, []);

  // ── Auto-update exam statuses every 30 seconds ──
  useEffect(() => {
    const interval = setInterval(() => {
      setExams(prev => prev.map(e => {
        const now = new Date();
        const scheduled = new Date(e.scheduledAt);
        const endTime = new Date(scheduled.getTime() + e.duration * 60000);
        if (e.status === 'upcoming' && now >= endTime) {
          // Update in DB too
          supabase.from('exams').update({ status: 'completed' }).eq('id', e.id);
          return { ...e, status: 'completed' };
        }
        if (e.status === 'completed' && now < scheduled) {
          supabase.from('exams').update({ status: 'upcoming' }).eq('id', e.id);
          return { ...e, status: 'upcoming' };
        }
        return e;
      }));
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadAll = async () => {
    setLoading(true);
    const [u, q, e, r, rv, notifs] = await Promise.all([
      supabase.from('users').select('*'),
      supabase.from('questions').select('*'),
      supabase.from('exams').select('*'),
      supabase.from('results').select('*'),
      supabase.from('reval_requests').select('*'),
      supabase.from('notifications').select('*'),
    ]);
    if (u.data) setUsers(u.data.map(mapUser));
    if (q.data) setQuestions(q.data.map(mapQuestion));
    if (e.data) {
      // Auto-fix statuses on load
      const now = new Date();
      const fixed = e.data.map(ex => {
        const scheduled = new Date(ex.scheduled_at);
        const endTime = new Date(scheduled.getTime() + ex.duration * 60000);
        let status = ex.status;
        if (status === 'upcoming' && now >= endTime) status = 'completed';
        if (status === 'completed' && now < scheduled) status = 'upcoming';
        if (status !== ex.status) {
          supabase.from('exams').update({ status }).eq('id', ex.id);
        }
        return mapExam({ ...ex, status });
      });
      setExams(fixed);
    }
    if (r.data) setResults(r.data.map(mapResult));
    if (rv.data) setRevalRequests(rv.data);
    if (notifs.data) setNotifications(notifs.data);
    setLoading(false);
  };

  // ── field mappers (snake_case → camelCase) ──
  const mapUser     = u => ({ ...u, regNo: u.reg_no });
  const mapQuestion = q => ({ ...q, options: q.options || [], type: q.type || 'mcq' });
  const mapExam     = e => ({
    ...e,
    scheduledAt:       e.scheduled_at,
    totalMarks:        e.total_marks,
    questionIds:       e.question_ids       || [],
    allowedStudents:   e.allowed_students   || [],
    createdBy:         e.created_by,
    negativeMarking:   e.negative_marking   ?? false,
    negativeValue:     e.negative_value     ?? 0,
    instructions:      e.instructions       || '',
    resultVisibleAt:   e.result_visible_at  || null,
  });
  const mapResult = r => ({
    ...r,
    examId:      r.exam_id,
    studentId:   r.student_id,
    studentName: r.student_name,
    totalMarks:  r.total_marks,
    submittedAt: r.submitted_at,
  });

  // ── auth ──
  const login = (email, password) => {
    const user = users.find(u => u.email === email && u.password === password);
    if (user) { setCurrentUser(user); return { success: true, user }; }
    return { success: false, error: 'Invalid email or password' };
  };

  const register = async (data) => {
    if (users.find(u => u.email === data.email))
      return { success: false, error: 'Email already registered' };
    const { data: u, error } = await supabase
      .from('users')
      .insert([{ name: data.name, email: data.email, password: data.password, reg_no: data.regNo, role: 'student' }])
      .select().single();
    if (error) return { success: false, error: error.message };
    const mapped = mapUser(u);
    setUsers(prev => [...prev, mapped]);
    return { success: true };
  };

  const logout = () => setCurrentUser(null);

  // ── questions ──
  const addQuestion = async (q) => {
    const { data, error } = await supabase.from('questions')
      .insert([{
        subject: q.subject, text: q.text, options: q.options, answer: q.answer,
        difficulty: q.difficulty, marks: q.marks, type: q.type || 'mcq',
      }])
      .select().single();
    if (!error && data) setQuestions(prev => [...prev, mapQuestion(data)]);
    return data;
  };

  const updateQuestion = async (id, q) => {
    await supabase.from('questions')
      .update({
        subject: q.subject, text: q.text, options: q.options, answer: q.answer,
        difficulty: q.difficulty, marks: q.marks, type: q.type || 'mcq',
      })
      .eq('id', id);
    setQuestions(prev => prev.map(x => x.id === id ? { ...x, ...q } : x));
  };

  const deleteQuestion = async (id) => {
    await supabase.from('questions').delete().eq('id', id);
    setQuestions(prev => prev.filter(x => x.id !== id));
  };

  // ── exams ──
  const addExam = async (e) => {
    const { data, error } = await supabase.from('exams')
      .insert([{
        title: e.title, subject: e.subject, duration: e.duration,
        total_marks: e.totalMarks, scheduled_at: e.scheduledAt,
        question_ids: e.questionIds, allowed_students: e.allowedStudents,
        status: e.status, created_by: currentUser.id,
        negative_marking: e.negativeMarking || false,
        negative_value:   e.negativeValue   || 0,
        instructions:     e.instructions    || '',
        result_visible_at: e.resultVisibleAt || null,
      }])
      .select().single();
    if (!error && data) setExams(prev => [...prev, mapExam(data)]);
    return data;
  };

  const updateExam = async (id, e) => {
    await supabase.from('exams')
      .update({
        title: e.title, subject: e.subject, duration: e.duration,
        total_marks: e.totalMarks, scheduled_at: e.scheduledAt,
        question_ids: e.questionIds, allowed_students: e.allowedStudents,
        status: e.status,
        negative_marking: e.negativeMarking || false,
        negative_value:   e.negativeValue   || 0,
        instructions:     e.instructions    || '',
        result_visible_at: e.resultVisibleAt || null,
      })
      .eq('id', id);
    setExams(prev => prev.map(x => x.id === id ? { ...x, ...e } : x));
  };

  const deleteExam = async (id) => {
    await supabase.from('exams').delete().eq('id', id);
    setExams(prev => prev.filter(x => x.id !== id));
  };

  // ── exam submission & evaluation ──
  const submitExam = async (examId, answers) => {
    const exam = exams.find(e => e.id === examId);
    if (!exam) return null;

    // ── GUARD: prevent double-submission ──
    const existing = results.find(r => r.examId === examId && r.studentId === currentUser.id);
    if (existing) return existing;

    let score = 0;
    let needsManualReview = false;
    exam.questionIds.forEach(qid => {
      const q = questions.find(x => x.id === qid);
      if (!q) return;
      if (!questionHasAnswerKey(q)) {
        needsManualReview = true;
        return;
      }
      if (answers[qid] !== undefined && answers[qid] !== null) {
        if (q.type === 'mcq' || !q.type) {
          if (answers[qid] === q.answer) {
            score += (q.marks || 2);
          } else if (exam.negativeMarking) {
            score -= (exam.negativeValue || 0);
          }
        } else if (q.type === 'truefalse') {
          if (String(answers[qid]) === String(q.answer)) {
            score += (q.marks || 1);
          } else if (exam.negativeMarking) {
            score -= (exam.negativeValue || 0);
          }
        } else if (q.type === 'shortanswer') {
          needsManualReview = true;
        }
      }
    });
    score = Math.max(0, score); // score cannot go below 0
    const status = needsManualReview
      ? 'pending_review'
      : (score >= exam.totalMarks * 0.4 ? 'pass' : 'fail');
    const payload = {
      exam_id:      examId,
      student_id:   currentUser.id,
      student_name: currentUser.name,
      score,
      total_marks:  exam.totalMarks,
      answers,
      status,
    };
    const { data } = await supabase.from('results').insert([payload]).select().single();
    if (data) {
      const mapped = mapResult(data);
      setResults(prev => {
        // deduplicate: drop any in-memory duplicates for this student+exam
        const filtered = prev.filter(r => !(r.examId === examId && r.studentId === currentUser.id));
        return [...filtered, mapped];
      });
      return mapped;
    }
    return null;
  };

  const getStudentAttempted = (examId) =>
    results.some(r => r.examId === examId && r.studentId === currentUser?.id);

  // ── reval ──
  const submitRevalRequest = async ({ examId, resultId, reason }) => {
    const already = revalRequests.find(r => r.result_id === resultId && r.student_id === currentUser.id);
    if (already) return { success: false, error: 'Reval request already submitted for this result.' };
    const { data, error } = await supabase.from('reval_requests')
      .insert([{
        exam_id:    examId,
        result_id:  resultId,
        student_id: currentUser.id,
        student_name: currentUser.name,
        reason,
        status: 'pending',
      }])
      .select().single();
    if (error) return { success: false, error: error.message };
    setRevalRequests(prev => [...prev, data]);
    return { success: true };
  };

  const updateRevalStatus = async (id, status) => {
    await supabase.from('reval_requests').update({ status }).eq('id', id);
    setRevalRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r));
  };

  // ── notifications ──
  const markNotificationRead = async (id) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllNotificationsRead = async (userId) => {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
    setNotifications(prev => prev.map(n => n.user_id === userId ? { ...n, is_read: true } : n));
  };

  // ── Poll: auto-notify students when result visibility date is reached ──
  useEffect(() => {
    if (!currentUser) return;
    const poll = async () => {
      const now = new Date();
      for (const exam of exams) {
        if (!exam.resultVisibleAt) continue;
        if (now < new Date(exam.resultVisibleAt)) continue;
        const examResults = results.filter(r => r.examId === exam.id);
        for (const result of examResults) {
          const alreadyNotified = notifications.some(
            n => n.exam_id === exam.id && n.user_id === result.studentId
          );
          if (alreadyNotified) continue;
          const message = `Your result for "${exam.title}" is now available. Check your Results page.`;
          const { data } = await supabase
            .from('notifications')
            .insert([{ user_id: result.studentId, exam_id: exam.id, message, is_read: false }])
            .select().single();
          if (data) setNotifications(prev => [...prev, data]);
        }
      }
    };
    poll();
    const interval = setInterval(poll, 30000);
    return () => clearInterval(interval);
  // eslint-disable-next-line
  }, [exams, results, currentUser]);

  return {
    users, questions, exams, results, revalRequests, notifications, currentUser, loading,
    login, register, logout,
    addQuestion, updateQuestion, deleteQuestion,
    addExam, updateExam, deleteExam,
    submitExam, getStudentAttempted,
    submitRevalRequest, updateRevalStatus,
    markNotificationRead, markAllNotificationsRead,
  };
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --ink: #0d0d1a;
    --paper: #f7f5f0;
    --cream: #faf9f6;
    --accent: #c84b31;
    --accent2: #2563eb;
    --gold: #d4a017;
    --muted: #6b6b7b;
    --border: #e2ddd6;
    --success: #16a34a;
    --danger: #dc2626;
    --card: #ffffff;
    --shadow: 0 2px 16px rgba(13,13,26,0.08);
    --shadow-lg: 0 8px 40px rgba(13,13,26,0.14);
  }
  body { font-family: 'DM Sans', sans-serif; background: var(--paper); color: var(--ink); }
  h1,h2,h3,h4 { font-family: 'Playfair Display', serif; }
  .app { min-height: 100vh; display: flex; flex-direction: column; }

  .nav { background: var(--ink); color: white; padding: 0 2rem; display: flex; align-items: center; justify-content: space-between; height: 60px; position: sticky; top: 0; z-index: 100; }
  .nav-brand { font-family: 'Playfair Display', serif; font-size: 1.25rem; letter-spacing: -0.02em; display: flex; align-items: center; gap: 0.5rem; }
  .nav-brand span { color: var(--accent); }
  .nav-actions { display: flex; align-items: center; gap: 1rem; }
  .nav-user { font-size: 0.8rem; color: #aaa; }

  .btn { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.55rem 1.2rem; border-radius: 6px; font-family: 'DM Sans', sans-serif; font-size: 0.875rem; font-weight: 500; cursor: pointer; border: none; transition: all 0.15s; }
  .btn-primary { background: var(--accent); color: white; }
  .btn-primary:hover { background: #b03f28; }
  .btn-secondary { background: var(--ink); color: white; }
  .btn-secondary:hover { background: #1e1e35; }
  .btn-outline { background: transparent; color: var(--ink); border: 1.5px solid var(--border); }
  .btn-outline:hover { background: var(--paper); border-color: var(--ink); }
  .btn-ghost { background: transparent; color: var(--muted); }
  .btn-ghost:hover { color: var(--ink); background: var(--paper); }
  .btn-danger { background: var(--danger); color: white; }
  .btn-danger:hover { background: #b91c1c; }
  .btn-success { background: var(--success); color: white; }
  .btn-sm { padding: 0.3rem 0.75rem; font-size: 0.8rem; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }

  .main { display: flex; flex: 1; }
  .sidebar { width: 220px; background: var(--cream); border-right: 1px solid var(--border); padding: 1.5rem 0; flex-shrink: 0; min-height: calc(100vh - 60px); }
  .sidebar-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 1.5rem; cursor: pointer; font-size: 0.875rem; color: var(--muted); transition: all 0.15s; border-left: 3px solid transparent; }
  .sidebar-item:hover { color: var(--ink); background: var(--border); }
  .sidebar-item.active { color: var(--accent); border-left-color: var(--accent); background: #fff5f3; font-weight: 600; }
  .sidebar-section { font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.1em; color: #aaa; padding: 1rem 1.5rem 0.3rem; font-weight: 600; }
  .content { flex: 1; padding: 2rem; overflow-y: auto; background: var(--paper); }

  .card { background: var(--card); border-radius: 12px; border: 1px solid var(--border); box-shadow: var(--shadow); }
  .card-header { padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .card-body { padding: 1.5rem; }
  .card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }

  .stat-card { background: var(--card); border-radius: 12px; padding: 1.25rem; border: 1px solid var(--border); }
  .stat-label { font-size: 0.75rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .stat-value { font-size: 2rem; font-family: 'Playfair Display', serif; font-weight: 900; margin: 0.25rem 0; }
  .stat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }

  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
  th { background: var(--cream); padding: 0.75rem 1rem; text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 600; border-bottom: 1px solid var(--border); }
  td { padding: 0.85rem 1rem; border-bottom: 1px solid var(--border); vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: var(--cream); }

  .form-group { margin-bottom: 1.1rem; }
  .form-label { display: block; font-size: 0.8rem; font-weight: 600; color: var(--ink); margin-bottom: 0.4rem; text-transform: uppercase; letter-spacing: 0.04em; }
  .form-input { width: 100%; padding: 0.65rem 0.9rem; border: 1.5px solid var(--border); border-radius: 7px; font-family: 'DM Sans', sans-serif; font-size: 0.9rem; background: white; transition: border 0.15s; outline: none; }
  .form-input:focus { border-color: var(--accent); }
  .form-select { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%236b6b7b'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 0.75rem center; padding-right: 2rem; }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }

  .badge { display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 20px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
  .badge-pass { background: #dcfce7; color: #16a34a; }
  .badge-fail { background: #fee2e2; color: #dc2626; }
  .badge-upcoming { background: #dbeafe; color: #1d4ed8; }
  .badge-completed { background: #f3f4f6; color: #6b7280; }
  .badge-pending_review { background: #fef3c7; color: #92400e; }
  .badge-easy { background: #dcfce7; color: #166534; }
  .badge-medium { background: #fef3c7; color: #92400e; }
  .badge-hard { background: #fee2e2; color: #991b1b; }
  .badge-admin { background: #ede9fe; color: #5b21b6; }
  .badge-examiner { background: #dbeafe; color: #1e40af; }
  .badge-student { background: #fce7f3; color: #9d174d; }
  .badge-pending { background: #fef3c7; color: #92400e; }
  .badge-approved { background: #dcfce7; color: #16a34a; }
  .badge-rejected { background: #fee2e2; color: #dc2626; }
  .badge-mcq { background: #dbeafe; color: #1e40af; }
  .badge-truefalse { background: #ede9fe; color: #5b21b6; }
  .badge-shortanswer { background: #fce7f3; color: #9d174d; }

  .login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--ink); padding: 2rem; }
  .login-card { background: white; border-radius: 16px; padding: 3rem; width: 100%; max-width: 420px; box-shadow: var(--shadow-lg); }
  .login-logo { text-align: center; margin-bottom: 2rem; }
  .login-logo h1 { font-size: 1.8rem; }
  .login-logo span { color: var(--accent); }
  .login-logo p { color: var(--muted); font-size: 0.85rem; margin-top: 0.3rem; }
  .login-tabs { display: flex; border-bottom: 1px solid var(--border); margin-bottom: 1.5rem; }
  .login-tab { flex: 1; padding: 0.6rem; text-align: center; cursor: pointer; font-size: 0.85rem; color: var(--muted); border-bottom: 2px solid transparent; transition: all 0.15s; }
  .login-tab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 600; }
  .demo-creds { background: var(--cream); border-radius: 8px; padding: 0.75rem 1rem; font-size: 0.78rem; color: var(--muted); margin-top: 1rem; line-height: 1.7; }
  .demo-creds strong { color: var(--ink); }

  .exam-container { max-width: 800px; margin: 0 auto; }
  .exam-header { background: var(--ink); color: white; border-radius: 12px; padding: 1.5rem; margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; }
  .exam-timer { font-family: 'Playfair Display', serif; font-size: 2rem; font-weight: 900; }
  .exam-timer.warning { color: var(--accent); animation: pulse 1s infinite; }
  @keyframes pulse { 0%,100%{opacity:1}50%{opacity:0.6} }
  .question-card { background: white; border-radius: 12px; border: 1px solid var(--border); padding: 1.75rem; margin-bottom: 1rem; }
  .question-num { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 600; margin-bottom: 0.5rem; }
  .question-text { font-size: 1.05rem; font-weight: 500; margin-bottom: 1.25rem; line-height: 1.5; }
  .option { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem; border: 1.5px solid var(--border); border-radius: 8px; cursor: pointer; margin-bottom: 0.5rem; transition: all 0.15s; font-size: 0.9rem; }
  .option:hover { border-color: var(--accent2); background: #eff6ff; }
  .option.selected { border-color: var(--accent2); background: #eff6ff; }
  .option.correct { border-color: var(--success); background: #f0fdf4; }
  .option.wrong { border-color: var(--danger); background: #fef2f2; }
  .option-letter { width: 28px; height: 28px; border-radius: 50%; background: var(--cream); border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 700; flex-shrink: 0; }
  .option.selected .option-letter { background: var(--accent2); border-color: var(--accent2); color: white; }
  .option.correct .option-letter { background: var(--success); border-color: var(--success); color: white; }
  .option.wrong .option-letter { background: var(--danger); border-color: var(--danger); color: white; }
  .question-nav { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 1rem 0; }
  .q-dot { width: 32px; height: 32px; border-radius: 6px; border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 600; cursor: pointer; transition: all 0.15s; }
  .q-dot.answered { background: var(--accent2); border-color: var(--accent2); color: white; }
  .q-dot.current { border-color: var(--accent); color: var(--accent); }

  .result-hero { text-align: center; padding: 2.5rem; }
  .result-score { font-family: 'Playfair Display', serif; font-size: 4rem; font-weight: 900; }
  .result-score.pass { color: var(--success); }
  .result-score.fail { color: var(--danger); }
  .result-score.pending_review { color: var(--gold); }

  .progress-bar { height: 10px; border-radius: 5px; background: var(--border); overflow: hidden; margin: 0.5rem 0; }
  .progress-fill { height: 100%; border-radius: 5px; background: var(--accent2); transition: width 0.6s ease; }
  .progress-fill.pass { background: var(--success); }
  .progress-fill.fail { background: var(--danger); }
  .progress-fill.pending_review { background: var(--gold); }

  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem; }
  .modal { background: white; border-radius: 16px; width: 100%; max-width: 580px; max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg); }
  .modal-header { padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .modal-body { padding: 1.5rem; }
  .modal-footer { padding: 1rem 1.5rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 0.75rem; }

  .empty { text-align: center; padding: 3rem; color: var(--muted); }
  .empty-icon { font-size: 3rem; margin-bottom: 0.75rem; }
  .empty h3 { font-family: 'DM Sans', sans-serif; font-weight: 600; margin-bottom: 0.4rem; }

  .page-header { margin-bottom: 1.75rem; display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 1rem; }
  .page-title { font-size: 1.75rem; font-weight: 900; }
  .page-subtitle { color: var(--muted); font-size: 0.875rem; margin-top: 0.2rem; }

  .divider { height: 1px; background: var(--border); margin: 1.25rem 0; }
  .text-muted { color: var(--muted); }
  .text-sm { font-size: 0.825rem; }
  .flex { display: flex; }
  .items-center { align-items: center; }
  .gap-2 { gap: 0.5rem; }
  .gap-3 { gap: 0.75rem; }
  .font-bold { font-weight: 700; }
  .alert { padding: 0.75rem 1rem; border-radius: 8px; font-size: 0.875rem; margin-bottom: 1rem; }
  .alert-error { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
  .alert-success { background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; }
  .alert-warning { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
  .alert-info { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .chip-group { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .chip { background: var(--cream); border: 1px solid var(--border); border-radius: 20px; padding: 2px 10px; font-size: 0.75rem; color: var(--ink); cursor: pointer; transition: all 0.12s; }
  .chip:hover,.chip.active { background: var(--ink); color: white; border-color: var(--ink); }

  .loading-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--ink); flex-direction: column; gap: 1rem; }
  .spinner { width: 40px; height: 40px; border: 3px solid rgba(255,255,255,0.1); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .loading-screen p { color: #aaa; font-size: 0.9rem; }

  /* Notification bell */
  .notif-btn { position: relative; background: transparent; border: none; cursor: pointer; padding: 6px; border-radius: 6px; display: flex; align-items: center; transition: background 0.15s; }
  .notif-btn:hover { background: rgba(255,255,255,0.08); }
  .notif-badge { position: absolute; top: 0; right: 0; width: 16px; height: 16px; background: var(--accent); color: white; border-radius: 50%; font-size: 0.6rem; font-weight: 700; display: flex; align-items: center; justify-content: center; border: 2px solid var(--ink); }
  .notif-panel { position: absolute; top: 54px; right: 1rem; width: 360px; background: white; border-radius: 12px; border: 1px solid var(--border); box-shadow: var(--shadow-lg); z-index: 500; overflow: hidden; }
  .notif-panel-header { padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .notif-panel-header h4 { font-family: 'DM Sans',sans-serif; font-weight: 700; font-size: 0.95rem; }
  .notif-list { max-height: 380px; overflow-y: auto; }
  .notif-item { padding: 0.9rem 1.25rem; border-bottom: 1px solid var(--border); cursor: pointer; transition: background 0.12s; display: flex; gap: 0.75rem; align-items: flex-start; }
  .notif-item:last-child { border-bottom: none; }
  .notif-item:hover { background: var(--cream); }
  .notif-item.unread { background: #eff6ff; }
  .notif-item.unread:hover { background: #dbeafe; }
  .notif-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent2); flex-shrink: 0; margin-top: 5px; }
  .notif-dot.read { background: var(--border); }
  .notif-msg { font-size: 0.85rem; line-height: 1.5; color: var(--ink); }
  .notif-time { font-size: 0.72rem; color: var(--muted); margin-top: 0.2rem; }
  .notif-empty { padding: 2.5rem; text-align: center; color: var(--muted); font-size: 0.875rem; }

  /* Exam Instructions overlay */
  .instructions-overlay { position: fixed; inset: 0; background: rgba(13,13,26,0.85); z-index: 300; display: flex; align-items: center; justify-content: center; padding: 1rem; }
  .instructions-card { background: white; border-radius: 16px; width: 100%; max-width: 640px; max-height: 90vh; overflow-y: auto; box-shadow: var(--shadow-lg); }
  .instructions-header { background: var(--ink); color: white; padding: 1.75rem 2rem; border-radius: 16px 16px 0 0; }
  .instructions-body { padding: 1.75rem 2rem; }
  .instructions-footer { padding: 1.25rem 2rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 0.75rem; }
  .instructions-list { list-style: none; padding: 0; }
  .instructions-list li { display: flex; gap: 0.75rem; padding: 0.6rem 0; border-bottom: 1px solid var(--border); font-size: 0.9rem; line-height: 1.5; }
  .instructions-list li:last-child { border-bottom: none; }
  .instructions-list li::before { content: '›'; color: var(--accent); font-weight: 700; font-size: 1.1rem; flex-shrink: 0; margin-top: 1px; }

  /* True/False options */
  .tf-options { display: flex; gap: 1rem; margin-top: 0.5rem; }
  .tf-btn { flex: 1; padding: 0.85rem; border-radius: 8px; border: 1.5px solid var(--border); cursor: pointer; font-size: 0.95rem; font-weight: 600; text-align: center; transition: all 0.15s; background: white; }
  .tf-btn:hover { border-color: var(--accent2); background: #eff6ff; }
  .tf-btn.selected { border-color: var(--accent2); background: #eff6ff; color: var(--accent2); }
  .tf-btn.correct { border-color: var(--success); background: #f0fdf4; color: var(--success); }
  .tf-btn.wrong { border-color: var(--danger); background: #fef2f2; color: var(--danger); }
`;

// ─── ICONS ────────────────────────────────────────────────────────────────────
const Icon = ({ name, size = 16, color = 'currentColor' }) => {
  const paths = {
    dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    exam:      'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z',
    question:  'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z',
    users:     'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
    result:    'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z',
    logout:    'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
    add:       'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    edit:      'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    delete:    'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    check:     'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    close:     'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    clock:     'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z',
    play:      'M8 5v14l11-7z',
    chart:     'M9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4zm2.5 2.1h-15V5h15v14.1zm0-16.1h-15c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
    shield:    'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
    reval:     'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z',
    info:      'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    bell:      'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ flexShrink: 0 }}>
      <path d={paths[name] || ''} />
    </svg>
  );
};

// ─── MODAL ────────────────────────────────────────────────────────────────────
function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontSize: '1.1rem', fontWeight: 700 }}>{title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// ─── LOGIN PAGE ───────────────────────────────────────────────────────────────
function LoginPage({ onLogin, onRegister }) {
  const [tab, setTab]   = useState('login');
  const [form, setForm] = useState({ email: '', password: '', name: '', regNo: '' });
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleLogin = () => {
    setError('');
    const res = onLogin(form.email, form.password);
    if (!res.success) setError(res.error);
  };

  const handleRegister = () => {
    setError('');
    if (!form.name || !form.email || !form.password || !form.regNo) {
      setError('All fields are required'); return;
    }
    const res = onRegister(form);
    if (res && res.success === false) setError(res.error);
    else { setTab('login'); setError(''); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <h1>OES <span>Portal</span></h1>
          <p>Online Examination System · VIT Vellore</p>
        </div>
        <div className="login-tabs">
          <div className={`login-tab ${tab === 'login' ? 'active' : ''}`}
            onClick={() => { setTab('login'); setError(''); }}>Sign In</div>
          <div className={`login-tab ${tab === 'register' ? 'active' : ''}`}
            onClick={() => { setTab('register'); setError(''); }}>Register</div>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {tab === 'login' ? (
          <>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" placeholder="Email address"
                value={form.email} onChange={e => set('email', e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()} />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={form.password} onChange={e => set('password', e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleLogin}>
              Sign In
            </button>
            
          </>
        ) : (
          <>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" placeholder="Your full name"
                value={form.name} onChange={e => set('name', e.target.value)} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" placeholder="Email"
                  value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Reg. No</label>
                <input className="form-input" placeholder="Reg. No."
                  value={form.regNo} onChange={e => set('regNo', e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="Create a password"
                value={form.password} onChange={e => set('password', e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleRegister}>
              Create Account
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function Dashboard({ store }) {
  const { currentUser, exams, results, questions, users } = store;
  const role = currentUser.role;

  if (role === 'student') {
    const myResults  = results.filter(r => r.studentId === currentUser.id);
    const available  = exams.filter(e => e.status === 'upcoming' && e.allowedStudents?.includes(currentUser.id));
    const attempted  = myResults.length;
    const graded = myResults.filter(r => r.status !== 'pending_review');
    const avgScore   = graded.length ? Math.round(graded.reduce((a, r) => a + (r.score / r.totalMarks * 100), 0) / graded.length) : 0;
    const passRate   = graded.length ? Math.round(graded.filter(r => r.status === 'pass').length / graded.length * 100) : 0;
    return (
      <div>
        <div className="page-header">
          <div>
            <h2 className="page-title">Welcome back, {currentUser.name}</h2>
            <p className="page-subtitle">Reg No: {currentUser.regNo || '—'}</p>
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat-card"><div className="stat-label">Available Exams</div><div className="stat-value" style={{ color: 'var(--accent2)' }}>{available.length}</div></div>
          <div className="stat-card"><div className="stat-label">Exams Attempted</div><div className="stat-value">{attempted}</div></div>
          <div className="stat-card"><div className="stat-label">Avg Score</div><div className="stat-value" style={{ color: 'var(--success)' }}>{avgScore}%</div></div>
          <div className="stat-card"><div className="stat-label">Pass Rate</div><div className="stat-value">{passRate}%</div></div>
        </div>
        <div className="card">
          <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Results</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Exam</th><th>Score</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {myResults.slice(-5).reverse().map(r => {
                  const exam = exams.find(e => e.id === r.examId);
                  return (
                    <tr key={r.id}>
                      <td className="font-bold">{exam?.title || r.examId}</td>
                      <td>{r.score}/{r.totalMarks}{r.totalMarks ? ` (${Math.round(r.score / r.totalMarks * 100)}%)` : ''}</td>
                      <td><span className={`badge badge-${r.status}`}>{r.status.replace(/_/g, ' ')}</span></td>
                      <td className="text-muted text-sm">{new Date(r.submittedAt).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
                {!myResults.length && (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No exams attempted yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const stats = role === 'admin'
    ? [
        { label: 'Total Users',    value: users.length,    color: 'var(--accent2)' },
        { label: 'Total Exams',    value: exams.length },
        { label: 'Questions',      value: questions.length },
        { label: 'Results',        value: results.length,  color: 'var(--success)' },
      ]
    : [
        { label: 'My Exams',       value: exams.filter(e => e.createdBy === currentUser.id).length },
        { label: 'Questions',      value: questions.length },
        { label: 'Submissions',    value: results.filter(r => exams.find(e => e.id === r.examId && e.createdBy === currentUser.id)).length, color: 'var(--success)' },
        { label: 'Pass Rate',      value: (() => { const ids = exams.filter(e => e.createdBy === currentUser.id).map(e => e.id); const rel = results.filter(r => ids.includes(r.examId) && r.status !== 'pending_review'); return rel.length ? Math.round(rel.filter(r => r.status === 'pass').length / rel.length * 100) + '%' : '—'; })() },
      ];

  const pendingManual = results.filter(r => r.status === 'pending_review').length;

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">Dashboard</h2><p className="page-subtitle">Overview of the Online Examination System</p></div>
      </div>
      {!!pendingManual && (
        <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
          <strong>{pendingManual}</strong> submission{pendingManual === 1 ? '' : 's'} flagged for manual review (missing answer key). Open <strong>Results</strong> to review.
        </div>
      )}
      <div className="stat-grid">
        {stats.map((s, i) => (
          <div key={i} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div className="card">
          <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Exams</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Status</th><th>Marks</th></tr></thead>
              <tbody>
                {exams.slice(-5).reverse().map(e => (
                  <tr key={e.id}>
                    <td className="font-bold">{e.title}</td>
                    <td><span className={`badge badge-${e.status}`}>{e.status}</span></td>
                    <td>{e.totalMarks}</td>
                  </tr>
                ))}
                {!exams.length && <tr><td colSpan={3} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No exams yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><span style={{ fontWeight: 700 }}>Recent Submissions</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Score</th><th>Status</th></tr></thead>
              <tbody>
                {results.slice(-5).reverse().map(r => (
                  <tr key={r.id}>
                    <td className="font-bold">{r.studentName}</td>
                    <td>{r.score}/{r.totalMarks}</td>
                    <td><span className={`badge badge-${r.status}`}>{r.status}</span></td>
                  </tr>
                ))}
                {!results.length && <tr><td colSpan={3} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)', fontSize: '0.875rem' }}>No submissions yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── QUESTION BANK ────────────────────────────────────────────────────────────
function QuestionBank({ store }) {
  const { questions, addQuestion, updateQuestion, deleteQuestion } = store;
  const [modal, setModal]   = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const [confirm, setConfirm] = useState(null);
  const blank = { subject: '', text: '', type: 'mcq', options: ['', '', '', ''], answer: 0, difficulty: 'Easy', marks: 2, noAnswerKey: false };
  const [form, setForm] = useState(blank);

  const subjects = [...new Set(questions.map(q => q.subject))];

  const openAdd  = () => { setEditing(null); setForm(blank); setModal(true); };
  const openEdit = (q) => {
    setEditing(q.id);
    const qType = q.type || 'mcq';
    setForm({
      ...q,
      type: qType,
      options: qType === 'truefalse' ? ['True', 'False'] : [...(q.options || ['', '', '', ''])],
      noAnswerKey: !questionHasAnswerKey(q),
    });
    setModal(true);
  };

  const handleTypeChange = (newType) => {
    setForm(f => ({
      ...f,
      type: newType,
      options: newType === 'truefalse' ? ['True', 'False'] : (newType === 'mcq' ? ['', '', '', ''] : []),
      answer: newType === 'truefalse' ? 0 : (newType === 'shortanswer' ? '' : 0),
      noAnswerKey: newType === 'shortanswer' ? true : f.noAnswerKey,
    }));
  };

  const handleSave = () => {
    if (!form.text || !form.subject) return;
    if (form.type === 'mcq' && form.options.some(o => !o)) return;
    if (!form.noAnswerKey && form.type !== 'shortanswer' && (form.answer === null || form.answer === undefined)) return;
    const { noAnswerKey, ...rest } = form;
    const payload = {
      ...rest,
      answer: (noAnswerKey || form.type === 'shortanswer') ? null : form.answer,
      options: form.type === 'shortanswer' ? [] : form.options,
    };
    if (editing) updateQuestion(editing, payload);
    else addQuestion(payload);
    setModal(false);
  };

  const filtered = filter === 'all' ? questions : questions.filter(q => q.subject === filter);

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">Question Bank</h2><p className="page-subtitle">{questions.length} questions · {subjects.length} subjects</p></div>
        <button className="btn btn-primary" onClick={openAdd}><Icon name="add" size={16} />Add Question</button>
      </div>
      <div className="chip-group" style={{ marginBottom: '1rem' }}>
        <div className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</div>
        {subjects.map(s => <div key={s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>{s}</div>)}
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Question</th><th>Type</th><th>Subject</th><th>Difficulty</th><th>Marks</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map((q, i) => (
                <tr key={q.id}>
                  <td className="text-muted text-sm">{i + 1}</td>
                  <td style={{ maxWidth: 300 }}>
                    <div style={{ fontWeight: 500 }}>{q.text}</div>
                    {(q.type === 'mcq' || !q.type) && (
                      <div className="text-muted text-sm">{q.options.map((o, j) => <span key={j} style={{ marginRight: 8 }}>{String.fromCharCode(65 + j)}) {o}</span>)}</div>
                    )}
                    {q.type === 'truefalse' && <div className="text-muted text-sm">True / False</div>}
                    {q.type === 'shortanswer' && <div className="text-muted text-sm">Short answer (manual review)</div>}
                  </td>
                  <td><span className={`badge badge-${q.type || 'mcq'}`}>{q.type || 'mcq'}</span></td>
                  <td>{q.subject}</td>
                  <td>
                    <span className={`badge badge-${q.difficulty.toLowerCase()}`}>{q.difficulty}</span>
                    {!questionHasAnswerKey(q) && q.type !== 'shortanswer' && <span className="badge badge-pending_review" style={{ marginLeft: 6 }}>No answer key</span>}
                  </td>
                  <td>{q.marks}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-outline btn-sm" onClick={() => openEdit(q)}><Icon name="edit" size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => setConfirm(q.id)}><Icon name="delete" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td colSpan={7}>
                  <div className="empty"><div className="empty-icon">📋</div><h3>No questions found</h3></div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Question' : 'Add Question'}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>Save Question</button>
          </>
        }>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Subject</label>
            <input className="form-input" placeholder="e.g. Data Structures"
              value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Question Type</label>
            <select className="form-input form-select" value={form.type || 'mcq'}
              onChange={e => handleTypeChange(e.target.value)}>
              <option value="mcq">Multiple Choice (MCQ)</option>
              <option value="truefalse">True / False</option>
              <option value="shortanswer">Short Answer</option>
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Difficulty</label>
            <select className="form-input form-select" value={form.difficulty}
              onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}>
              <option>Easy</option><option>Medium</option><option>Hard</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Marks</label>
            <input className="form-input" type="number" min={1} max={10}
              value={form.marks} onChange={e => setForm(f => ({ ...f, marks: +e.target.value }))} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Question Text</label>
          <textarea className="form-input" rows={3} placeholder="Enter the question..."
            value={form.text} onChange={e => setForm(f => ({ ...f, text: e.target.value }))}
            style={{ resize: 'vertical' }} />
        </div>

        {/* MCQ Options */}
        {(form.type === 'mcq' || !form.type) && (
          <>
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.noAnswerKey}
                  onChange={e => setForm(f => ({ ...f, noAnswerKey: e.target.checked }))} />
                No answer key yet (submission will be flagged for manual review)
              </label>
            </div>
            {form.options.map((o, i) => (
              <div className="form-group" key={i}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="radio" checked={form.answer === i} disabled={form.noAnswerKey}
                    onChange={() => setForm(f => ({ ...f, answer: i }))} />
                  Option {String.fromCharCode(65 + i)}
                  {!form.noAnswerKey && form.answer === i && <span style={{ color: 'var(--success)', fontSize: '0.7rem', fontWeight: 600 }}>✓ Correct Answer</span>}
                </label>
                <input className="form-input" placeholder={`Option ${String.fromCharCode(65 + i)}`} value={o}
                  onChange={e => { const opts = [...form.options]; opts[i] = e.target.value; setForm(f => ({ ...f, options: opts })); }} />
              </div>
            ))}
          </>
        )}

        {/* True/False */}
        {form.type === 'truefalse' && (
          <div className="form-group">
            <label className="form-label">Correct Answer</label>
            <div className="flex gap-2">
              {['True', 'False'].map((val, i) => (
                <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.5rem 1rem', border: '1.5px solid var(--border)', borderRadius: 7, flex: 1, justifyContent: 'center', background: form.answer === i ? '#eff6ff' : 'white', borderColor: form.answer === i ? 'var(--accent2)' : 'var(--border)' }}>
                  <input type="radio" checked={form.answer === i} onChange={() => setForm(f => ({ ...f, answer: i }))} />
                  {val}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Short Answer */}
        {form.type === 'shortanswer' && (
          <div className="alert alert-info">
            Short answer questions are always sent for manual review. Students type a free-text response.
          </div>
        )}
      </Modal>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete Question"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { deleteQuestion(confirm); setConfirm(null); }}>Delete</button>
          </>
        }>
        <p>Are you sure you want to delete this question? This cannot be undone.</p>
      </Modal>
    </div>
  );
}

// ─── EXAM MANAGEMENT ──────────────────────────────────────────────────────────
function ExamManagement({ store }) {
  const { exams, questions, users, addExam, updateExam, deleteExam, currentUser } = store;
  const [modal, setModal]     = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const blank = {
    title: '', subject: '', duration: 30, totalMarks: 0, scheduledAt: '',
    questionIds: [], allowedStudents: [],
    negativeMarking: false, negativeValue: 0,
    instructions: '',
    resultVisibleAt: '',
  };
  const [form, setForm] = useState(blank);

  const students = users.filter(u => u.role === 'student');
  const subjects = [...new Set(questions.map(q => q.subject))];
  const filteredQs = form.subject ? questions.filter(q => q.subject === form.subject) : questions;

  const openAdd = () => {
    setEditing(null);
    setForm({ ...blank, allowedStudents: students.map(s => s.id) });
    setModal(true);
  };
  const openEdit = (e) => {
    setEditing(e.id);
    setForm({
      ...e,
      scheduledAt: isoToDatetimeLocalInput(e.scheduledAt),
      resultVisibleAt: isoToDatetimeLocalInput(e.resultVisibleAt),
      questionIds: [...e.questionIds],
      allowedStudents: [...(e.allowedStudents || [])],
      negativeMarking: e.negativeMarking || false,
      negativeValue: e.negativeValue || 0,
      instructions: e.instructions || '',
    });
    setModal(true);
  };

  const toggleQ = (qid) => {
    setForm(f => {
      const ids = f.questionIds.includes(qid)
        ? f.questionIds.filter(id => id !== qid)
        : [...f.questionIds, qid];
      const marks = ids.reduce((sum, id) => {
        const q = questions.find(q => q.id === id);
        return sum + (q?.marks || 2);
      }, 0);
      return { ...f, questionIds: ids, totalMarks: marks };
    });
  };

  const toggleStudent = (sid) => setForm(f => ({
    ...f,
    allowedStudents: f.allowedStudents.includes(sid)
      ? f.allowedStudents.filter(id => id !== sid)
      : [...f.allowedStudents, sid],
  }));

  const handleSave = () => {
    if (!form.title || !form.scheduledAt || !form.questionIds.length) return;
    const scheduledAt = localDatetimeInputToIso(form.scheduledAt);
    const resultVisibleAt = form.resultVisibleAt ? localDatetimeInputToIso(form.resultVisibleAt) : null;
    const status = new Date(scheduledAt) > new Date() ? 'upcoming' : 'completed';
    if (editing) updateExam(editing, { ...form, scheduledAt, status, resultVisibleAt });
    else addExam({ ...form, scheduledAt, status, resultVisibleAt });
    setModal(false);
  };

  const myExams = currentUser.role === 'admin' ? exams : exams.filter(e => e.createdBy === currentUser.id);

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">Exam Management</h2><p className="page-subtitle">{myExams.length} exams</p></div>
        <button className="btn btn-primary" onClick={openAdd}><Icon name="add" size={16} />Create Exam</button>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Subject</th><th>Duration</th><th>Questions</th><th>Marks</th><th>Scheduled</th><th>Status</th><th>Neg. Marking</th><th>Actions</th></tr></thead>
            <tbody>
              {myExams.map(e => (
                <tr key={e.id}>
                  <td className="font-bold">{e.title}</td>
                  <td>{e.subject}</td>
                  <td>{e.duration} min</td>
                  <td>{e.questionIds.length}</td>
                  <td>{e.totalMarks}</td>
                  <td className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</td>
                  <td><span className={`badge badge-${e.status}`}>{e.status}</span></td>
                  <td>
                    {e.negativeMarking
                      ? <span className="badge badge-fail">−{e.negativeValue} per wrong</span>
                      : <span className="text-muted text-sm">None</span>
                    }
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-outline btn-sm" onClick={() => openEdit(e)}><Icon name="edit" size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => setConfirm(e.id)}><Icon name="delete" size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!myExams.length && (
                <tr><td colSpan={9}>
                  <div className="empty"><div className="empty-icon">📝</div><h3>No exams yet</h3><p>Create your first exam above</p></div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Exam' : 'Create Exam'}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>Save Exam</button>
          </>
        }>
        <div className="form-row">
          <div className="form-group" style={{ gridColumn: '1/-1' }}>
            <label className="form-label">Exam Title</label>
            <input className="form-input" placeholder="e.g. Data Structures Midterm"
              value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Subject</label>
            <select className="form-input form-select" value={form.subject}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value, questionIds: [], totalMarks: 0 }))}>
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Duration (minutes)</label>
            <input className="form-input" type="number" min={5}
              value={form.duration} onChange={e => setForm(f => ({ ...f, duration: +e.target.value }))} />
          </div>
          <div className="form-group" style={{ gridColumn: '1/-1' }}>
            <label className="form-label">Schedule Date & Time</label>
            <input className="form-input" type="datetime-local"
              value={isoToDatetimeLocalInput(form.scheduledAt) || ''}
              onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} />
          </div>
          {/* ── Result Visibility Date ── */}
          <div className="form-group" style={{ gridColumn: '1/-1' }}>
            <label className="form-label">Result Visible From (optional)</label>
            <input className="form-input" type="datetime-local"
              value={isoToDatetimeLocalInput(form.resultVisibleAt) || ''}
              onChange={e => setForm(f => ({ ...f, resultVisibleAt: e.target.value }))} />
            <div className="text-muted text-sm" style={{ marginTop: '0.3rem' }}>
              Leave blank to show results immediately. Students cannot see pass/fail before this date.
            </div>
          </div>
        </div>

        {/* ── Negative Marking ── */}
        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={form.negativeMarking}
              onChange={e => setForm(f => ({ ...f, negativeMarking: e.target.checked, negativeValue: e.target.checked ? (f.negativeValue || 0.5) : 0 }))} />
            Enable Negative Marking for wrong answers
          </label>
        </div>
        {form.negativeMarking && (
          <div className="form-group">
            <label className="form-label">Marks deducted per wrong answer</label>
            <input className="form-input" type="number" min={0.25} max={5} step={0.25}
              value={form.negativeValue}
              onChange={e => setForm(f => ({ ...f, negativeValue: +e.target.value }))} />
          </div>
        )}

        {/* ── Exam Instructions ── */}
        <div className="form-group">
          <label className="form-label">Exam Instructions (shown to students before starting)</label>
          <textarea className="form-input" rows={4}
            placeholder="Enter instructions, rules, or guidelines for this exam..."
            value={form.instructions}
            onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
            style={{ resize: 'vertical' }} />
          <div className="text-muted text-sm" style={{ marginTop: '0.3rem' }}>
            Tip: Enter one instruction per line. Each line will appear as a separate bullet.
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Select Questions (Total: {form.totalMarks} marks)</label>
          <div style={{ maxHeight: 200, overflowY: 'auto', border: '1.5px solid var(--border)', borderRadius: 7, padding: '0.5rem' }}>
            {filteredQs.map(q => (
              <div key={q.id} onClick={() => toggleQ(q.id)}
                style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.4rem', cursor: 'pointer', borderRadius: 4, background: form.questionIds.includes(q.id) ? '#eff6ff' : '' }}>
                <input type="checkbox" checked={form.questionIds.includes(q.id)} readOnly style={{ marginTop: 3 }} />
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{q.text}</div>
                  <div className="text-muted text-sm">{q.subject} · {q.difficulty} · {q.marks} marks · <span className={`badge badge-${q.type || 'mcq'}`} style={{ fontSize: '0.6rem' }}>{q.type || 'mcq'}</span></div>
                </div>
              </div>
            ))}
            {!filteredQs.length && <div className="text-muted text-sm" style={{ padding: '0.5rem' }}>No questions available</div>}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Allowed Students</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {students.map(s => (
              <div key={s.id} className={`chip ${form.allowedStudents.includes(s.id) ? 'active' : ''}`}
                onClick={() => toggleStudent(s.id)}>{s.name}</div>
            ))}
            {!students.length && <span className="text-muted text-sm">No students registered yet</span>}
          </div>
        </div>
      </Modal>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete Exam"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { deleteExam(confirm); setConfirm(null); }}>Delete</button>
          </>
        }>
        <p>Delete this exam? The exam will be removed but existing results will remain.</p>
      </Modal>
    </div>
  );
}

// ─── EXAM INSTRUCTIONS SCREEN ─────────────────────────────────────────────────
function ExamInstructionsScreen({ exam, questions, onStart, onCancel }) {
  const qs = exam.questionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
  const typeCount = qs.reduce((acc, q) => { acc[q.type || 'mcq'] = (acc[q.type || 'mcq'] || 0) + 1; return acc; }, {});
  const customLines = exam.instructions ? exam.instructions.split('\n').filter(l => l.trim()) : [];

  return (
    <div className="instructions-overlay">
      <div className="instructions-card">
        <div className="instructions-header">
          <div style={{ fontSize: '0.75rem', color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem' }}>Exam Instructions</div>
          <h2 style={{ color: 'white', fontSize: '1.4rem', marginBottom: '0.4rem' }}>{exam.title}</h2>
          <div style={{ color: '#ccc', fontSize: '0.875rem' }}>{exam.subject} · {exam.duration} min · {exam.totalMarks} marks</div>
        </div>
        <div className="instructions-body">
          {/* Exam meta */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
              <div className="text-muted text-sm">Questions</div>
              <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{qs.length}</div>
            </div>
            <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
              <div className="text-muted text-sm">Duration</div>
              <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{exam.duration} min</div>
            </div>
            <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', textAlign: 'center' }}>
              <div className="text-muted text-sm">Total Marks</div>
              <div style={{ fontWeight: 700, fontSize: '1.25rem' }}>{exam.totalMarks}</div>
            </div>
          </div>

          {/* Question type breakdown */}
          {Object.keys(typeCount).length > 1 && (
            <div style={{ marginBottom: '1rem' }}>
              <div className="form-label">Question Types</div>
              <div className="flex gap-2" style={{ flexWrap: 'wrap', marginTop: '0.3rem' }}>
                {Object.entries(typeCount).map(([t, c]) => (
                  <span key={t} className={`badge badge-${t}`}>{c} × {t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Negative marking warning */}
          {exam.negativeMarking && (
            <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
              ⚠ <strong>Negative Marking is enabled.</strong> Each wrong answer will deduct <strong>{exam.negativeValue} mark{exam.negativeValue !== 1 ? 's' : ''}</strong>. Unanswered questions carry no penalty.
            </div>
          )}

          {/* Default instructions */}
          <ul className="instructions-list">
            <li>Once the exam begins, the timer cannot be paused.</li>
            <li>The exam will auto-submit when the timer reaches zero.</li>
            <li>You can navigate between questions using the question palette.</li>
            <li>Ensure a stable internet connection throughout the exam.</li>
            <li>Do not refresh or close the browser tab during the exam.</li>
            {customLines.map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        </div>
        <div className="instructions-footer">
          <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
          <button className="btn btn-success" onClick={onStart}>
            <Icon name="play" size={15} /> I Understand, Start Exam
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── EXAM TAKING ──────────────────────────────────────────────────────────────
function ExamTaking({ exam, questions, onSubmit, onCancel }) {
  const qs = exam.questionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);
  const [current, setCurrent]   = useState(0);
  const [answers, setAnswers]   = useState({});
  const [timeLeft, setTimeLeft] = useState(exam.duration * 60);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult]     = useState(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const submittingRef = useRef(false);  // ← guard against double-submit

  useEffect(() => {
    if (submitted) return;
    const t = setInterval(() => setTimeLeft(prev => {
      if (prev <= 1) { clearInterval(t); doSubmit(); return 0; }
      return prev - 1;
    }), 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line
  }, [submitted]);

  const doSubmit = async () => {
    if (submittingRef.current) return;   // ← prevent double-submit
    submittingRef.current = true;
    const res = await onSubmit(exam.id, answers);
    setResult(res);
    setSubmitted(true);
    setConfirmSubmit(false);
  };

  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (submitted && result) {
    const hideSolutionKey = result.status === 'pending_review';
    const pct = result.totalMarks ? Math.round(result.score / result.totalMarks * 100) : 0;
    return (
      <div className="exam-container">
        <div className="card">
          <div className="result-hero">
            <div className="text-muted text-sm" style={{ marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600 }}>{exam.title} — Result</div>
            <div className={`result-score ${result.status}`}>{result.score}/{result.totalMarks}</div>
            <div className="progress-bar" style={{ width: 200, margin: '0.75rem auto' }}>
              <div className={`progress-fill ${result.status}`} style={{ width: `${pct}%` }} />
            </div>
            <p style={{ color: 'var(--muted)' }}>{pct}% · <span className={`badge badge-${result.status}`}>{result.status.replace(/_/g, ' ').toUpperCase()}</span></p>
            {exam.negativeMarking && (
              <p className="text-muted text-sm" style={{ marginTop: '0.5rem' }}>Negative marking applied: −{exam.negativeValue} per wrong answer</p>
            )}
            {hideSolutionKey && (
              <p className="alert alert-warning" style={{ marginTop: '1rem', textAlign: 'left', maxWidth: 420, margin: '1rem auto 0' }}>
                Your result is under review. You will be notified once evaluation is complete.
              </p>
            )}
          </div>
          <div className="divider" />
          <div className="card-body">
            <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '1rem' }}>{hideSolutionKey ? 'Your responses' : 'Answer Review'}</h3>
            {qs.map((q, i) => {
              const userAns = answers[q.id];
              const correct = q.answer;
              const qType = q.type || 'mcq';
              return (
                <div key={q.id} style={{ marginBottom: '1.5rem' }}>
                  <div className="question-num">Question {i + 1} · {q.marks} marks · <span className={`badge badge-${qType}`}>{qType}</span></div>
                  <div className="question-text">{q.text}</div>

                  {/* MCQ review */}
                  {qType === 'mcq' && q.options.map((o, j) => {
                    let cls = 'option';
                    if (!hideSolutionKey && questionHasAnswerKey(q)) {
                      if (j === correct) cls += ' correct';
                      else if (j === userAns && userAns !== correct) cls += ' wrong';
                    } else if (j === userAns) cls += ' selected';
                    return (
                      <div key={j} className={cls}>
                        <div className="option-letter">{String.fromCharCode(65 + j)}</div>
                        {o}
                        {!hideSolutionKey && questionHasAnswerKey(q) && j === correct && <Icon name="check" size={14} color="var(--success)" />}
                      </div>
                    );
                  })}

                  {/* True/False review */}
                  {qType === 'truefalse' && (
                    <div className="tf-options">
                      {['True', 'False'].map((val, j) => {
                        let cls = 'tf-btn';
                        if (!hideSolutionKey && questionHasAnswerKey(q)) {
                          if (j === correct) cls += ' correct';
                          else if (j === userAns && userAns !== correct) cls += ' wrong';
                        } else if (j === userAns) cls += ' selected';
                        return <div key={j} className={cls}>{val}</div>;
                      })}
                    </div>
                  )}

                  {/* Short Answer review */}
                  {qType === 'shortanswer' && (
                    <div style={{ background: 'var(--cream)', borderRadius: 8, padding: '0.75rem', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                      <span className="text-muted text-sm">Your answer: </span>
                      {userAns || <em className="text-muted">Not answered</em>}
                    </div>
                  )}

                  {hideSolutionKey && !questionHasAnswerKey(q) && qType !== 'shortanswer' && (
                    <div className="text-muted text-sm" style={{ marginTop: '0.4rem' }}>Answer key not available — pending manual marking.</div>
                  )}
                  {userAns === undefined && qType !== 'shortanswer' && <div className="text-muted text-sm" style={{ marginTop: '0.4rem' }}>⚠ Not answered</div>}
                </div>
              );
            })}
            <button className="btn btn-secondary" onClick={onCancel}>← Back to Exams</button>
          </div>
        </div>
      </div>
    );
  }

  const q = qs[current];
  if (!q) return null;
  const answered = Object.keys(answers).length;
  const qType = q.type || 'mcq';

  return (
    <div className="exam-container">
      <div className="exam-header">
        <div>
          <div style={{ fontSize: '0.75rem', color: '#aaa', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{exam.title}</div>
          <div style={{ marginTop: '0.25rem', color: '#ddd', fontSize: '0.85rem' }}>{answered}/{qs.length} answered</div>
          {exam.negativeMarking && <div style={{ marginTop: '0.15rem', color: '#f87171', fontSize: '0.75rem' }}>−{exam.negativeValue} per wrong answer</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className={`exam-timer ${timeLeft < 120 ? 'warning' : ''}`}>{fmt(timeLeft)}</div>
          <div style={{ fontSize: '0.7rem', color: '#aaa' }}>remaining</div>
        </div>
      </div>

      <div className="question-nav">
        {qs.map((_, i) => (
          <div key={i}
            className={`q-dot ${answers[qs[i].id] !== undefined ? 'answered' : ''} ${i === current ? 'current' : ''}`}
            onClick={() => setCurrent(i)}>{i + 1}</div>
        ))}
      </div>

      <div className="question-card">
        <div className="question-num">
          Question {current + 1} of {qs.length} · {q.marks} marks · {q.difficulty} · <span className={`badge badge-${qType}`}>{qType}</span>
        </div>
        <div className="question-text">{q.text}</div>

        {/* MCQ options */}
        {qType === 'mcq' && q.options.map((o, j) => (
          <div key={j} className={`option ${answers[q.id] === j ? 'selected' : ''}`}
            onClick={() => setAnswers(a => ({ ...a, [q.id]: j }))}>
            <div className="option-letter">{String.fromCharCode(65 + j)}</div>
            {o}
          </div>
        ))}

        {/* True/False options */}
        {qType === 'truefalse' && (
          <div className="tf-options">
            {['True', 'False'].map((val, j) => (
              <div key={j}
                className={`tf-btn ${answers[q.id] === j ? 'selected' : ''}`}
                onClick={() => setAnswers(a => ({ ...a, [q.id]: j }))}>
                {val}
              </div>
            ))}
          </div>
        )}

        {/* Short Answer */}
        {qType === 'shortanswer' && (
          <textarea
            className="form-input"
            rows={4}
            placeholder="Type your answer here..."
            value={answers[q.id] || ''}
            onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
            style={{ resize: 'vertical', marginTop: '0.5rem' }}
          />
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
        <div className="flex gap-2">
          <button className="btn btn-outline" disabled={current === 0} onClick={() => setCurrent(c => c - 1)}>← Previous</button>
          <button className="btn btn-outline" disabled={current === qs.length - 1} onClick={() => setCurrent(c => c + 1)}>Next →</button>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={onCancel}>Exit</button>
          <button className="btn btn-success" onClick={() => setConfirmSubmit(true)}>Submit Exam</button>
        </div>
      </div>

      <Modal open={confirmSubmit} onClose={() => setConfirmSubmit(false)} title="Submit Exam?"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setConfirmSubmit(false)}>Continue Exam</button>
            <button className="btn btn-success" onClick={doSubmit}>Submit Now</button>
          </>
        }>
        <p>You have answered <strong>{answered}</strong> of <strong>{qs.length}</strong> questions.</p>
        {answered < qs.length && <p style={{ marginTop: '0.5rem', color: 'var(--danger)' }}>⚠ {qs.length - answered} question(s) unanswered. Submit anyway?</p>}
        {exam.negativeMarking && <p style={{ marginTop: '0.5rem', color: 'var(--muted)', fontSize: '0.85rem' }}>Reminder: Negative marking is enabled (−{exam.negativeValue} per wrong answer).</p>}
      </Modal>
    </div>
  );
}

// ─── STUDENT EXAMS ────────────────────────────────────────────────────────────
function StudentExams({ store }) {
  const { exams, questions, currentUser, submitExam, getStudentAttempted } = store;
  const [taking, setTaking]   = useState(null);
  const [showInstructions, setShowInstructions] = useState(null);

  const myExams  = exams.filter(e => !e.allowedStudents?.length || e.allowedStudents.includes(currentUser.id));
  const upcoming = myExams.filter(e => e.status === 'upcoming');
  const past     = myExams.filter(e => e.status !== 'upcoming');

  const handleStartClick = (e) => {
    // Show instructions first
    setShowInstructions(e);
  };

  if (showInstructions) {
    return (
      <ExamInstructionsScreen
        exam={showInstructions}
        questions={questions}
        onStart={() => { setTaking(showInstructions); setShowInstructions(null); }}
        onCancel={() => setShowInstructions(null)}
      />
    );
  }

  if (taking) return <ExamTaking exam={taking} questions={questions} onSubmit={submitExam} onCancel={() => setTaking(null)} />;

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">My Exams</h2><p className="page-subtitle">{upcoming.length} upcoming · {past.length} past</p></div>
      </div>

      <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.75rem' }}>Available Exams</h3>
      <div className="card-grid" style={{ marginBottom: '2rem' }}>
        {upcoming.map(e => {
          const attempted = getStudentAttempted(e.id);
          const now = new Date();
          const scheduled = new Date(e.scheduledAt);
          const notYet = now < scheduled;
          // ← Allow early start (removed the "before scheduled time" block)
          return (
            <div key={e.id} className="card" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <span className={`badge badge-${attempted ? 'completed' : 'upcoming'}`}>{attempted ? 'Completed' : 'Available'}</span>
                <span className="text-muted text-sm">{e.duration} min</span>
              </div>
              <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.25rem' }}>{e.title}</h3>
              <p className="text-muted text-sm">{e.subject} · {e.questionIds.length} questions · {e.totalMarks} marks</p>
              {e.negativeMarking && (
                <p className="text-sm" style={{ color: 'var(--danger)', marginTop: '0.2rem' }}>⚠ Negative marking: −{e.negativeValue} per wrong</p>
              )}
              <div className="divider" />
              <div className="flex items-center gap-2" style={{ marginBottom: '1rem' }}>
                <Icon name="clock" size={14} color="var(--muted)" />
                <span className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</span>
              </div>
              <button
      className="btn btn-primary"
      style={{ width: '100%' }}
      disabled={attempted || notYet}
      onClick={() => handleStartClick(e)}
      title={notYet ? `Exam starts at ${formatScheduledAt(e.scheduledAt)}` : ''}
    >
      {attempted
        ? 'Already Attempted'
        : notYet
          ? <><Icon name="clock" size={14} />Starts {formatScheduledAt(e.scheduledAt)}</>
          : <><Icon name="play" size={14} />Start Exam</>
      }
    </button>
            </div>
          );
        })}
        {!upcoming.length && (
          <div className="empty" style={{ gridColumn: '1/-1' }}>
            <div className="empty-icon">📅</div>
            <h3>No upcoming exams</h3>
            <p>Check back later</p>
          </div>
        )}
      </div>

      {!!past.length && (
        <>
          <h3 style={{ fontFamily: "'DM Sans',sans-serif", fontWeight: 700, marginBottom: '0.75rem' }}>Past Exams</h3>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Title</th><th>Subject</th><th>Marks</th><th>Date</th></tr></thead>
                <tbody>
                  {past.map(e => (
                    <tr key={e.id}>
                      <td className="font-bold">{e.title}</td>
                      <td>{e.subject}</td>
                      <td>{e.totalMarks}</td>
                      <td className="text-muted text-sm">{formatScheduledAt(e.scheduledAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── RESULTS ─────────────────────────────────────────────────────────────────
function Results({ store }) {
  const { results, exams, currentUser, revalRequests, submitRevalRequest, updateRevalStatus } = store;
  const isStudent = currentUser.role === 'student';
  const myResults = isStudent ? results.filter(r => r.studentId === currentUser.id) : results;
  const graded    = myResults.filter(r => r.status !== 'pending_review');
  const passes    = graded.filter(r => r.status === 'pass').length;
  const avg       = graded.length ? Math.round(graded.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / graded.length) : 0;

  const [revalModal, setRevalModal] = useState(null); // result object
  const [revalReason, setRevalReason] = useState('');
  const [revalMsg, setRevalMsg] = useState('');

  const handleRevalSubmit = async () => {
    if (!revalReason.trim()) { setRevalMsg('Please provide a reason.'); return; }
    const res = await submitRevalRequest({ examId: revalModal.examId, resultId: revalModal.id, reason: revalReason });
    if (res.success) {
      setRevalMsg('✓ Reval request submitted successfully.');
      setRevalReason('');
    } else {
      setRevalMsg(res.error);
    }
  };

  // Check if result is visible to student
  const isResultVisible = (result) => {
    const exam = exams.find(e => e.id === result.examId);
    if (!exam || !exam.resultVisibleAt) return true;
    return new Date() >= new Date(exam.resultVisibleAt);
  };

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">{isStudent ? 'My Results' : 'All Results'}</h2><p className="page-subtitle">{myResults.length} total submissions</p></div>
      </div>
      {!isStudent && (
        <div className="stat-grid">
          <div className="stat-card"><div className="stat-label">Submissions</div><div className="stat-value">{myResults.length}</div></div>
          <div className="stat-card"><div className="stat-label">Pass Rate</div><div className="stat-value" style={{ color: 'var(--success)' }}>{graded.length ? Math.round(passes / graded.length * 100) : 0}%</div></div>
          <div className="stat-card"><div className="stat-label">Avg Score</div><div className="stat-value">{avg}%</div></div>
          <div className="stat-card"><div className="stat-label">Fails</div><div className="stat-value" style={{ color: 'var(--danger)' }}>{myResults.length - passes}</div></div>
        </div>
      )}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {!isStudent && <th>Student</th>}
                <th>Exam</th><th>Score</th><th>Percentage</th><th>Status</th><th>Submitted</th>
                {isStudent && <th>Reval</th>}
                {!isStudent && <th>Result Visible</th>}
              </tr>
            </thead>
            <tbody>
              {myResults.map(r => {
                const exam = exams.find(e => e.id === r.examId);
                const pct  = r.totalMarks ? Math.round(r.score / r.totalMarks * 100) : 0;
                const visible = isResultVisible(r);
                const hasReval = revalRequests.some(rv => rv.result_id === r.id && rv.student_id === currentUser.id);
                return (
                  <tr key={r.id}>
                    {!isStudent && <td className="font-bold">{r.studentName}</td>}
                    <td>{exam?.title || r.examId}</td>
                    <td>{r.score}/{r.totalMarks}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div className="progress-bar" style={{ width: 80, margin: 0 }}>
                          <div className={`progress-fill ${visible ? r.status : ''}`} style={{ width: `${r.totalMarks && visible ? pct : 0}%` }} />
                        </div>
                        <span className="text-sm">{r.totalMarks && visible ? `${pct}%` : '—'}</span>
                      </div>
                    </td>
                    <td>
                      {visible
                        ? <span className={`badge badge-${r.status}`}>{r.status.replace(/_/g, ' ')}</span>
                        : <span className="badge badge-upcoming">Results Pending</span>
                      }
                    </td>
                    <td className="text-muted text-sm">{new Date(r.submittedAt).toLocaleString()}</td>
                    {isStudent && (
                      <td>
                        {visible && r.status !== 'pending_review' ? (
                          hasReval
                            ? <span className="badge badge-pending">Reval Requested</span>
                            : <button className="btn btn-outline btn-sm" onClick={() => { setRevalModal(r); setRevalMsg(''); setRevalReason(''); }}>Request Reval</button>
                        ) : <span className="text-muted text-sm">—</span>}
                      </td>
                    )}
                    {!isStudent && (
                      <td className="text-muted text-sm">
                        {exam?.resultVisibleAt ? formatScheduledAt(exam.resultVisibleAt) : 'Immediate'}
                      </td>
                    )}
                  </tr>
                );
              })}
              {!myResults.length && (
                <tr><td colSpan={isStudent ? 6 : 7}>
                  <div className="empty"><div className="empty-icon">📊</div><h3>No results yet</h3></div>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reval Requests section for admin/examiner */}
      {!isStudent && revalRequests.length > 0 && (
        <div className="card">
          <div className="card-header"><span style={{ fontWeight: 700 }}>Reval Requests</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Exam</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {revalRequests.map(rv => {
                  const exam = exams.find(e => e.id === rv.exam_id);
                  return (
                    <tr key={rv.id}>
                      <td className="font-bold">{rv.student_name}</td>
                      <td>{exam?.title || rv.exam_id}</td>
                      <td style={{ maxWidth: 240, fontSize: '0.85rem' }}>{rv.reason}</td>
                      <td><span className={`badge badge-${rv.status}`}>{rv.status}</span></td>
                      <td>
                        {rv.status === 'pending' && (
                          <div className="flex gap-2">
                            <button className="btn btn-success btn-sm" onClick={() => updateRevalStatus(rv.id, 'approved')}>Approve</button>
                            <button className="btn btn-danger btn-sm" onClick={() => updateRevalStatus(rv.id, 'rejected')}>Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reval Request Modal */}
      <Modal open={!!revalModal} onClose={() => setRevalModal(null)} title="Request Re-evaluation"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setRevalModal(null)}>Close</button>
            {!revalMsg.startsWith('✓') && (
              <button className="btn btn-primary" onClick={handleRevalSubmit}>Submit Request</button>
            )}
          </>
        }>
        {revalMsg && (
          <div className={`alert ${revalMsg.startsWith('✓') ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '1rem' }}>{revalMsg}</div>
        )}
        {!revalMsg.startsWith('✓') && (
          <div className="form-group">
            <label className="form-label">Reason for Re-evaluation</label>
            <textarea className="form-input" rows={4}
              placeholder="Describe why you believe your answers deserve re-evaluation..."
              value={revalReason}
              onChange={e => setRevalReason(e.target.value)}
              style={{ resize: 'vertical' }} />
          </div>
        )}
      </Modal>
    </div>
  );
}

// ─── USER MANAGEMENT ─────────────────────────────────────────────────────────
function UserManagement({ store }) {
  const { users } = store;
  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">User Management</h2><p className="page-subtitle">{users.length} registered users</p></div>
      </div>
      <div className="stat-grid">
        {['admin', 'examiner', 'student'].map(role => (
          <div key={role} className="stat-card">
            <div className="stat-label">{role}s</div>
            <div className="stat-value">{users.filter(u => u.role === role).length}</div>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Reg. No</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td className="font-bold">{u.name}</td>
                  <td className="text-muted">{u.email}</td>
                  <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                  <td className="text-muted text-sm">{u.regNo || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── REPORTS ─────────────────────────────────────────────────────────────────
function Reports({ store }) {
  const { exams, results, questions, users } = store;
  const subjects = [...new Set(questions.map(q => q.subject))];

  const subjectStats = subjects.map(s => {
    const qCount   = questions.filter(q => q.subject === s).length;
    const sExams   = exams.filter(e => e.subject === s);
    const sResults = results.filter(r => sExams.some(e => e.id === r.examId));
    const avg = sResults.length
      ? Math.round(sResults.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / sResults.length)
      : 0;
    return { subject: s, questions: qCount, exams: sExams.length, submissions: sResults.length, avg };
  });

  return (
    <div>
      <div className="page-header">
        <div><h2 className="page-title">Reports & Analytics</h2><p className="page-subtitle">System-wide performance overview</p></div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><div className="stat-label">Total Users</div><div className="stat-value">{users.length}</div></div>
        <div className="stat-card"><div className="stat-label">Total Exams</div><div className="stat-value">{exams.length}</div></div>
        <div className="stat-card"><div className="stat-label">Submissions</div><div className="stat-value">{results.length}</div></div>
        <div className="stat-card"><div className="stat-label">Pass Rate</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {(() => { const g = results.filter(r => r.status !== 'pending_review'); return g.length ? Math.round(g.filter(r => r.status === 'pass').length / g.length * 100) : 0; })()}%
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-header"><span style={{ fontWeight: 700 }}>Subject-wise Performance</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Subject</th><th>Questions</th><th>Exams</th><th>Submissions</th><th>Avg Score</th></tr></thead>
            <tbody>
              {subjectStats.map(s => (
                <tr key={s.subject}>
                  <td className="font-bold">{s.subject}</td>
                  <td>{s.questions}</td><td>{s.exams}</td><td>{s.submissions}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div className="progress-bar" style={{ width: 80, margin: 0 }}>
                        <div className="progress-fill pass" style={{ width: `${s.avg}%` }} />
                      </div>
                      <span>{s.avg}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {!subjectStats.length && <tr><td colSpan={5} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)' }}>No data yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><span style={{ fontWeight: 700 }}>Exam-wise Statistics</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Exam</th><th>Submissions</th><th>Avg Score</th><th>Pass Rate</th></tr></thead>
            <tbody>
              {exams.map(e => {
                const eResults = results.filter(r => r.examId === e.id);
                const avg = eResults.length ? Math.round(eResults.reduce((a, r) => a + r.score / r.totalMarks * 100, 0) / eResults.length) : 0;
                const pr  = eResults.length ? Math.round(eResults.filter(r => r.status === 'pass').length / eResults.length * 100) : 0;
                return (
                  <tr key={e.id}>
                    <td className="font-bold">{e.title}</td>
                    <td>{eResults.length}</td>
                    <td>{avg}%</td>
                    <td><span className={`badge ${pr >= 50 ? 'badge-pass' : 'badge-fail'}`}>{pr}%</span></td>
                  </tr>
                );
              })}
              {!exams.length && <tr><td colSpan={4} style={{ textAlign: 'center', padding: '1rem', color: 'var(--muted)' }}>No exams yet</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── NOTIFICATION BELL ───────────────────────────────────────────────────────
function NotificationBell({ notifications, currentUser, markNotificationRead, markAllNotificationsRead }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const myNotifs = notifications
    .filter(n => n.user_id === currentUser.id)
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const unread = myNotifs.filter(n => !n.is_read).length;

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleClick = (n) => {
    if (!n.is_read) markNotificationRead(n.id);
  };

  const timeAgo = (iso) => {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="notif-btn" onClick={() => setOpen(o => !o)} title="Notifications">
        <Icon name="bell" size={20} color="#ccc" />
        {unread > 0 && (
          <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      {open && (
        <div className="notif-panel">
          <div className="notif-panel-header">
            <h4>Notifications {unread > 0 && <span className="badge badge-upcoming" style={{ marginLeft: 6 }}>{unread} new</span>}</h4>
            {unread > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => markAllNotificationsRead(currentUser.id)}>
                Mark all read
              </button>
            )}
          </div>
          <div className="notif-list">
            {myNotifs.length === 0 && (
              <div className="notif-empty">🔔 No notifications yet</div>
            )}
            {myNotifs.map(n => (
              <div
                key={n.id}
                className={`notif-item ${!n.is_read ? 'unread' : ''}`}
                onClick={() => handleClick(n)}
              >
                <div className={`notif-dot ${n.is_read ? 'read' : ''}`} />
                <div>
                  <div className="notif-msg">{n.message}</div>
                  <div className="notif-time">{timeAgo(n.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const store = useStore();
  const { currentUser, login, register, logout, loading, notifications, markNotificationRead, markAllNotificationsRead } = store;
  const [page, setPage] = useState('dashboard');

  useEffect(() => { setPage('dashboard'); }, [currentUser]);
  if (loading) {
    return (
      <>
        <style>{css}</style>
        <div className="loading-screen">
          <div className="spinner" />
          <p>Connecting to database…</p>
        </div>
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <style>{css}</style>
        <LoginPage onLogin={login} onRegister={register} />
      </>
    );
  }

  const role = currentUser.role;
  const nav = {
    admin: [
      { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
      { key: 'exams',     label: 'Exam Management',  icon: 'exam'      },
      { key: 'questions', label: 'Question Bank',    icon: 'question'  },
      { key: 'results',   label: 'Results',          icon: 'result'    },
      { key: 'users',     label: 'User Management',  icon: 'users'     },
      { key: 'reports',   label: 'Reports',          icon: 'chart'     },
    ],
    examiner: [
      { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
      { key: 'exams',     label: 'My Exams',         icon: 'exam'      },
      { key: 'questions', label: 'Question Bank',    icon: 'question'  },
      { key: 'results',   label: 'Results',          icon: 'result'    },
      { key: 'reports',   label: 'Reports',          icon: 'chart'     },
    ],
    student: [
      { key: 'dashboard', label: 'Dashboard',        icon: 'dashboard' },
      { key: 'exams',     label: 'My Exams',         icon: 'exam'      },
      { key: 'results',   label: 'My Results',       icon: 'result'    },
    ],
  }[role] || [];

  const renderPage = () => {
    switch (page) {
      case 'dashboard': return <Dashboard store={store} />;
      case 'questions': return role !== 'student' ? <QuestionBank store={store} /> : <Dashboard store={store} />;
      case 'exams':     return role === 'student'  ? <StudentExams store={store} /> : <ExamManagement store={store} />;
      case 'results':   return <Results store={store} />;
      case 'users':     return role === 'admin' ? <UserManagement store={store} /> : <Dashboard store={store} />;
      case 'reports':   return <Reports store={store} />;
      default:          return <Dashboard store={store} />;
    }
  };

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <nav className="nav">
          <div className="nav-brand">OES <span>Portal</span></div>
          <div className="nav-actions">
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'white' }}>{currentUser.name}</div>
              <div className="nav-user">{currentUser.email}</div>
            </div>
            <span className="badge" style={{
              background: role === 'admin' ? '#7c3aed' : role === 'examiner' ? '#1d4ed8' : '#be185d',
              color: 'white', fontSize: '0.65rem',
            }}>{role}</span>
            {role === 'student' && (
              <NotificationBell
                notifications={notifications}
                currentUser={currentUser}
                markNotificationRead={markNotificationRead}
                markAllNotificationsRead={markAllNotificationsRead}
              />
            )}
            <button className="btn btn-ghost" onClick={logout} title="Logout">
              <Icon name="logout" size={18} color="#aaa" />
            </button>
          </div>
        </nav>
        <div className="main">
          <aside className="sidebar">
            <div className="sidebar-section">Navigation</div>
            {nav.map(item => (
              <div key={item.key}
                className={`sidebar-item ${page === item.key ? 'active' : ''}`}
                onClick={() => setPage(item.key)}>
                <Icon name={item.icon} size={16} color={page === item.key ? 'var(--accent)' : 'var(--muted)'} />
                {item.label}
              </div>
            ))}
          </aside>
          <main className="content">{renderPage()}</main>
        </div>
      </div>
    </>
  );
}
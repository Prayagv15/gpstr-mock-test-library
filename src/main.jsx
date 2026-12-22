import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  GraduationCap, BookOpen, FileText, Upload, ArrowLeft, Layers3,
  ClipboardList, Search, LogOut, LockKeyhole, X, Trash2
} from 'lucide-react';
import { supabase } from './supabase';
import './style.css';

const subjects = [
  'General Knowledge and Current Affairs',
  'General English',
  'Educational Psychology',
  'Value and Health Education',
  'Computer Literacy',
  'General Kannada',
];
const paper2Subject = 'Mathematics & Science';
const BUCKET = 'gpstr-test-pdfs';

const mapTest = (row) => ({
  id: row.id,
  name: row.test_name,
  type: row.category === 'paper2' ? 'paper2' : row.category === 'full_length' ? 'full' : 'sectional',
  subject: ['Health Education', 'Value Education', 'Value and Health Education'].includes(row.subject)
    ? 'Value and Health Education'
    : (row.subject || (row.category === 'paper2' ? paper2Subject : 'Paper 1')),
  duration: row.duration,
  mode: row.practice_format,
  questionPath: row.question_file_path,
  answerPath: row.answer_file_path,
  description: row.description || '',
  candidateUrl: row.candidate_url || '',
  accessCode: row.access_code || '',
});

function App() {
  const [page, setPage] = useState('home');
  const [kind, setKind] = useState('sectional');
  const [subject, setSubject] = useState(subjects[0]);
  const [tests, setTests] = useState([]);
  const [loadingTests, setLoadingTests] = useState(true);
  const [modal, setModal] = useState(false);
  const [authModal, setAuthModal] = useState(false);
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingTest, setEditingTest] = useState(null);
  const [savingLinks, setSavingLinks] = useState(false);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('30 minutes');
  const [mode, setMode] = useState('both');
  const [description, setDescription] = useState('');
  const [candidateUrl, setCandidateUrl] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [questionPdf, setQuestionPdf] = useState(null);
  const [answerPdf, setAnswerPdf] = useState(null);
  const [search, setSearch] = useState('');

  const loadTests = async () => {
    setLoadingTests(true);
    const { data, error } = await supabase.from('tests').select('*').order('created_at', { ascending: false });
    if (error) {
      console.error('Could not load tests:', error.message);
      setFormError(`Could not load tests: ${error.message}`);
    } else {
      setTests((data || []).map(mapTest));
    }
    setLoadingTests(false);
  };

  const checkAdmin = async (user) => {
    if (!user) {
      setIsAdmin(false);
      return false;
    }
    const { data, error } = await supabase
      .from('library_admins')
      .select('user_id')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();
    if (error) {
      console.error('Admin check failed:', error.message);
      setIsAdmin(false);
      return false;
    }
    const allowed = Boolean(data);
    setIsAdmin(allowed);
    return allowed;
  };

  useEffect(() => {
    let alive = true;
    const initialise = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!alive) return;
      setSession(currentSession);
      if (currentSession?.user) await checkAdmin(currentSession.user);
      await loadTests();
    };
    initialise();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) await checkAdmin(nextSession.user);
      else setIsAdmin(false);
      await loadTests();
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  const go = (category) => {
    setKind(category);
    if (category === 'paper2') setSubject(paper2Subject);
    if (category === 'sectional') setSubject(subjects[0]);
    setPage('tests');
    setSearch('');
  };

  const resetUploadForm = () => {
    setName('');
    setDuration('30 minutes');
    setMode('both');
    setDescription('');
    setCandidateUrl('');
    setAccessCode('');
    setQuestionPdf(null);
    setAnswerPdf(null);
    setFormError('');
  };

  const openUpload = () => {
    if (!isAdmin) {
      setAuthError('');
      setAuthModal(true);
      return;
    }
    setKind('sectional');
    setSubject(subjects[0]);
    resetUploadForm();
    setModal(true);
  };

  const signIn = async (event) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setAuthError(error.message);
      setAuthBusy(false);
      return;
    }
    const allowed = await checkAdmin(data.user);
    setAuthBusy(false);
    if (!allowed) {
      await supabase.auth.signOut();
      setAuthError('This account is not an active library administrator.');
      return;
    }
    setAuthModal(false);
    setPassword('');
    resetUploadForm();
    setModal(true);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
  };

  const addTest = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!name.trim() || !questionPdf || !answerPdf) {
      setFormError('Enter a test name and select both PDF files.');
      return;
    }
    if (candidateUrl.trim()) {
      try {
        const parsedUrl = new URL(candidateUrl.trim());
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Invalid protocol');
      } catch {
        setFormError('Enter a valid candidate examination URL, including https://.');
        return;
      }
    }
    if (questionPdf.type !== 'application/pdf' || answerPdf.type !== 'application/pdf') {
      setFormError('Both uploaded files must be PDF documents.');
      return;
    }

    setSaving(true);
    const category = kind === 'paper2' ? 'paper2' : kind === 'full' ? 'full_length' : 'sectional';
    const paper = kind === 'paper2' ? 'paper2' : 'paper1';
    const testSubject = kind === 'paper2' ? paper2Subject : kind === 'sectional' ? subject : 'Paper 1';
    const selectedMode = kind === 'sectional' && subject === 'General Kannada' ? 'pdf' : mode;
    const safeBase = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mock-test';
    const folder = `${paper}/${category}/${crypto.randomUUID()}`;
    const questionPath = `${folder}/${safeBase}-questions.pdf`;
    const answerPath = `${folder}/${safeBase}-answer-key.pdf`;

    const questionUpload = await supabase.storage.from(BUCKET).upload(questionPath, questionPdf, {
      contentType: 'application/pdf', upsert: false
    });
    if (questionUpload.error) {
      setFormError(`Question paper upload failed: ${questionUpload.error.message}`);
      setSaving(false);
      return;
    }

    const answerUpload = await supabase.storage.from(BUCKET).upload(answerPath, answerPdf, {
      contentType: 'application/pdf', upsert: false
    });
    if (answerUpload.error) {
      await supabase.storage.from(BUCKET).remove([questionPath]);
      setFormError(`Answer key upload failed: ${answerUpload.error.message}`);
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase.from('tests').insert({
      test_name: name.trim(),
      paper,
      category,
      subject: testSubject,
      duration: duration.trim() || '30 minutes',
      practice_format: selectedMode,
      question_file_path: questionPath,
      answer_file_path: answerPath,
      description: description.trim() || null,
      candidate_url: candidateUrl.trim() || null,
      access_code: accessCode.trim() || null,
      is_published: true,
      created_by: session?.user?.id || null,
    });

    if (insertError) {
      await supabase.storage.from(BUCKET).remove([questionPath, answerPath]);
      setFormError(`Test record could not be saved: ${insertError.message}`);
      setSaving(false);
      return;
    }
    await loadTests();
    setSaving(false);
    setModal(false);
    resetUploadForm();
  };

  const openEditLinks = (test) => {
    if (!isAdmin) return;
    setEditingTest(test);
    setName(test.name || '');
    setCandidateUrl(test.candidateUrl || '');
    setAccessCode(test.accessCode || '');
    setFormError('');
  };

  const saveEditedLinks = async (event) => {
    event.preventDefault();
    if (!isAdmin || !editingTest || savingLinks) return;
    setFormError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Test name cannot be empty.');
      return;
    }

    const trimmedUrl = candidateUrl.trim();
    if (trimmedUrl) {
      try {
        const parsedUrl = new URL(trimmedUrl);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Invalid protocol');
      } catch {
        setFormError('Enter a valid candidate examination URL, including https://.');
        return;
      }
    }

    setSavingLinks(true);
    const { data, error } = await supabase
      .from('tests')
      .update({
        test_name: trimmedName,
        candidate_url: trimmedUrl || null,
        access_code: accessCode.trim() || null,
      })
      .eq('id', editingTest.id)
      .select()
      .single();

    if (error) {
      setFormError(`Could not update test details: ${error.message}`);
      setSavingLinks(false);
      return;
    }

    setTests((current) => current.map((item) =>
      item.id === editingTest.id
        ? { ...item, name: data.test_name, candidateUrl: data.candidate_url || '', accessCode: data.access_code || '' }
        : item
    ));
    setSavingLinks(false);
    setEditingTest(null);
    setName('');
    setCandidateUrl('');
    setAccessCode('');
  };

  const deleteTest = async (test) => {
    if (!isAdmin || deletingId) return;
    const confirmed = window.confirm(
      `Delete "${test.name}"?\n\nThis permanently removes the test listing and its two stored PDFs.`
    );
    if (!confirmed) return;

    setDeletingId(test.id);
    const { error: deleteError } = await supabase.from('tests').delete().eq('id', test.id);
    if (deleteError) {
      window.alert(`Could not delete test: ${deleteError.message}`);
      setDeletingId(null);
      return;
    }

    const paths = [test.questionPath, test.answerPath].filter(Boolean);
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths);
      if (storageError) {
        window.alert(`The test listing was deleted, but PDF cleanup failed: ${storageError.message}. Please remove the leftover files from Supabase Storage.`);
      }
    }
    setTests((current) => current.filter((item) => item.id !== test.id));
    setDeletingId(null);
  };

  const openPdf = async (path) => {
    const newTab = window.open('', '_blank');
    if (!newTab) {
      window.alert('Please allow pop-ups for this website to open the PDF.');
      return;
    }
    newTab.document.write('Opening PDF…');
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 1800);
    if (error || !data?.signedUrl) {
      newTab.close();
      window.alert(`Could not open PDF: ${error?.message || 'Signed URL unavailable'}`);
      return;
    }
    newTab.location.href = data.signedUrl;
  };

  const shown = tests.filter((test) =>
    test.type === kind &&
    (kind !== 'sectional' || test.subject === subject) &&
    test.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <header>
        <button className="brand" onClick={() => setPage('home')}>
          <GraduationCap />
          <b>GPSTR<small>MOCK TEST LIBRARY</small></b>
        </button>
        {isAdmin ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="admin" onClick={openUpload}><Upload size={16} /> Admin upload</button>
            <button className="admin" onClick={signOut} title="Sign out"><LogOut size={16} /></button>
          </div>
        ) : (
          <button className="admin" onClick={openUpload}><LockKeyhole size={16} /> Admin login</button>
        )}
      </header>

      <main>
        {page === 'home' ? (
          <>
            <section className="paper">
              <div>
                <small>YOUR EXAMINATION LIBRARY</small>
                <h2>Paper 1</h2>
                <p>Choose how you want to practise.</p>
              </div>
              <div className="choices">
                <button onClick={() => go('sectional')}><Layers3 /><b>Sectional Tests</b><small>Focus on one subject at a time</small></button>
                <button onClick={() => go('full')}><ClipboardList /><b>Full-Length Tests</b><small>Complete syllabus, excluding General Kannada</small></button>
              </div>
            </section>
            <section className="paper">
              <div>
                <small>MATHEMATICS & SCIENCE</small>
                <h2>Paper 2</h2>
                <p>Prepare with GPSTR Paper 2 mock examinations.</p>
              </div>
              <div className="choices">
                <button onClick={() => go('paper2')}><BookOpen /><b>Explore Paper 2</b><small>Mathematics & Science mock tests</small></button>
              </div>
            </section>
          </>
        ) : (
          <section>
            <button className="back" onClick={() => setPage('home')}><ArrowLeft size={15} /> Back to Library</button>
            <small>{kind === 'paper2' ? 'PAPER 2 · MATHEMATICS & SCIENCE' : `PAPER 1 · ${kind === 'full' ? 'FULL-LENGTH TESTS' : 'SECTIONAL TESTS'}`}</small>
            <h1>{kind === 'paper2' ? 'Paper 2 – Mathematics & Science' : kind === 'full' ? 'Full-Length Tests' : 'Sectional Tests'}</h1>
            {kind === 'sectional' && (
              <div className="subjects">
                {subjects.map((item) => (
                  <button className={subject === item ? 'selected' : ''} onClick={() => setSubject(item)} key={item}>{item}</button>
                ))}
              </div>
            )}
            <label className="search">
              <Search size={16} />
              <input placeholder="Search tests" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <div className="cards">
              {loadingTests ? <p className="empty">Loading mock tests…</p> : shown.map((test) => (
                <article key={test.id}>
                  <FileText />
                  <small>{test.type === 'paper2' ? 'PAPER 2' : test.type.toUpperCase()}</small>
                  <h3>{test.name}</h3>
                  <p>{test.subject} · {test.duration} · {test.mode === 'both' ? 'CBT + PDF' : 'PDF only'}</p>
                  {test.description && <p>{test.description}</p>}
                  {test.candidateUrl && (
                    <div style={{ marginTop: 16, padding: 12, border: '1px solid #e2e8f0', borderRadius: 8 }}>
                      <p style={{ margin: '0 0 8px', fontWeight: 700, color: '#24466f' }}>Candidate Examination</p>
                      <a href={test.candidateUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <BookOpen size={15} aria-hidden="true" /><span>Open Candidate Exam</span>
                      </a>
                      {test.accessCode && <p style={{ margin: '9px 0 0', color: '#52627a' }}>Access Code: <strong>{test.accessCode}</strong></p>}
                    </div>
                  )}
                  <div className="test-pdf-links" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, marginTop: 18 }}>
                    <a href="#question-paper" onClick={(event) => { event.preventDefault(); openPdf(test.questionPath); }} aria-label={`Open question paper PDF for ${test.name}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <FileText size={15} aria-hidden="true" /><span>Question Paper</span>
                    </a>
                    <a href="#answer-key" onClick={(event) => { event.preventDefault(); openPdf(test.answerPath); }} aria-label={`Open answer key and explanations PDF for ${test.name}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <FileText size={15} aria-hidden="true" /><span>Answer Key & Explanations</span>
                    </a>
                  </div>
                  {isAdmin && (
                    <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => openEditLinks(test)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                          border: '1px solid #b9cce3',
                          borderRadius: 7,
                          padding: '8px 11px',
                          background: '#f5f9ff',
                          color: '#24466f',
                          fontWeight: 700,
                          fontSize: 12,
                        }}
                      >
                        <BookOpen size={14} />
                        Edit test
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTest(test)}
                        disabled={deletingId === test.id || deletingId !== null}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                          border: '1px solid #e3b8b8',
                          borderRadius: 7,
                          padding: '8px 11px',
                          background: '#fff7f7',
                          color: '#a12b2b',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: deletingId ? 'wait' : 'pointer',
                        }}
                      >
                        <Trash2 size={14} />
                        {deletingId === test.id ? 'Deleting…' : 'Delete test'}
                      </button>
                    </div>
                  )}
                </article>
              ))}
              {!loadingTests && shown.length === 0 && <p className="empty">No published tests are available in this section yet.</p>}
            </div>
          </section>
        )}
      </main>

      <footer>GPSTR Mock Test Library<span>Built to support aspiring teachers.</span></footer>

      {editingTest && isAdmin && (
        <div className="shade">
          <form onSubmit={saveEditedLinks}>
            <button
              type="button"
              className="x"
              onClick={() => {
                setEditingTest(null);
                setFormError('');
              }}
              aria-label="Close"
            >
              <X />
            </button>
            <small>ADMIN WORKSPACE</small>
            <h2>Edit test details</h2>
            <label>
              Test name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter test name"
                required
              />
            </label>
            <label>
              Candidate examination URL
              <input
                type="url"
                value={candidateUrl}
                onChange={(event) => setCandidateUrl(event.target.value)}
                placeholder="https://..."
              />
            </label>
            <label>
              Candidate access code
              <input
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                placeholder="Enter access code"
              />
            </label>
            {formError && <p className="notice">{formError}</p>}
            <button className="submit" disabled={savingLinks}>
              {savingLinks ? 'Saving changes…' : 'Save changes'}
            </button>
          </form>
        </div>
      )}

      {authModal && (
        <div className="shade">
          <form onSubmit={signIn}>
            <button type="button" className="x" onClick={() => setAuthModal(false)} aria-label="Close"><X /></button>
            <small>ADMIN WORKSPACE</small>
            <h2>Administrator login</h2>
            <label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Admin email" /></label>
            <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" /></label>
            {authError && <p className="notice">{authError}</p>}
            <button className="submit" disabled={authBusy}>{authBusy ? 'Signing in…' : 'Sign in'}</button>
          </form>
        </div>
      )}

      {modal && isAdmin && (
        <div className="shade">
          <form onSubmit={addTest}>
            <button type="button" className="x" onClick={() => setModal(false)} aria-label="Close"><X /></button>
            <small>ADMIN WORKSPACE</small>
            <h2>Upload a mock test</h2>
            <label>Test name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Paper 2 – Mock Test 01" /></label>
            <label>Test category
              <select value={kind} onChange={(event) => {
                const value = event.target.value;
                setKind(value);
                if (value === 'paper2') setSubject(paper2Subject);
                if (value === 'sectional') setSubject(subjects[0]);
              }}>
                <option value="sectional">Paper 1 – Sectional</option>
                <option value="full">Paper 1 – Full-Length</option>
                <option value="paper2">Paper 2 – Mathematics & Science</option>
              </select>
            </label>
            {kind === 'sectional' && (
              <label>Subject
                <select value={subject} onChange={(event) => setSubject(event.target.value)}>
                  {subjects.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
            )}
            <label>Duration<input value={duration} onChange={(event) => setDuration(event.target.value)} /></label>
            <label>Practice format
              <select value={kind === 'sectional' && subject === 'General Kannada' ? 'pdf' : mode} disabled={kind === 'sectional' && subject === 'General Kannada'} onChange={(event) => setMode(event.target.value)}>
                <option value="both">CBT and PDF</option>
                <option value="pdf">PDF only</option>
              </select>
            </label>
            {kind === 'sectional' && subject === 'General Kannada' && <p className="notice">General Kannada tests are PDF-only.</p>}
            <label>Question paper PDF<input type="file" accept=".pdf,application/pdf" required onChange={(event) => setQuestionPdf(event.target.files?.[0] || null)} /></label>
            {questionPdf && <p className="file-selected">Question paper selected: {questionPdf.name}</p>}
            <label>Answer key and explanations PDF<input type="file" accept=".pdf,application/pdf" required onChange={(event) => setAnswerPdf(event.target.files?.[0] || null)} /></label>
            {answerPdf && <p className="file-selected">Answer key selected: {answerPdf.name}</p>}
            <label>Candidate examination URL (optional)<input type="url" value={candidateUrl} onChange={(event) => setCandidateUrl(event.target.value)} placeholder="https://gpstr-exam-portal.vercel.app/exam/..." /></label>
            <label>Candidate access code (optional)<input value={accessCode} onChange={(event) => setAccessCode(event.target.value)} placeholder="Enter access code" /></label>
            <label>Description (optional)<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Short description" /></label>
            {formError && <p className="notice">{formError}</p>}
            <button className="submit" disabled={saving}>{saving ? 'Uploading PDFs…' : 'Publish test'}</button>
          </form>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);

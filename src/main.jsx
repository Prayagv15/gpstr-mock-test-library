import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GraduationCap, BookOpen, FileText, Upload, ArrowLeft, Layers3, ClipboardList, Search } from 'lucide-react';
import './style.css';

const subjects = [
  'General Knowledge and Current Affairs',
  'General English',
  'Educational Psychology',
  'Health Education',
  'Value Education',
  'Computer Literacy',
  'General Kannada',
];
const paper2Subject = 'Mathematics & Science';

function App() {
  const [page, setPage] = useState('home');
  const [kind, setKind] = useState('sectional');
  const [subject, setSubject] = useState(subjects[0]);
  const [tests, setTests] = useState([]);
  const [modal, setModal] = useState(false);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('30 minutes');
  const [mode, setMode] = useState('both');
  const [questionPdf, setQuestionPdf] = useState(null);
  const [answerPdf, setAnswerPdf] = useState(null);
  const [search, setSearch] = useState('');

  const go = (category) => {
    setKind(category);
    if (category === 'paper2') setSubject(paper2Subject);
    if (category === 'sectional') setSubject(subjects[0]);
    setPage('tests');
    setSearch('');
  };

  const addTest = (event) => {
    event.preventDefault();
    if (!name.trim() || !questionPdf || !answerPdf) return;
    const testSubject = kind === 'paper2' ? paper2Subject : kind === 'sectional' ? subject : 'Paper 1';
    setTests((current) => [...current, {
      id: Date.now(), name: name.trim(), type: kind, subject: testSubject,
      duration, mode, questionPdf, answerPdf,
    }]);
    setName('');
    setQuestionPdf(null);
    setAnswerPdf(null);
    setModal(false);
  };

  const shown = tests.filter((test) =>
    test.type === kind && (kind !== 'sectional' || test.subject === subject) &&
    test.name.toLowerCase().includes(search.toLowerCase())
  );

  const openUpload = () => {
    setKind('sectional');
    setSubject(subjects[0]);
    setModal(true);
  };

  return <>
    <header>
      <button className="brand" onClick={() => setPage('home')}><GraduationCap /><b>GPSTR<small>MOCK TEST LIBRARY</small></b></button>
      <nav>
        <button onClick={() => setPage('home')}>Home</button>
        <button onClick={() => go('sectional')}>Paper 1 Sectional</button>
        <button onClick={() => go('full')}>Paper 1 Full-Length</button>
        <button onClick={() => go('paper2')}>Paper 2</button>
      </nav>
      <button className="admin" onClick={openUpload}><Upload size={16} /> Admin upload</button>
    </header>

    <main>
      {page === 'home' ? <>
        <section className="hero">
          <small>KARNATAKA · TEACHER RECRUITMENT PREPARATION</small>
          <h1>Prepare with purpose.<br /><em>Practise with confidence.</em></h1>
          <p>Access GPSTR Paper 1 and Paper 2 mock examinations, practise online or with PDFs, and review answer keys with explanations.</p>
          <button onClick={() => go('sectional')}>Explore Paper 1 →</button>
          <span>CBT + PDF practice　 ·　 Answer keys available anytime</span>
        </section>

        <section className="paper">
          <div><small>YOUR EXAMINATION LIBRARY</small><h2>Paper 1</h2><p>Choose how you want to practise.</p></div>
          <div className="choices">
            <button onClick={() => go('sectional')}><Layers3 /><b>Sectional Tests</b><small>Focus on one subject at a time</small></button>
            <button onClick={() => go('full')}><ClipboardList /><b>Full-Length Tests</b><small>Complete syllabus, excluding General Kannada</small></button>
          </div>
        </section>

        <section className="paper">
          <div><small>MATHEMATICS & SCIENCE</small><h2>Paper 2</h2><p>Prepare with GPSTR Paper 2 mock examinations.</p></div>
          <div className="choices">
            <button onClick={() => go('paper2')}><BookOpen /><b>Explore Paper 2</b><small>Mathematics & Science mock tests</small></button>
          </div>
        </section>

        <section><small>PAPER 1 SECTIONAL SUBJECTS</small><h2>Choose a subject</h2>
          <div className="subjects">{subjects.map((item, i) => <button key={item} onClick={() => { setSubject(item); go('sectional'); }}>{String(i + 1).padStart(2, '0')}　{item}　→</button>)}</div>
        </section>
      </> : <section>
        <button className="back" onClick={() => setPage('home')}><ArrowLeft size={15} /> Back to Library</button>
        <small>{kind === 'paper2' ? 'PAPER 2 · MATHEMATICS & SCIENCE' : `PAPER 1 · ${kind === 'full' ? 'FULL-LENGTH TESTS' : 'SECTIONAL TESTS'}`}</small>
        <h1>{kind === 'paper2' ? 'Paper 2 – Mathematics & Science' : kind === 'full' ? 'Full-Length Tests' : 'Sectional Tests'}</h1>
        {kind === 'sectional' && <div className="subjects">{subjects.map((item) => <button className={subject === item ? 'selected' : ''} onClick={() => setSubject(item)} key={item}>{item}</button>)}</div>}
        <label className="search"><Search size={16} /><input placeholder="Search tests" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="cards">
          {shown.map((test) => <article key={test.id}>
            <FileText /><small>{test.type === 'paper2' ? 'PAPER 2' : test.type.toUpperCase()}</small>
            <h3>{test.name}</h3><p>{test.subject} · {test.duration} · {test.mode === 'both' ? 'CBT + PDF' : 'PDF only'}</p>
            <a href={URL.createObjectURL(test.questionPdf)} target="_blank" rel="noreferrer">Question paper PDF</a>　
            <a href={URL.createObjectURL(test.answerPdf)} target="_blank" rel="noreferrer">Answer key PDF</a>
          </article>)}
          {!shown.length && <p className="empty">No tests added in this preview yet. Use Admin upload to add one.</p>}
        </div>
      </section>}
    </main>

    <footer>GPSTR Mock Test Library <span>Built to support aspiring teachers.</span></footer>

    {modal && <div className="shade"><form onSubmit={addTest}>
      <button type="button" className="x" onClick={() => setModal(false)}>×</button>
      <small>ADMIN WORKSPACE</small><h2>Upload a mock test</h2>
      <label>Test name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Paper 2 – Mock Test 01" /></label>
      <label>Test category<select value={kind} onChange={(e) => { const value = e.target.value; setKind(value); if (value === 'paper2') setSubject(paper2Subject); if (value === 'sectional') setSubject(subjects[0]); }}>
        <option value="sectional">Paper 1 – Sectional</option><option value="full">Paper 1 – Full-Length</option><option value="paper2">Paper 2 – Mathematics & Science</option>
      </select></label>
      {kind === 'sectional' && <label>Subject<select value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((item) => <option key={item}>{item}</option>)}</select></label>}
      <label>Duration<input value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
      <label>Practice format<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="both">CBT and PDF</option><option value="pdf">PDF only</option></select></label>
      <label>Question paper PDF<input type="file" accept=".pdf,application/pdf" required onChange={(e) => setQuestionPdf(e.target.files?.[0] || null)} /></label>
      <label>Answer key and explanations PDF<input type="file" accept=".pdf,application/pdf" required onChange={(e) => setAnswerPdf(e.target.files?.[0] || null)} /></label>
      <p className="notice">Prototype only: uploaded files remain in this browser session. Cloud storage, admin authentication, and shared publishing will be connected next.</p>
      <button className="submit">Add test to preview</button>
    </form></div>}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);

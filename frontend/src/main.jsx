
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Radar, Sparkles, Search, MapPin, CalendarDays,
  ExternalLink, BriefcaseBusiness, Trophy, GraduationCap,
  Coins, Rocket, Activity, CheckCircle2, AlertCircle,
  SlidersHorizontal, ChevronDown, ArrowUpRight, Globe2,
  CircleStop, ListChecks, Target, Radio, Layers3
} from 'lucide-react';

import './style.css';

// API configuration for local and production deployment
const API_URL = import.meta.env.VITE_API_URL || '';

const categories = [
  'All',
  'Internship',
  'Hackathon',
  'Scholarship',
  'Grant',
  'Startup program'
];

const icons = {
  Internship: BriefcaseBusiness,
  Hackathon: Trophy,
  Scholarship: GraduationCap,
  Grant: Coins,
  'Startup program': Rocket
};

const initial = {
  skills: '',
  interests: '',
  education: '',
  graduation_year: '',
  location: '',
  category: 'Internship',
  mode: 'Any',
  depth: 'Quick',
  refresh: false
};

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      {options.map(o => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

function Score({ score }) {
  return (
    <div
      className="score"
      title="Evidence-based profile match, not an eligibility guarantee"
    >
      <svg viewBox="0 0 56 56">
        <circle
          cx="28"
          cy="28"
          r="24"
          className="score-track"
        />
        <circle
          cx="28"
          cy="28"
          r="24"
          className="score-fill"
          strokeDasharray={`${(score ?? 0) * 1.508} 151`}
          transform="rotate(-90 28 28)"
        />
      </svg>

      <strong>
        {score == null ? '—' : `${score}%`}
      </strong>
    </div>
  );
}

function Opportunity({ o }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = icons[o.category] || Layers3;

  return (
    <article className="opportunity panel">

      <div className="flex items-start gap-3">

        <div className="category-icon">
          <Icon size={21} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap gap-2 items-center">

            <span className="tag">
              {o.category}
            </span>

            <span
              className={
                'status-tag ' +
                (o.status.startsWith('Open') ? 'open' : '')
              }
            >
              {o.status}
            </span>
          </div>

          <h3>{o.title}</h3>

          <p className="muted text-sm">
            {o.organization}
          </p>
        </div>

        <div className="flex flex-col items-center shrink-0">
          <Score score={o.match_score} />
          <small className="muted">Match</small>
        </div>

      </div>

      <div className="details">

        <span>
          <MapPin size={15} />
          {o.location}
        </span>

        <span>
          <CalendarDays size={15} />
          {o.deadline === 'Unknown'
            ? 'Deadline unknown'
            : o.deadline}
        </span>

        <span>
          <Globe2 size={15} />
          {o.mode}
        </span>

        <span>
          <Coins size={15} />
          {o.rewards}
        </span>

      </div>

      <p className="desc">{o.description}</p>

      <div className="eligibility">
        <span>ELIGIBILITY</span>
        <p>{o.eligibility}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4">

        <a
          className="primary apply"
          href={o.application_url}
          target="_blank"
          rel="noreferrer"
        >
          Apply / details
          <ArrowUpRight size={16} />
        </a>

        <a
          className="secondary"
          href={o.source_url}
          target="_blank"
          rel="noreferrer"
        >
          Source
          <ExternalLink size={14} />
        </a>

        <button
          className="secondary ml-auto"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          Match & plan

          <ChevronDown
            className={expanded ? 'rotate-180' : ''}
            size={15}
          />
        </button>

      </div>

      {expanded && (
        <div className="expanded">

          <h4>
            <Target size={16} />
            Match breakdown
          </h4>

          {o.breakdown.map(b => (
            <div className="factor" key={b.label}>

              <div className="flex justify-between gap-2">
                <b>{b.label}</b>

                <span>
                  {b.points}/{b.max}
                </span>
              </div>

              <div className="meter">
                <i
                  style={{
                    width: `${b.points / b.max * 100}%`
                  }}
                />
              </div>

              <small>{b.reason}</small>
            </div>
          ))}

          <h4>
            <ListChecks size={16} />
            Application plan
          </h4>

          <ol>
            {o.plan.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>

          <div className="evidence">

            <b>Source evidence</b>

            <p>{o.evidence}</p>

            <small>
              Retrieved {new Date(o.checked_at).toLocaleString()}
              {' · '}
              {o.source}. Confirm information on the source
              before applying.
            </small>

          </div>

        </div>
      )}

    </article>
  );
}

function App() {

  const [profile, setProfile] = useState(initial);
  const [health, setHealth] = useState('checking');
  const [accessCode, setAccessCode] = useState('');
  const [accessError, setAccessError] = useState('');
  const accessInput = useRef(null);
  const [running, setRunning] = useState(false);
  const [items, setItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [browsers, setBrowsers] = useState({});
  const [stats, setStats] = useState({});
  const [state, setState] = useState('idle');
  const [cat, setCat] = useState('All');
  const [mode, setMode] = useState('Any');
  const [sort, setSort] = useState('Best match');
  const [query, setQuery] = useState('');

  const controller = useRef(null);
  const logRef = useRef(null);

  const set = (k, v) => {
    setProfile(p => ({
      ...p,
      [k]: v
    }));
  };

  // Backend health check
  useEffect(() => {

    fetch(API_URL + '/api/health')
      .then(r => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(d => {
        setHealth(d.configured ? 'ready' : 'missing');
      })
      .catch(() => {
        setHealth('offline');
      });

  }, []);

  useEffect(() => {

    if (logRef.current) {
      logRef.current.scrollTop =
        logRef.current.scrollHeight;
    }

  }, [logs]);

  const addLog = (source, message, error = false) => {

    setLogs(old => [
      ...old,
      {
        source,
        message,
        error,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      }
    ].slice(-120));

  };

  async function scan(e) {

    e.preventDefault();

    if (running) return;

    const submittedCode = accessCode.trim();
    if (!submittedCode) {
      setAccessError('Enter your private access code from Render.');
      accessInput.current?.focus();
      return;
    }
    setAccessError('');

    const ac = new AbortController();

    controller.current = ac;

    setRunning(true);
    setState('running');
    setItems([]);
    setLogs([]);
    setBrowsers({});
    setStats({});
    setCat('All');
    setMode('Any');
    setQuery('');

    let completed = false;

    const payload = {
      ...profile,
      graduation_year: profile.graduation_year
        ? Number(profile.graduation_year)
        : null
    };

    function handle(d) {

      switch (d.type) {

        case 'start':

          setStats({
            total: d.total,
            completed: 0,
            cached: d.cached || 0
          });

          break;

        case 'progress':

          addLog(d.source, d.message);

          break;

        case 'error':

          addLog(d.source, d.message, true);

          break;

        case 'browser':

          setBrowsers(old => ({
            ...old,
            [d.source]: d.url
          }));

          addLog(
            d.source,
            'Live browser view available'
          );

          break;

        case 'results':

          setItems(d.items);

          addLog(
            d.source,
            'Received source results'
          );

          break;

        case 'count':

          setStats(s => ({
            ...s,
            completed: d.completed,
            total: d.total
          }));

          break;

        case 'complete':

          completed = true;

          setItems(d.items);

          setStats(s => ({
            ...s,
            ...d,
            completed: d.total
          }));

          setState(
            d.failed === d.total
              ? 'error'
              : d.failed
                ? 'partial'
                : 'done'
          );

          addLog(
            'Radar',
            `${d.items.length} unique opportunities · ${d.failed} failed research sources · ${d.cached || 0} cached sources`
          );

          break;

        default:
          break;

      }

    }

    try {

      // Production-ready discovery API
      const res = await fetch(
        API_URL + '/api/discover',
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
            'X-Access-Code': submittedCode
          },

          body: JSON.stringify(payload),

          signal: ac.signal
        }
      );

      if (!res.ok) {
        if (res.status === 401) {
          setAccessError('Access code does not match Render APP_ACCESS_CODE. Check it and retry.');
          setAccessCode('');
          requestAnimationFrame(() => accessInput.current?.focus());
        }

        let d;

        try {
          d = await res.json();
        } catch {}

        throw Error(
          typeof d?.detail === 'string'
            ? d.detail
            : `Backend request failed (${res.status})`
        );

      }

      if (!res.body) {
        throw Error(
          'Streaming not supported by this browser'
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      let buffer = '';

      while (true) {

        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, {
          stream: true
        });

        const lines = buffer.split('\n');

        buffer = lines.pop();

        for (const line of lines) {

          if (line.trim()) {
            handle(JSON.parse(line));
          }

        }

      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        handle(JSON.parse(buffer));
      }

      if (!completed) {
        throw Error(
          'Connection ended before research completed. Partial results may be available.'
        );
      }

    } catch (err) {

      if (ac.signal.aborted) {

        setState('cancelled');

        addLog(
          'Radar',
          'Local scan stopped; remote runs may continue.'
        );

      } else {

        setState('error');

        addLog(
          'Radar',
          err.message,
          true
        );

      }

    } finally {

      setRunning(false);
      controller.current = null;

    }

  }

  const visible = useMemo(() => {

    const filtered = items.filter(o =>

      (cat === 'All' || o.category === cat) &&

      (mode === 'Any' || o.mode === mode) &&

      (
        !query ||
        [
          o.title,
          o.organization,
          o.location,
          o.description
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      )

    );

    if (sort === 'Best match') {

      filtered.sort(
        (a, b) =>
          (b.match_score ?? -1) -
          (a.match_score ?? -1)
      );

    }

    if (sort === 'Deadline first') {

      filtered.sort((a, b) =>

        (
          /^\d{4}-\d{2}-\d{2}$/.test(a.deadline)
            ? a.deadline
            : '9999'
        ).localeCompare(

          /^\d{4}-\d{2}-\d{2}$/.test(b.deadline)
            ? b.deadline
            : '9999'

        )

      );

    }

    if (sort === 'Organization A–Z') {

      filtered.sort(
        (a, b) =>
          a.organization.localeCompare(b.organization)
      );

    }

    return filtered;

  }, [items, cat, mode, sort, query]);

  const best = items.length
    ? Math.max(...items.map(o => o.match_score ?? -1))
    : null;

  const pct = stats.total
    ? Math.round(
        (stats.completed || 0) / stats.total * 100
      )
    : 0;

  return (

    <div className="shell">

      <header className="topbar">

        <a className="brand" href="/">

          <div className="logo">
            <Radar size={25} />
          </div>

          <div>
            Opportunity<span>X</span>
            <small>CAREER INTELLIGENCE</small>
          </div>

        </a>

        <div className="flex items-center gap-3">

          <span className="powered">
            <Sparkles size={15} />
            Powered by TinyFish
          </span>

          <span
            className={
              'connection ' +
              (health === 'ready' ? 'good' : '')
            }
          >

            <i />

            {health === 'ready'
              ? 'API key configured'
              : health === 'checking'
                ? 'Connecting'
                : health === 'missing'
                  ? 'API key missing'
                  : 'Backend offline'}

          </span>

        </div>

      </header>

      <main>

        <section className="hero">

          <div>

            <div className="eyebrow">
              <Radio size={15} />
              YOUR AI-POWERED CAREER RADAR
            </div>

            <h1>
              Find your next
              <br />
              <span>big opportunity.</span>
            </h1>

            <p>
              Let autonomous web agents discover real
              opportunities, match them to your profile,
              and turn your next move into a plan.
            </p>

          </div>

          <div className="radar-art" aria-hidden="true">

            <div className="orbit orbit1" />
            <div className="orbit orbit2" />
            <div className="orbit orbit3" />

            <div className="sweep" />

            <div className="radar-center">
              <Radar size={40} />
            </div>

            <i className="blip b1" />
            <i className="blip b2" />
            <i className="blip b3" />

          </div>

        </section>

        <div className="layout">

          <aside>

            <form
              className="panel profile"
              onSubmit={scan}
            >

              <div className="section-title">

                <div className="small-icon">
                  <SlidersHorizontal size={19} />
                </div>

                <div>
                  <h2>Your profile</h2>
                  <p>Personalize the agent's search.</p>
                </div>

              </div>

              <Field label="Skills (comma separated)">

                <input
                  value={profile.skills}
                  maxLength={300}
                  onChange={e =>
                    set('skills', e.target.value)
                  }
                  placeholder="Python, FastAPI, React"
                />

              </Field>

              <Field label="Interests (comma separated)">

                <input
                  value={profile.interests}
                  maxLength={300}
                  onChange={e =>
                    set('interests', e.target.value)
                  }
                  placeholder="AI, Backend, startups"
                />

              </Field>

              <Field label="Education">

                <input
                  value={profile.education}
                  maxLength={150}
                  onChange={e =>
                    set('education', e.target.value)
                  }
                  placeholder="B.Tech Computer Science"
                />

              </Field>

              <Field label="Graduation year">

                <input
                  type="number"
                  min="1900"
                  max="2100"
                  value={profile.graduation_year}
                  onChange={e =>
                    set('graduation_year', e.target.value)
                  }
                  placeholder="2029"
                />

              </Field>

              <Field label="Preferred location">

                <input
                  value={profile.location}
                  maxLength={100}
                  onChange={e =>
                    set('location', e.target.value)
                  }
                  placeholder="India, Delhi NCR"
                />

              </Field>

              <Field label="Opportunity category">

                <Select
                  value={profile.category}
                  onChange={v => set('category', v)}
                  options={categories}
                />

              </Field>

              <Field label="Work preference">

                <Select
                  value={profile.mode}
                  onChange={v => set('mode', v)}
                  options={[
                    'Any',
                    'Remote',
                    'On-site',
                    'Hybrid'
                  ]}
                />

              </Field>

              <Field label="Private access code">
                <input ref={accessInput} type="password" autoComplete="current-password"
                  placeholder="Enter Render APP_ACCESS_CODE"
                  value={accessCode} onChange={e => {
                    setAccessCode(e.target.value);
                    setAccessError('');
                  }} required aria-invalid={!!accessError}
                  aria-describedby="access-help" disabled={running} />
              </Field>
              <p id="access-help" className="tiny" role={accessError ? 'alert' : undefined}
                style={accessError ? {color:'#fca5a5'} : undefined}>
                {accessError || 'Use your private app access code, not your TinyFish API key. It stays in this tab only.'}
              </p>

              <Field label="Research depth">

                <Select
                  value={profile.depth}
                  onChange={v => set('depth', v)}
                  options={['Quick', 'Deep']}
                />

              </Field>

              <label className="tiny flex items-center gap-2">
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={profile.refresh}
                  onChange={e => set('refresh', e.target.checked)}
                />
                Force fresh search (skip cache)
              </label>

              <p className="tiny">
                Quick: 1 source per category, up to 3 listings per source. Deep: up to 2 sources and 5 listings per source. For fastest live research, select one category.
                Recent results are reused for up to 10 minutes unless you force a fresh search.
                Live scans may consume TinyFish credits.
                Profile fields are sent to TinyFish for research.
              </p>

              <button
                type="submit"
                className="primary scan"
                disabled={running}
              >

                <Radar size={19} />

                {running
                  ? 'Finding opportunities…'
                  : 'Launch career radar'}

              </button>

              {running && (

                <button
                  type="button"
                  className="secondary stop"
                  onClick={() => controller.current?.abort()}
                >

                  <CircleStop size={16} />
                  Stop local scan

                </button>

              )}

            </form>

            <section className="panel privacy">

              <CheckCircle2 size={19} />

              <div>

                <b>Read-only research</b>

                <p>
                  No automatic applications.
                  No account access.
                  API key stays on your backend.
                </p>

              </div>

            </section>

          </aside>

          <div className="workspace">

            <div className="stats">

              <Stat
                icon={Layers3}
                label="Opportunities"
                value={items.length}
              />

              <Stat
                icon={Target}
                label="Top match"
                value={
                  best === null || best < 0
                    ? '—'
                    : `${best}%`
                }
              />

              <Stat
                icon={Globe2}
                label="Sources finished"
                value={`${stats.completed || 0}/${stats.total || 0}`}
              />

            </div>

            <section className="panel research">

              <div className="section-title">

                <div className="small-icon">
                  <Activity size={19} />
                </div>

                <div className="flex-1">

                  <h2>Live agent activity</h2>

                  <p>TinyFish research events and recent cached results</p>

                </div>

                <span
                  className={
                    'run-tag ' +
                    (running ? 'active' : '')
                  }
                >

                  {state === 'idle'
                    ? 'Standby'
                    : state === 'done'
                      ? 'Complete'
                      : state === 'partial'
                        ? 'Partial success'
                        : state === 'error'
                          ? 'Needs attention'
                          : state === 'cancelled'
                            ? 'Stopped'
                            : 'Running'}

                </span>

              </div>

              <div className="meter progress">

                <i
                  style={{
                    width: `${pct}%`
                  }}
                />

              </div>

              <div
                ref={logRef}
                className="logs"
                aria-live="polite"
              >

                {logs.length ? (

                  logs.map((l, i) => (

                    <div
                      className={
                        'log ' +
                        (l.error ? 'log-error' : '')
                      }
                      key={i}
                    >

                      <time>{l.time}</time>

                      <span>

                        {l.error
                          ? <AlertCircle size={13} />
                          : <span className="log-dot" />}

                      </span>

                      <div>

                        <b>{l.source}</b>
                        {' · '}
                        {l.message}

                      </div>

                    </div>

                  ))

                ) : (

                  <div className="log-empty">
                    Launch the radar to see live
                    browser activity here.
                  </div>

                )}

              </div>

              {Object.keys(browsers).length > 0 && (

                <div className="browserlinks">

                  {Object.entries(browsers).map(
                    ([name, url]) => (

                      <a
                        key={name}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                      >

                        <ExternalLink size={13} />
                        {name} browser view

                      </a>

                    )
                  )}

                </div>

              )}

              {!!stats.cached && (
                <p className="tiny mt-3">
                  {stats.cached} source(s) reused from recent searches. See each result's original retrieval time.
                </p>
              )}

              {stats.expired !== undefined && (

                <p className="tiny mt-3">

                  Removed {stats.expired} expired,
                  {' '}{stats.duplicates} duplicates and
                  {' '}{stats.invalid} invalid records.
                  {' '}{stats.failed} source failures.

                </p>

              )}

            </section>

            <section className="results">

              <div className="results-heading">

                <div>

                  <h2>Discovered opportunities</h2>

                  <p>
                    {visible.length} results ·
                    evidence-based ranking
                  </p>

                </div>

                <label className="searchbox">

                  <Search size={17} />

                  <input
                    aria-label="Search results"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search results"
                  />

                </label>

              </div>

              <div className="filters">

                <div className="chips">

                  {categories.map(c => (

                    <button
                      key={c}
                      className={
                        cat === c ? 'selected' : ''
                      }
                      onClick={() => setCat(c)}
                    >

                      {c}

                    </button>

                  ))}

                </div>

                <div className="flex gap-2 flex-wrap">

                  <Select
                    value={mode}
                    onChange={setMode}
                    options={[
                      'Any',
                      'Remote',
                      'On-site',
                      'Hybrid'
                    ]}
                  />

                  <Select
                    value={sort}
                    onChange={setSort}
                    options={[
                      'Best match',
                      'Deadline first',
                      'Organization A–Z'
                    ]}
                  />

                </div>

              </div>

              {visible.length ? (

                <div className="cards">

                  {visible.map(o => (

                    <Opportunity
                      key={o.application_url}
                      o={o}
                    />

                  ))}

                </div>

              ) : (

                <div className="panel empty">

                  <div className="empty-icon">
                    <Radar size={38} />
                  </div>

                  <h3>

                    {running
                      ? 'Finding opportunities…'
                      : state === 'idle'
                        ? 'Your next opportunity starts here'
                        : items.length
                          ? 'No matches for these filters'
                          : state === 'error'
                            ? 'Research could not finish'
                            : 'No verified results returned'}

                  </h3>

                  <p>

                    {running
                      ? 'Results appear as each agent completes.'
                      : state === 'idle'
                        ? 'Complete your profile and launch a real-time scan. No sample listings or fabricated results.'
                        : items.length
                          ? 'Try adjusting your filters.'
                          : state === 'error'
                            ? 'Check the activity log and API configuration, then retry.'
                            : 'Try another category, broader preferences, Deep research, or a fresh search.'}

                  </p>

                </div>

              )}

            </section>

          </div>

        </div>

        <footer>

          OpportunityX
          <span>·</span>
          Built for the future of career discovery
          <span>·</span>
          Live data, not promises.

        </footer>

      </main>

    </div>

  );

}

function Stat({ icon: Icon, label, value }) {

  return (

    <div className="panel stat">

      <div className="small-icon">
        <Icon size={18} />
      </div>

      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>

    </div>

  );

}

createRoot(
  document.getElementById('root')
).render(<App />);

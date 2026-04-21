/* All DOM rendering. Views are pure functions of state.
   App.js handles state changes and calls UI.render() to repaint. */
const UI = (() => {
  const root = () => document.getElementById('app');
  const esc = Utils.escapeHTML;

  function parseMarkdown(text) {
    if (!text) return '';
    let html = esc(text);
    
    html = html.replace(/```([\s\S]*?)```/g, (m, p1) => '<pre style="background:rgba(0,0,0,0.2);padding:0.75rem;border-radius:4px;overflow-x:auto;margin:0.5rem 0;"><code>' + p1 + '</code></pre>');
    html = html.replace(/^[ \t]*[-*•]\s+(.*)$/gm, '<li style="margin-left:1.5rem;margin-bottom:0.25rem;">$1</li>');
    html = html.replace(/^[ \t]*(\d+\.)\s+(.*)$/gm, '<div style="margin-left:0.5rem;margin-bottom:0.25rem;"><strong>$1</strong> $2</div>');
    
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(?:^|[^\w\\])\*([^\*\n]+?)\*(?!\w)/g, '<em>$1</em>');
    html = html.replace(/`([^`]+?)`/g, '<code style="background:rgba(255,255,255,0.1);padding:0.15rem 0.35rem;border-radius:4px;font-family:monospace;font-size:0.9em;">$1</code>');
    
    html = html.replace(/\n/g, '<br/>');
    html = html.replace(/<\/li><br\/>/g, '</li>');
    html = html.replace(/<\/div><br\/>/g, '</div>');
    html = html.replace(/<\/pre><br\/>/g, '</pre>');
    html = html.replace(/(<br\/>){3,}/g, '<br/><br/>');
    
    return html;
  }

  function toast(msg, type = 'info') {
    const host = document.getElementById('toast-host');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
    setTimeout(() => el.remove(), 3600);
  }

  function modal(html, onMount) {
    const host = document.getElementById('modal-host');
    host.innerHTML = `<div class="modal-backdrop"><div class="modal">${html}</div></div>`;
    host.querySelector('.modal-backdrop').addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-backdrop')) closeModal();
    });
    if (onMount) onMount(host.querySelector('.modal'));
  }
  function closeModal() { document.getElementById('modal-host').innerHTML = ''; }

  /* ========= SPLASH / AUTH ========= */
  function renderSplash(quoteIdx) {
    const auth = DataManager.getAuth();
    const quote = Utils.QUOTES[quoteIdx % Utils.QUOTES.length];
    const [qText, qAuthor] = quote.split(' – ');

    let actions = '';
    if (!auth.isLoggedIn) {
      actions = `
        <div style="margin-top:4rem;display:flex;gap:1rem;justify-content:center;animation:fade-in 1s ease-out 0.5s both;">
          <button class="btn btn-ghost" data-action="auth-modal" data-mode="login" style="font-size:1.1rem;padding:0.75rem 2rem;">Log In</button>
          <button class="btn btn-primary" data-action="auth-modal" data-mode="signup" style="font-size:1.1rem;padding:0.75rem 2rem;">Sign Up with Email</button>
        </div>
      `;
    } else {
      actions = `
        <div style="margin-top:4rem;animation:fade-in 1s ease-out 0.5s both;">
          <div class="loader" style="margin:0 auto;width:30px;height:30px;border:3px solid var(--border-color);border-top-color:var(--accent-primary);border-radius:50%;animation:spin 1s linear infinite;"></div>
        </div>
      `;
    }

    root().innerHTML = `
      <style>
        .splash-container { min-height:80vh; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:2rem; }
        .splash-logo { font-size:4rem; margin-bottom:0.5rem; color:var(--accent-primary); animation:fade-in-down 0.8s ease-out; }
        .splash-title { font-size:3.5rem; font-family:'Outfit', sans-serif; font-weight:800; letter-spacing:-1px; margin:0 0 3rem 0; animation:fade-in-up 0.8s ease-out 0.2s both; }
        .splash-quote { max-width:600px; font-size:1.5rem; line-height:1.6; font-style:italic; color:var(--text-secondary); margin-bottom:1rem; animation:fade-in 1.2s ease-out 0.4s both; }
        .splash-author { font-size:1.1rem; color:var(--text-muted); font-weight:600; text-transform:uppercase; letter-spacing:1px; animation:fade-in 1.2s ease-out 0.4s both; }
        @keyframes fade-in-down { from{opacity:0;transform:translateY(-20px);} to{opacity:1;transform:translateY(0);} }
        @keyframes fade-in-up { from{opacity:0;transform:translateY(20px);} to{opacity:1;transform:translateY(0);} }
        @keyframes fade-in { from{opacity:0;} to{opacity:1;} }
        @keyframes spin { 100% { transform:rotate(360deg); } }
      </style>
      <div class="splash-container">
        <div class="splash-logo">◉</div>
        <h1 class="splash-title">GradFlow</h1>
        <div class="splash-quote">"${esc(qText)}"</div>
        ${qAuthor ? `<div class="splash-author">— ${esc(qAuthor)}</div>` : ''}
        ${actions}
      </div>
    `;
  }

  function authModal(mode) {
    const isLogin = mode === 'login';
    modal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:0.5rem;">${isLogin ? 'Welcome Back' : 'Create Account'}</h2>
        <p class="muted" style="margin-bottom:1.5rem;">${isLogin ? "Log in to access your offline workspaces" : "Sign up to start tracking your Master's degree"}</p>
        <form data-action="confirm-auth" data-mode="${mode}" style="margin:0;">
          <input type="email" id="auth-email" class="input" placeholder="student@university.edu" style="width:100%;font-size:1.1rem;padding:0.75rem;margin-bottom:0.75rem;" autocomplete="email" required autofocus />
          <input type="password" id="auth-password" class="input" placeholder="Password (min 6 chars)" style="width:100%;font-size:1.1rem;padding:0.75rem;margin-bottom:1.5rem;" autocomplete="current-password" required minlength="6" />
          <div style="display:flex;gap:1rem;justify-content:center;">
            <button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>
            <button type="submit" class="btn btn-primary" id="auth-submit-btn">${isLogin ? 'Log In' : 'Sign Up'}</button>
          </div>
        </form>
      </div>
    `);
    setTimeout(() => { document.getElementById('auth-email')?.focus(); }, 100);
  }

  /* ========= PROFILES ========= */
  function addProfileModal() {
    modal(`
      <div style="text-align:center;">
        <h2 style="margin-bottom:1.5rem;">Create Profile</h2>
        <form data-action="confirm-add-profile" style="margin:0;">
          <input type="text" id="new-profile-name" class="input" placeholder="e.g. Master's Student" style="width:100%;text-align:center;font-size:1.25rem;padding:0.75rem;margin-bottom:1.5rem;" autocomplete="off" required />
          <div style="display:flex;gap:1rem;justify-content:center;">
            <button type="button" class="btn btn-ghost" data-action="modal-close">Cancel</button>
            <button type="submit" class="btn btn-primary">Create Profile</button>
          </div>
        </form>
      </div>
    `);
    setTimeout(() => {
      const el = document.getElementById('new-profile-name');
      if (el) el.focus();
    }, 100);
  }

  function renderProfilePicker() {
    const profiles = DataManager.getProfiles();
    
    root().innerHTML = `
      <style>
        .profile-card:hover .profile-avatar { border-color: var(--text-primary) !important; color: var(--text-primary) !important; }
        .profile-avatar { transition: border-color 0.2s, color 0.2s; }
      </style>
      <div style="max-width:800px;margin:15vh auto;text-align:center;">
        <h1 style="font-size:2.5rem;margin-bottom:4rem;font-weight:400;color:var(--text-primary);">Who's studying?</h1>
        <div style="display:flex;justify-content:center;gap:2rem;flex-wrap:wrap;">
          ${profiles.map(p => `
            <div data-action="switch-profile" data-profile-id="${p?.id || ''}" class="profile-card" style="cursor:pointer;width:150px;">
              <div style="width:150px;height:150px;border-radius:1rem;background:var(--bg-elevated);border:2px solid transparent;display:flex;align-items:center;justify-content:center;font-size:4rem;margin-bottom:1rem;" class="profile-avatar">
                ${esc((p?.name || 'U').charAt(0).toUpperCase())}
              </div>
              <div style="font-size:1.25rem;color:var(--text-secondary);">${esc(p?.name || 'Unknown')}</div>
            </div>
          `).join('')}
          <div data-action="add-profile" class="profile-card" style="cursor:pointer;width:150px;">
            <div style="width:150px;height:150px;border-radius:1rem;background:transparent;border:2px dashed var(--border-color);display:flex;align-items:center;justify-content:center;font-size:4rem;color:var(--text-muted);margin-bottom:1rem;" class="profile-avatar">
              +
            </div>
            <div style="font-size:1.25rem;color:var(--text-muted);">Add Profile</div>
          </div>
        </div>
      </div>
    `;
  }

  /* ========= ONBOARDING ========= */
  function renderOnboarding(state) {
    const step = state.onboarding?.step || 1;
    const draft = state.onboarding?.draft || { semester: {}, subjects: [] };
    const html = `
      <div class="card card-elevated" style="max-width:760px;margin:0 auto;">
        <div class="stepper">
          ${[1,2,3].map(n =>
            `<div class="step-dot ${step===n?'active':step>n?'done':''}">${n}</div>`
          ).join('')}
        </div>
        ${step === 1 ? stepSemester(draft) : ''}
        ${step === 2 ? stepSubjects(draft) : ''}
        ${step === 3 ? stepReview(draft) : ''}
      </div>
    `;
    root().innerHTML = html;
  }

  function stepSemester(draft) {
    const s = draft.semester;
    return `
      <h2>Set up your semester</h2>
      <p class="muted">Master's semesters typically run 22 weeks. We'll plan around your dates.</p>
      <div class="stack" style="margin-top:1rem;">
        <div>
          <label>Semester name</label>
          <input id="ob-name" placeholder="e.g. Spring 2026 — Year 1" value="${esc(s.name||'')}" />
        </div>
        <div class="row">
          <div>
            <label>Start date</label>
            <input id="ob-start" type="date" value="${esc(s.startDate||'')}" />
          </div>
          <div>
            <label>End date</label>
            <input id="ob-end" type="date" value="${esc(s.endDate||'')}" />
          </div>
        </div>
        <div>
          <label>Number of subjects</label>
          <select id="ob-count">
            ${[3,4,5,6,7,8].map(n => `<option ${s.subjectCount===n?'selected':''}>${n}</option>`).join('')}
          </select>
        </div>
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <span class="muted">Step 1 of 3</span>
        <button class="btn btn-primary" data-action="ob-next-1">Continue →</button>
      </div>
    `;
  }

  function stepSubjects(draft) {
    const count = draft.semester.subjectCount || 3;
    const subjects = draft.subjects;
    while (subjects.length < count) subjects.push({ name: '', code: '', hoursPerWeek: 6, chapters: [] });
    if (subjects.length > count) subjects.length = count;
    return `
      <h2>Add your subjects</h2>
      <p class="muted">For each subject, add a name. You can upload a syllabus PDF or enter chapters now or later.</p>
      <div class="stack" style="margin-top:1rem;">
        ${subjects.map((sub, i) => `
          <div class="card" style="border-left:4px solid ${Utils.colorForIndex(i)};">
            <div class="row">
              <div>
                <label>Subject ${i+1} name</label>
                <input data-sub-idx="${i}" data-field="name" value="${esc(sub.name)}" placeholder="Machine Learning" />
              </div>
              <div>
                <label>Course code</label>
                <input data-sub-idx="${i}" data-field="code" value="${esc(sub.code)}" placeholder="CS501" />
              </div>
              <div>
                <label>Hours / week</label>
                <input data-sub-idx="${i}" data-field="hoursPerWeek" type="number" min="1" max="40" value="${sub.hoursPerWeek}" />
              </div>
            </div>
            <div style="margin-top:0.75rem;display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <button class="btn btn-sm" data-action="ob-paste-toc" data-sub-idx="${i}">📋 Extract / Paste Chapters</button>
              <span class="muted">${sub.chapters.length} chapter${sub.chapters.length===1?'':'s'}</span>
            </div>
          </div>
        `).join('')}
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost" data-action="ob-back">← Back</button>
        <button class="btn btn-primary" data-action="ob-next-2">Continue →</button>
      </div>
    `;
  }

  function stepReview(draft) {
    const sem = draft.semester;
    const weeks = sem.startDate && sem.endDate
      ? Math.max(1, Math.round(Utils.daysBetween(sem.startDate, sem.endDate) / 7))
      : '?';
    return `
      <h2>Review & create</h2>
      <p class="muted">${esc(sem.name)} · ${Utils.fmtDate(sem.startDate)} → ${Utils.fmtDate(sem.endDate)} · ${weeks} weeks</p>
      <div class="stack" style="margin-top:1rem;">
        ${draft.subjects.map((s, i) => `
          <div class="card" style="border-left:4px solid ${Utils.colorForIndex(i)};">
            <div class="flex-between">
              <div>
                <div style="font-weight:600;">${esc(s.name||'(unnamed)')} ${s.code?`<span class="muted">· ${esc(s.code)}</span>`:''}</div>
                <div class="muted">${s.chapters.length} chapters · ${s.hoursPerWeek}h/week</div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost" data-action="ob-back">← Back</button>
        <button class="btn btn-primary" data-action="ob-finish">Create semester ✓</button>
      </div>
    `;
  }

  /* ========= DASHBOARD ========= */
  function renderDashboard() {
    const sem = DataManager.getCurrentSemester();
    const p = DataManager.getState();
    if (!sem) {
      root().innerHTML = `
        <div style="position:absolute;top:1rem;right:1rem;"><button class="btn btn-ghost btn-sm" data-action="logout-profile">👥 Switch Profile</button></div>
        <div class="empty">
          <div class="empty-icon">🎓</div>
          <h2>Welcome, ${esc(p?.name || 'Student')}!</h2>
          <p>Make your semester workload visible and manageable.</p>
          <button class="btn btn-primary" data-action="go-onboarding">Start a new semester</button>
        </div>
      `;
      return;
    }
    const stats = DataManager.semesterStats(sem);
    const daysLeft = Math.max(0, Utils.daysBetween(Utils.todayISO(), sem.endDate));
    const urgency = Utils.daysUrgency(daysLeft);
    const pColor = Utils.progressColor(stats.pct);
    const subjectCount = Object.keys(sem.subjects).length;
    
    const todaySubjects = Scheduler.getTodaySubjects(sem);
    const heatmapData = Scheduler.getHeatmapData(sem);

    root().innerHTML = `
      <div class="flex-between" style="margin-bottom:1.5rem;">
        <div>
          <h1 style="margin-bottom:0.15rem;">${esc(sem.name)}</h1>
          <div class="muted">${Utils.fmtDate(sem.startDate)} → ${Utils.fmtDate(sem.endDate)} · ${subjectCount} subjects</div>
        </div>
        <div class="profile-dropdown">
          <div class="profile-dropdown-trigger">
            Hey, ${esc(p?.name || 'Student')}! <span style="font-size:0.7em;opacity:0.7;">▼</span>
          </div>
          <div class="profile-dropdown-content">
            <button class="btn btn-ghost btn-sm" style="width:100%;text-align:left;" data-action="logout-profile">👥 Switch Profile</button>
            <button class="btn btn-ghost btn-sm" style="width:100%;text-align:left;" data-action="open-settings">⚙ Settings</button>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:1.5rem;">
        <div class="flex-between" style="margin-bottom:0.75rem;">
          <h3 style="margin:0;">Overall progress</h3>
          <span style="font-size:1.5rem;font-weight:700;">${stats.pct}%</span>
        </div>
        <div class="progress progress-lg">
          <div class="progress-bar ${pColor}" style="width:${stats.pct}%"></div>
        </div>
        <div class="muted" style="margin-top:0.5rem;">
          ${stats.mastered} of ${stats.totalChapters} chapters mastered across ${subjectCount} subjects
        </div>
      </div>

      <div class="grid grid-3" style="margin-bottom:1.5rem;">
        <div class="metric ${urgency}">
          <span class="label">Days remaining</span>
          <span class="value">${daysLeft}</span>
        </div>
        <div class="metric">
          <span class="label">Chapters left</span>
          <span class="value">${stats.totalChapters - stats.mastered}</span>
        </div>
        <div class="metric">
          <span class="label">Hours remaining</span>
          <span class="value">${stats.hoursRemaining}h</span>
        </div>
      </div>

      <div class="grid grid-2">
        <div>
          <h2 style="margin-bottom:0.75rem;font-size:1.1rem;">🗓️ Today's Plan</h2>
          <div class="stack" style="margin-bottom:1.5rem;">
            ${todaySubjects.map(s => `
              <div class="card" style="border-left:4px solid ${s.color};padding:1rem;">
                <h4 style="margin:0 0 0.25rem;">${esc(s.name)}</h4>
                <div class="muted">${Scheduler.SESSION_HOURS} hours block</div>
              </div>
            `).join('') || '<p class="muted">No subjects automatically scheduled for today. Enjoy your day off!</p>'}
          </div>
        </div>
        <div>
          <h2 style="margin-bottom:0.75rem;font-size:1.1rem;">🔥 Activity Heatmap</h2>
          <div class="card" style="margin-bottom:1.5rem;padding:1rem;">
            ${renderHeatmap(heatmapData)}
            <div class="muted" style="margin-top:0.75rem;font-size:0.75rem;text-align:right;">Last 60 Days</div>
          </div>
        </div>
      </div>

      <h2 style="margin-bottom:0.75rem;font-size:1.1rem;">📚 Subjects</h2>
      <div class="grid grid-2">
        ${Object.values(sem.subjects).map((s) => subjectCard(s)).join('') || '<p class="muted">No subjects yet.</p>'}
      </div>
    `;
  }

  function renderHeatmap(data) {
    const today = new Date();
    today.setHours(0,0,0,0);
    const squares = [];
    for(let i=59; i>=0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().slice(0, 10);
      const count = data[ds] || 0;
      let intensity = 'level-0';
      if (count > 0) intensity = 'level-1';
      if (count >= 3) intensity = 'level-2';
      if (count >= 5) intensity = 'level-3';
      squares.push(`<div class="heatmap-square ${intensity}" title="${ds}: ${count} activities"></div>`);
    }
    return `
      <div style="display:flex;flex-wrap:wrap;gap:4px;">
        ${squares.join('')}
      </div>
    `;
  }


  /* ========= SUBJECT DETAIL VIEW ========= */
  function renderSubjectDetail(subjectId, tab = 'chapters') {
    const sem = DataManager.getCurrentSemester();
    const s = sem?.subjects[subjectId];
    if (!s) { renderDashboard(); return; }
    const chapters = Object.values(s.chapters);
    const st = DataManager.subjectStats(s);
    const pColor = Utils.progressColor(st.pct);

    root().innerHTML = `
      <button class="btn btn-ghost btn-sm" data-action="back-dashboard" style="margin-bottom:1rem;">← Dashboard</button>
      <div class="card" style="border-left:4px solid ${s.color};margin-bottom:1.5rem;">
        <div class="flex-between">
          <div>
            <h1 style="margin:0 0 0.25rem;">${esc(s.name)}</h1>
            <div class="muted">${esc(s.code||'')} · ${s.hoursPerWeek}h/week · ${chapters.length} chapter${chapters.length===1?'':'s'}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:1.75rem;font-weight:700;">${st.pct}%</div>
            <div class="muted">${st.mastered}/${st.total} mastered</div>
          </div>
        </div>
        <div class="progress progress-lg" style="margin-top:0.75rem;">
          <div class="progress-bar ${pColor}" style="width:${st.pct}%"></div>
        </div>
      </div>

      <div class="tabs" style="display:flex;gap:1.5rem;margin-bottom:1.5rem;border-bottom:1px solid var(--border-color);">
        <button class="nav-btn ${tab === 'chapters' ? 'active' : ''}" data-action="switch-tab" data-tab="chapters" data-subject-id="${s.id}" style="border-radius:0;padding-bottom:0.75rem;margin-bottom:-1px;${tab === 'chapters' ? 'border-bottom:2px solid var(--accent-primary);' : ''}">Chapters</button>
        <button class="nav-btn ${tab === 'companion' ? 'active' : ''}" data-action="switch-tab" data-tab="companion" data-subject-id="${s.id}" style="border-radius:0;padding-bottom:0.75rem;margin-bottom:-1px;${tab === 'companion' ? 'border-bottom:2px solid var(--accent-primary);' : ''}">✨ AI Companion</button>
        <button class="nav-btn ${tab === 'materials' ? 'active' : ''}" data-action="switch-tab" data-tab="materials" data-subject-id="${s.id}" style="border-radius:0;padding-bottom:0.75rem;margin-bottom:-1px;${tab === 'materials' ? 'border-bottom:2px solid var(--accent-primary);' : ''}">📁 Materials</button>
      </div>

      ${tab === 'chapters' ? `
        <div class="flex-between" style="margin-bottom:0.75rem;">
          <h2 style="margin:0;">Chapters</h2>
          <div style="display:flex;gap:0.5rem;align-items:center;">
            <button class="btn btn-ghost btn-sm" id="bulk-delete-btn" data-action="bulk-delete" data-subject-id="${s.id}" style="color:var(--accent-danger);" disabled>🗑️ Delete Selected</button>
            <button class="btn btn-sm" data-action="add-chapter-manual" data-subject-id="${s.id}">+ Add chapter</button>
            <button class="btn btn-sm" data-action="add-chapter-toc" data-subject-id="${s.id}">📋 Paste or Extract PDF TOC</button>
          </div>
        </div>
        ${chapters.length ? chapters.map(c => chapterRow(s.id, c)).join('') :
          '<div class="empty"><div class="empty-icon">📚</div><p>No chapters yet. Upload a syllabus PDF or paste a table of contents to get started.</p></div>'}
      ` : tab === 'companion' ? `
        <div class="chat-container" style="display:flex;flex-direction:column;height:calc(100vh - 200px);max-height:600px;">
          <div class="chat-history" id="chat-scroller" style="flex:1;overflow-y:auto;padding-right:0.5rem;display:flex;flex-direction:column;gap:1.5rem;margin-bottom:1.5rem;">
             ${(s.chatHistory || []).map(msg => `
               <div class="chat-bubble ${msg.role === 'user' ? 'chat-user' : 'chat-model'}" style="position:relative;">
                 ${msg.image ? `<img src="data:image/jpeg;base64,${msg.image}" style="max-height:160px;border-radius:4px;display:block;margin-bottom:0.75rem;border:1px solid var(--border-color);" />` : ''}
                 ${parseMarkdown(msg.text)}
               </div>
             `).join('')}
             ${!(s.chatHistory?.length) ? `<div class="muted" style="text-align:center;padding:3rem 1rem;"><h3>Need some guidance?</h3><p>Ask Gemini to explain concepts, plan sessions, or upload a syllabus diagram screenshot!</p></div>` : ''}
          </div>
          <form class="chat-input-row" data-action="chat-send" data-subject-id="${s.id}" style="display:flex;gap:0.75rem;align-items:flex-end;position:relative;">
            <div style="flex:1;background:var(--bg-tertiary);border:1px solid var(--border-color);border-radius:var(--radius-sm);overflow:hidden;position:relative;display:flex;flex-direction:column;">
               <div id="chat-img-preview" style="display:none;padding:0.75rem 0.75rem 0 0.75rem;position:relative;">
                 <img id="chat-preview-img" style="height:60px;border-radius:4px;border:1px solid rgba(255,255,255,0.1);" />
                 <button type="button" id="chat-img-clear" class="btn btn-ghost btn-sm" style="position:absolute;top:0.75rem;left:0.75rem;background:rgba(0,0,0,0.5);color:white;padding:0.1rem 0.3rem;line-height:1;">✕</button>
               </div>
               <div style="display:flex;align-items:center;">
                 <label class="btn btn-ghost" style="padding:0.75rem;cursor:pointer;margin:0;border-radius:0;border-right:1px solid rgba(255,255,255,0.05);" title="Attach Image or PDF">
                   📎 <input type="file" id="chat-attach" accept="image/*,application/pdf" style="display:none;" />
                 </label>
                 <input type="text" id="chat-input" placeholder="Ask your companion..." style="flex:1;background:transparent;border:none;padding:0.75rem;" autocomplete="off" required />
               </div>
            </div>
            <button type="submit" class="btn btn-primary" id="chat-btn" style="height:46px;">Send</button>
          </form>
        </div>
      ` : `
        <div class="flex-between" style="margin-bottom:1rem;">
          <h2 style="margin:0;">Files & Materials</h2>
        </div>
        ${!(s.files && s.files.length) ? `
          <div class="empty">
            <div class="empty-icon">📁</div>
            <p>No materials uploaded yet. Files attached in chat or TOC extraction appear here.</p>
          </div>
        ` : `
          <div class="grid grid-3">
            ${s.files.map(f => `
              <div class="card" style="padding:1.25rem;">
                <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:0.25rem;" title="${esc(f.name)}">📄 ${esc(f.name)}</div>
                <div class="muted" style="font-size:0.8rem;margin-bottom:1rem;">${Utils.fmtDate(f.date)}</div>
                <a href="${esc(f.url)}" target="_blank" class="btn btn-ghost btn-sm" style="width:100%;justify-content:center;">Open File in Browser</a>
              </div>
            `).join('')}
          </div>
        `}
      `}
    `;

    if (tab === 'companion') {
       const scroller = document.getElementById('chat-scroller');
       if (scroller) scroller.scrollTop = scroller.scrollHeight;
       const inp = document.getElementById('chat-input');
       if (inp) inp.focus();
    }
  }

  function chapterRow(subjectId, c) {
    const subs = Object.values(c.subChapters || {});
    return `
      <div class="card" style="margin-bottom:1.5rem;padding:1.25rem;">
        <div class="flex-between" style="margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--border-color);">
          <div style="display:flex;align-items:center;gap:1.15rem;">
            <input type="checkbox" class="ch-select custom-checkbox" data-chapter-id="${c.id}" />
            <div>
              <h3 style="margin:0;">${esc(c.number)}. ${esc(c.name)}</h3>
              <div class="muted" style="margin-top:0.2rem;">${c.estimatedHours||0}h block</div>
            </div>
          </div>
          <div style="display:flex;gap:0.5rem;align-items:center;">
            <button class="btn btn-ghost btn-sm" data-action="add-subchapter-manual" data-subject-id="${subjectId}" data-chapter-id="${c.id}">+ Sub-chapter</button>
            <button class="btn btn-ghost btn-sm" data-action="remove-chapter" data-subject-id="${subjectId}" data-chapter-id="${c.id}" title="Remove">🗑️</button>
          </div>
        </div>
        <div class="stack" style="gap:0.75rem;">
          ${subs.length ? subs.map(sc => subChapterRow(subjectId, c.id, sc)).join('') : '<div class="muted" style="padding-left:0.5rem;">No sub-chapters yet.</div>'}
        </div>
      </div>
    `;
  }

  function subChapterRow(subjectId, chapterId, sc) {
    const statusMap = {
      not_started: ['⚪', 'Not started', ''],
      studied: ['🔵', 'Studied', 'amber'],
      revised: ['🟠', 'Revised', 'amber'],
      mastered: ['✅', 'Mastered', 'green'],
    };
    const [icon, label, badge] = statusMap[sc.status] || statusMap.not_started;
    return `
      <div class="chapter-row" style="background:var(--bg-tertiary);margin:0;padding:0.75rem 1rem;border-left:3px solid var(--border-color);">
        <div style="display:flex;align-items:center;gap:1.15rem;flex:1;min-width:0;">
          <input type="checkbox" class="ch-select custom-checkbox" data-chapter-id="${chapterId}" data-sub-id="${sc.id}" style="margin:0;" />
          <div style="display:flex;align-items:center;gap:0.75rem;min-width:0;">
            <span style="font-size:1.1rem;flex-shrink:0;">${icon}</span>
            <div class="ch-name" style="font-size:0.95rem;font-weight:600;">${esc(sc.name)}</div>
            ${badge ? `<span class="badge ${badge}">${label}</span>` : ''}
          </div>
        </div>
        <select data-action="ch-status" data-subject-id="${subjectId}" data-chapter-id="${chapterId}" data-sub-id="${sc.id}" style="width:auto;min-width:140px;margin-left:1rem;">
          <option value="not_started" ${sc.status==='not_started'?'selected':''}>Not started</option>
          <option value="studied" ${sc.status==='studied'?'selected':''}>Studied</option>
          <option value="revised" ${sc.status==='revised'?'selected':''}>Revised</option>
          <option value="mastered" ${sc.status==='mastered'?'selected':''}>Mastered</option>
        </select>
        <button class="btn btn-ghost btn-sm" style="margin-left:0.5rem;" data-action="remove-subchapter" data-subject-id="${subjectId}" data-chapter-id="${chapterId}" data-sub-id="${sc.id}" title="Remove sub-chapter">🗑️</button>
      </div>
    `;
  }

  function addChapterModal(subjectId) {
    modal(`
      <h2>Add structural chapter</h2>
      <div class="stack">
        <div><label>Chapter number</label><input id="ch-num" placeholder="1" /></div>
        <div><label>Chapter name</label><input id="ch-name" placeholder="Introduction to ML" /></div>
        <div class="row">
          <div><label>Estimated hours</label><input id="ch-hours" type="number" min="1" value="4" /></div>
          <div><label>Priority</label>
            <select id="ch-pri"><option>high</option><option selected>medium</option><option>low</option></select>
          </div>
        </div>
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" data-action="ch-create" data-subject-id="${subjectId}">Add Chapter</button>
      </div>
    `);
  }

  function addSubChapterModal(subjectId, chapterId) {
    modal(`
      <h2>Add sub-chapters</h2>
      <p class="muted">Enter one sub-chapter per line to add multiple in one go.</p>
      <div class="stack" style="margin-top:1rem;">
        <textarea id="subch-names" rows="6" placeholder="1.1 Linear Regression&#10;1.2 Logistic Regression" style="width:100%;padding:0.75rem;border-radius:var(--radius-sm);border:1px solid var(--border-color);background:var(--bg-tertiary);color:var(--text-primary);font-family:inherit;font-size:0.95rem;" autofocus></textarea>
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost btn-sm" data-action="toc-upload-pdf" data-subject-id="${subjectId}" data-chapter-id="${chapterId}">📄 Extract from PDF</button>
        <div style="display:flex;gap:0.5rem;">
          <button class="btn btn-ghost" data-action="modal-close">Cancel</button>
          <button class="btn btn-primary" data-action="subch-create" data-subject-id="${subjectId}" data-chapter-id="${chapterId}">Add</button>
        </div>
      </div>
    `);
  }

  function subjectCard(s) {
    const st = DataManager.subjectStats(s);
    const pColor = Utils.progressColor(st.pct);
    const status = st.pct >= 70 ? ['green','🟢 Ahead'] : st.pct >= 30 ? ['amber','🟡 On Track'] : ['red','🔴 Behind'];
    return `
      <div class="card subject-card" data-action="open-subject" data-subject-id="${s.id}" style="--subject-color:${s.color};cursor:pointer;">
        <div class="subject-head">
          <div>
            <h3 style="margin:0;">${esc(s.name)}</h3>
            <div class="subject-meta">${esc(s.code||'')} · ${s.hoursPerWeek}h/week</div>
          </div>
          <span class="badge ${status[0]}">${status[1]}</span>
        </div>
        <div class="pct">${st.pct}%</div>
        <div class="progress" style="margin:0.5rem 0 0.75rem;">
          <div class="progress-bar ${pColor}" style="width:${st.pct}%"></div>
        </div>
        <div class="muted">${st.mastered} / ${st.total} chapters mastered</div>
      </div>
    `;
  }

  /* ========= SETTINGS MODAL ========= */
  function settingsModal() {
    const s = DataManager.getSettings();
    modal(`
      <h2>Settings</h2>
      <div class="stack">
        <div>
          <label>Gemini API key (optional — used for direct PDF analysis)</label>
          <input id="set-key" type="password" placeholder="AIza..." value="${esc(s.apiKey||'')}" />
          <p class="muted" style="margin-top:0.35rem;">Get a free key at aistudio.google.com/app/apikey. Stored locally only.</p>
        </div>
        <div>
          <label>Theme</label>
          <select id="set-theme">
            <option value="dark" ${s.theme==='dark'?'selected':''}>Dark</option>
            <option value="light" ${s.theme==='light'?'selected':''}>Light</option>
          </select>
        </div>
      </div>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost" data-action="modal-close">Cancel</button>
        <button class="btn btn-primary" data-action="settings-save">Save</button>
      </div>
      <div style="text-align:center;margin-top:1.5rem;padding-top:1rem;border-top:1px solid var(--border-color);">
        <button class="btn btn-sm btn-ghost" data-action="auth-logout" style="color:var(--accent-danger);">Log out of App</button>
      </div>
    `);
  }

  function pasteTOCModal(subIdx, subjectId, chapterId) {
    modal(`
      <h2>${chapterId ? 'Extract Sub-chapters' : 'Chapter Generation'}</h2>
      <p class="muted">Paste your syllabus TOC below, or upload a PDF to extract headers automatically.</p>
      <textarea id="toc-text" rows="10" placeholder="Chapter 1: Introduction&#10;Chapter 2: Linear Models&#10;..."></textarea>
      <hr class="divider" />
      <div class="flex-between">
        <button class="btn btn-ghost btn-sm" data-action="toc-upload-pdf" ${subIdx != null ? `data-sub-idx="${subIdx}"` : ''} ${subjectId ? `data-subject-id="${subjectId}"` : ''} ${chapterId ? `data-chapter-id="${chapterId}"` : ''}>📄 Extract from PDF</button>
        <div style="display:flex;gap:0.5rem;">
          <button class="btn btn-ghost" data-action="modal-close">Cancel</button>
          <button class="btn btn-primary" data-action="toc-parse" ${subIdx != null ? `data-sub-idx="${subIdx}"` : ''} ${subjectId ? `data-subject-id="${subjectId}"` : ''} ${chapterId ? `data-chapter-id="${chapterId}"` : ''}>Apply</button>
        </div>
      </div>
    `);
  }

  function setActiveNav(view) {
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === view);
    });
  }

  return {
    renderSplash, renderProfilePicker, renderOnboarding, renderDashboard, renderSubjectDetail,
    settingsModal, pasteTOCModal, addChapterModal, addSubChapterModal, addProfileModal, authModal,
    toast, modal, closeModal, setActiveNav,
  };
})();

/* App controller — wires UI events to DataManager + UI rendering. */
(() => {
  const appState = {
    view: 'dashboard',
    onboarding: null,
  };

  function applyTheme() {
    const theme = DataManager.getSettings().theme || 'dark';
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☾' : '☀';
  }

  function go(view) {
    if (!DataManager.getAuth().isLoggedIn && view !== 'splash') {
      go('splash');
      return;
    }

    if (view === 'splash') {
      appState.view = 'splash';
      const quoteIdx = Math.floor(Math.random() * 1000);
      document.querySelector('.app-header').style.display = 'none';
      UI.renderSplash(quoteIdx);
      
      if (DataManager.getAuth().isLoggedIn) {
        setTimeout(() => {
          if (!DataManager.getActiveProfileId()) go('profiles');
          else go(DataManager.getCurrentSemester() ? 'dashboard' : 'onboarding');
        }, 2200);
      }
      return;
    }

    document.querySelector('.app-header').style.display = 'block';

    if (view === 'profiles' || !DataManager.getActiveProfileId()) {
      appState.view = 'profiles';
      UI.renderProfilePicker();
      UI.setActiveNav('');
      return;
    }

    appState.view = view;
    UI.setActiveNav(view);
    if (view === 'dashboard') {
      UI.renderDashboard();
    }
    if (view === 'onboarding') {
      if (!appState.onboarding) {
        appState.onboarding = {
          step: 1,
          draft: {
            semester: { name: '', startDate: '', endDate: '', subjectCount: 3 },
            subjects: [],
          },
        };
      }
      UI.renderOnboarding(appState);
    }
  }

  /* ===== Onboarding handlers ===== */
  function readSemesterStep() {
    const d = appState.onboarding.draft.semester;
    d.name = document.getElementById('ob-name').value.trim();
    d.startDate = document.getElementById('ob-start').value;
    d.endDate = document.getElementById('ob-end').value;
    d.subjectCount = parseInt(document.getElementById('ob-count').value, 10);
  }

  function readSubjectsStep() {
    const subs = appState.onboarding.draft.subjects;
    document.querySelectorAll('[data-sub-idx][data-field]').forEach((el) => {
      const i = +el.dataset.subIdx;
      const f = el.dataset.field;
      if (!subs[i]) return;
      subs[i][f] = f === 'hoursPerWeek' ? Number(el.value) : el.value;
    });
  }

  function validateSemester(d) {
    if (!d.name) return 'Please name your semester.';
    if (!d.startDate || !d.endDate) return 'Please pick start and end dates.';
    if (new Date(d.endDate) <= new Date(d.startDate)) return 'End date must be after start date.';
    return null;
  }

  function finishOnboarding() {
    readSubjectsStep();
    const d = appState.onboarding.draft;
    const sem = DataManager.createSemester(d.semester);
    d.subjects.forEach((s, i) => {
      if (!s.name) s.name = `Subject ${i + 1}`;
      DataManager.addSubject(sem.id, { ...s, color: Utils.colorForIndex(i) });
    });
    appState.onboarding = null;
    UI.toast('Semester created!', 'success');
    go('dashboard');
  }

  /* ===== Add chapters to an existing subject ===== */
  function addChaptersToSubject(subjectId, chapters) {
    if (!chapters?.length) { UI.toast('No chapters to add', 'warn'); return; }
    const sem = DataManager.getCurrentSemester();
    const subject = sem.subjects[subjectId];
    chapters.forEach((ch, i) => {
      const cid = Utils.uid('ch');
      subject.chapters[cid] = {
        id: cid,
        number: ch.number || String(Object.keys(subject.chapters).length + i + 1),
        name: ch.name,
        estimatedHours: ch.estimatedHours ?? 4,
        prerequisites: ch.prerequisites || [],
        topics: ch.topics || [],
        priority: ch.priority || 'medium',
        subChapters: {},
      };
      
      // If the incoming chapter mapping has a subChapters array (from Gemini), import them:
      if (ch.subChapters && Array.isArray(ch.subChapters)) {
        ch.subChapters.forEach(sc => {
          const scid = Utils.uid('subch');
          subject.chapters[cid].subChapters[scid] = {
            id: scid,
            name: sc.name,
            status: 'not_started',
            firstStudyDate: null, revision1Date: null, revision2Date: null,
            studyLog: [],
          };
        });
      }
    });
    DataManager.updateSettings({}); // trigger save via no-op
    // Force a save by writing state directly:
    localStorage.setItem('gradflow_state_v1', JSON.stringify(DataManager.getState()));
    UI.toast(`Added ${chapters.length} chapters`, 'success');
    UI.renderSubjectDetail(subjectId);
  }

  /* ===== Global click delegation ===== */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action], [data-view]');
    if (!t) return;

    if (t.dataset.view) { go(t.dataset.view); return; }

    const action = t.dataset.action;
    const subIdx = t.dataset.subIdx ? +t.dataset.subIdx : null;

    switch (action) {
      case 'switch-profile': {
        DataManager.setActiveProfile(t.dataset.profileId);
        applyTheme();
        go(DataManager.getCurrentSemester() ? 'dashboard' : 'onboarding');
        break;
      }
      case 'add-profile': {
        UI.addProfileModal();
        break;
      }
      case 'logout-profile': {
        DataManager.logoutProfile();
        applyTheme();
        go('profiles');
        break;
      }
      case 'auth-modal': {
        UI.authModal(t.dataset.mode);
        break;
      }
      case 'auth-logout': {
        DataManager.logoutAuth().then(() => {
          UI.closeModal();
          go('splash');
        });
        break;
      }
      case 'go-onboarding': go('onboarding'); break;
      case 'open-settings': UI.settingsModal(); break;
      case 'modal-close': UI.closeModal(); break;
      case 'settings-save': {
        DataManager.updateSettings({
          apiKey: document.getElementById('set-key').value.trim(),
          theme: document.getElementById('set-theme').value,
        });
        applyTheme();
        UI.closeModal();
        UI.toast('Settings saved', 'success');
        break;
      }
      case 'ob-next-1': {
        readSemesterStep();
        const err = validateSemester(appState.onboarding.draft.semester);
        if (err) return UI.toast(err, 'error');
        appState.onboarding.step = 2;
        UI.renderOnboarding(appState);
        break;
      }
      case 'ob-next-2': {
        readSubjectsStep();
        appState.onboarding.step = 3;
        UI.renderOnboarding(appState);
        break;
      }
      case 'ob-back': {
        if (appState.onboarding.step === 2) readSubjectsStep();
        appState.onboarding.step = Math.max(1, appState.onboarding.step - 1);
        UI.renderOnboarding(appState);
        break;
      }
      case 'ob-finish': finishOnboarding(); break;
      case 'ob-paste-toc': UI.pasteTOCModal(subIdx); break;
      case 'toc-upload-pdf': {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'application/pdf';
        inp.onchange = async () => {
          const file = inp.files?.[0];
          if (!file) return;
          UI.toast('Analyzing PDF…');
          try {
            let cloudUrl = null;
            if (DataManager.getAuth().isLoggedIn) {
              try {
                UI.toast('Saving to Cloud Materials...');
                cloudUrl = await DataManager.uploadFile(file, 'toc');
              } catch(e) { console.error("Cloud upload failed", e); }
            }
            const metadata = await PdfExtractor.extractMetadata(file);
            const text = await PdfExtractor.extractText(file);
            const frontMatter = text.substring(0, 4000);
            
            let chapters = [];
            try { 
              const ai = await GeminiAPI.extractChapters(metadata, frontMatter);
              chapters = ai?.chapters || []; 
            } catch (err) {
              console.error("[ai] failed:", err);
              UI.toast(`Server Error: Vercel might need a restart to load new .env keys!`, 'error');
            }
            if (!chapters.length) chapters = PdfExtractor.parseTOC(text);
            if (!chapters.length) return UI.toast('No chapters found.', 'error');
            
            const targetSubject = t.dataset.subjectId;
            const targetChapter = t.dataset.chapterId;
            
            const sem = DataManager.getCurrentSemester();
            if (targetSubject && cloudUrl) {
              DataManager.addSubjectFile(sem.id, targetSubject, { name: file.name, url: cloudUrl, date: new Date().toISOString() });
            }
            
            if (targetSubject && targetChapter) {
              chapters.forEach(ch => {
                DataManager.addSubChapter(sem.id, targetSubject, targetChapter, { name: ch.name });
              });
              UI.closeModal();
              UI.renderSubjectDetail(targetSubject);
              UI.toast(`Extracted ${chapters.length} sub-chapters`, 'success');
            } else if (targetSubject) {
              UI.closeModal();
              addChaptersToSubject(targetSubject, chapters);
            } else {
              readSubjectsStep();
              appState.onboarding.draft.subjects[subIdx].chapters = chapters;
              UI.closeModal();
              UI.renderOnboarding(appState);
              UI.toast(`Mapped ${chapters.length} chapters from PDF`, 'success');
            }
          } catch (e) {
            UI.toast(`Error: ${e.message}`, 'error');
          }
        };
        inp.click();
        break;
      }
      case 'toc-parse': {
        const text = document.getElementById('toc-text').value;
        const chapters = PdfExtractor.parseTOC(text);
        if (!chapters.length) return UI.toast('No chapters detected. Try a different format.', 'warn');
        const targetSubject = t.dataset.subjectId;
        const targetChapter = t.dataset.chapterId;
        
        if (targetSubject && targetChapter) {
          const sem = DataManager.getCurrentSemester();
          chapters.forEach(ch => {
            DataManager.addSubChapter(sem.id, targetSubject, targetChapter, { name: ch.name });
          });
          UI.closeModal();
          UI.renderSubjectDetail(targetSubject);
          UI.toast(`Extracted ${chapters.length} sub-chapters`, 'success');
        } else if (targetSubject) {
          UI.closeModal();
          addChaptersToSubject(targetSubject, chapters);
        } else {
          readSubjectsStep();
          appState.onboarding.draft.subjects[subIdx].chapters = chapters;
          UI.closeModal();
          UI.renderOnboarding(appState);
          UI.toast(`Parsed ${chapters.length} chapters`, 'success');
        }
        break;
      }
      case 'open-subject': {
        UI.renderSubjectDetail(t.dataset.subjectId);
        break;
      }
      case 'switch-tab': {
        UI.renderSubjectDetail(t.dataset.subjectId, t.dataset.tab);
        break;
      }
      case 'back-dashboard': go('dashboard'); break;
      case 'add-chapter-manual': UI.addChapterModal(t.dataset.subjectId); break;
      case 'add-subchapter-manual': UI.addSubChapterModal(t.dataset.subjectId, t.dataset.chapterId); break;
      case 'add-subchapter-toc': UI.pasteTOCModal(null, t.dataset.subjectId, t.dataset.chapterId); break;
      case 'add-chapter-toc': {
        UI.pasteTOCModal(null, t.dataset.subjectId);
        break;
      }
      case 'ch-create': {
        const sid = t.dataset.subjectId;
        const ch = {
          number: document.getElementById('ch-num').value || '',
          name: document.getElementById('ch-name').value.trim(),
          estimatedHours: Number(document.getElementById('ch-hours').value) || 4,
          priority: document.getElementById('ch-pri').value,
          subChapters: [],
        };
        if (!ch.name) return UI.toast('Chapter name is required', 'error');
        UI.closeModal();
        addChaptersToSubject(sid, [ch]);
        break;
      }
      case 'subch-create': {
        const sid = t.dataset.subjectId;
        const cid = t.dataset.chapterId;
        const text = document.getElementById('subch-names').value;
        const names = text.split(/\r?\n/).map(n => n.trim().replace(/^[-*•]\s+/, '')).filter(Boolean);
        if (!names.length) return UI.toast('Please enter at least one name', 'error');
        
        const sem = DataManager.getCurrentSemester();
        names.forEach(nm => {
          DataManager.addSubChapter(sem.id, sid, cid, { name: nm });
        });
        
        UI.closeModal();
        UI.renderSubjectDetail(sid);
        UI.toast(`Added ${names.length} sub-chapter(s)`, 'success');
        break;
      }
      case 'remove-chapter': {
        const sid = t.dataset.subjectId;
        const cid = t.dataset.chapterId;
        if (confirm('Are you sure you want to remove this chapter?')) {
          const sem = DataManager.getCurrentSemester();
          if (sem) {
            DataManager.removeChapter(sem.id, sid, cid);
            UI.renderSubjectDetail(sid);
            UI.toast('Chapter removed', 'success');
          }
        }
        break;
      }
      case 'remove-subchapter': {
        const sid = t.dataset.subjectId;
        const cid = t.dataset.chapterId;
        const subId = t.dataset.subId;
        const sem = DataManager.getCurrentSemester();
        if (sem) {
          DataManager.removeSubChapter(sem.id, sid, cid, subId);
          UI.renderSubjectDetail(sid);
          UI.toast('Sub-chapter removed', 'success');
        }
        break;
      }
      case 'bulk-delete': {
        const sid = t.dataset.subjectId;
        const checked = document.querySelectorAll('.ch-select:checked');
        if (!checked.length) return;
        if (confirm(`Delete ${checked.length} selected item(s)?`)) {
          const sem = DataManager.getCurrentSemester();
          checked.forEach(box => {
            if (box.dataset.subId) {
              DataManager.removeSubChapter(sem.id, sid, box.dataset.chapterId, box.dataset.subId);
            } else {
              DataManager.removeChapter(sem.id, sid, box.dataset.chapterId);
            }
          });
          UI.renderSubjectDetail(sid);
          UI.toast('Items deleted', 'success');
        }
        break;
      }
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.classList.contains('ch-select')) {
      const anyChecked = document.querySelectorAll('.ch-select:checked').length > 0;
      const btn = document.getElementById('bulk-delete-btn');
      if (btn) btn.disabled = !anyChecked;
      return;
    }

    const t = e.target.closest('[data-action="ch-status"]');
    if (!t) return;
    const sem = DataManager.getCurrentSemester();
    DataManager.updateSubChapterStatus(sem.id, t.dataset.subjectId, t.dataset.chapterId, t.dataset.subId, t.value);
    // Determine current tab to maintain view context
    const switchTabBtn = document.querySelector('.nav-btn.active[data-tab]');
    const curTab = switchTabBtn ? switchTabBtn.dataset.tab : 'chapters';
    UI.renderSubjectDetail(t.dataset.subjectId, curTab);
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    
    if (form.dataset.action === 'confirm-auth') {
      e.preventDefault();
      const email = document.getElementById('auth-email').value.trim();
      const pwd = document.getElementById('auth-password').value;
      const mode = form.dataset.mode;
      const btn = document.getElementById('auth-submit-btn');
      
      if (!email || !pwd) return;
      
      btn.disabled = true;
      btn.textContent = 'Please wait...';
      try {
        await DataManager.loginSupabase(email, pwd, mode === 'signup');
        UI.closeModal();
        if (!DataManager.getActiveProfileId()) go('profiles');
        else go(DataManager.getCurrentSemester() ? 'dashboard' : 'onboarding');
      } catch (err) {
        UI.toast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = mode === 'signup' ? 'Sign Up' : 'Log In';
      }
      return;
    }

    if (form.dataset.action === 'confirm-add-profile') {
      e.preventDefault();
      const inp = document.getElementById('new-profile-name');
      if (inp && inp.value.trim()) {
        const p = DataManager.createProfile(inp.value.trim());
        DataManager.setActiveProfile(p.id);
        applyTheme();
        UI.closeModal();
        go('onboarding');
      }
      return;
    }

    if (form.dataset.action === 'chat-send') {
      e.preventDefault();
      const sid = form.dataset.subjectId;
      const inp = document.getElementById('chat-input');
      const btn = document.getElementById('chat-btn');
      const attachInp = document.getElementById('chat-attach');
      const b64 = attachInp ? attachInp.dataset.b64 : null;
      const pdfText = attachInp ? attachInp.dataset.pdfText : null;
      const attachedFile = (attachInp && attachInp.files && attachInp.files.length) ? attachInp.files[0] : null;
      const text = inp.value.trim();
      
      let finalMessage = text;
      if (pdfText) {
        finalMessage += `\n\n[Attached PDF Document Text]\n${pdfText.substring(0, 50000)}`;
      }
      
      if (!finalMessage && !b64) return;
      
      inp.value = '';
      if (attachInp) { attachInp.value = ''; delete attachInp.dataset.b64; delete attachInp.dataset.pdfText; }
      inp.disabled = true;
      btn.disabled = true;
      btn.textContent = '...';
      
      const sem = DataManager.getCurrentSemester();
      const subject = sem.subjects[sid];
      
      if (attachedFile && DataManager.getAuth().isLoggedIn) {
        DataManager.uploadFile(attachedFile, 'chat').then(url => {
          DataManager.addSubjectFile(sem.id, sid, { name: attachedFile.name, url, date: new Date().toISOString() });
        }).catch(err => console.error("Async chat upload failed:", err));
      }
      
      const context = {
        name: subject.name,
        code: subject.code,
        chapters: Object.values(subject.chapters)
      };
      
      DataManager.addChatMessage(sem.id, sid, 'user', pdfText ? `[PDF Attached] ${text}` : text, b64);
      UI.renderSubjectDetail(sid, 'companion');
      
      const scroller = document.getElementById('chat-scroller');
      if (scroller) {
        scroller.insertAdjacentHTML('beforeend', `<div class="chat-bubble chat-model" style="opacity:0.5;">Typing...</div>`);
        scroller.scrollTop = scroller.scrollHeight;
      }
      
      const newInp = document.getElementById('chat-input');
      const newBtn = document.getElementById('chat-btn');
      if (newInp) newInp.disabled = true;
      if (newBtn) newBtn.disabled = true;
      
      try {
        const reply = await GeminiAPI.askCompanion(context, subject.chatHistory.slice(0, -1), finalMessage, b64);
        DataManager.addChatMessage(sem.id, sid, 'model', reply);
      } catch (err) {
        DataManager.addChatMessage(sem.id, sid, 'model', `[Error: ${err.message}]`);
      }
      
      UI.renderSubjectDetail(sid, 'companion');
    }
  });

  document.addEventListener('change', async (e) => {
    if (e.target.dataset.action === 'upload-material') {
      const file = e.target.files[0];
      if (!file) return;
      const sid = e.target.dataset.subjectId;
      try {
        UI.toast('Uploading file to cloud...');
        const url = await DataManager.uploadFile(file, 'material');
        const sem = DataManager.getCurrentSemester();
        DataManager.addSubjectFile(sem.id, sid, { name: file.name, url, date: new Date().toISOString() });
        UI.renderSubjectDetail(sid, 'materials');
        UI.toast('File saved!', 'success');
      } catch (err) {
        UI.toast('Upload failed: ' + err.message, 'error');
      }
      return;
    }

    if (e.target.id === 'chat-attach') {
      const file = e.target.files[0];
      if (!file) return;
      
      if (file.type === 'application/pdf') {
        try {
          UI.toast('Extracting PDF text...');
          const text = await PdfExtractor.extractText(file);
          e.target.dataset.pdfText = text;
          const previewBlock = document.getElementById('chat-img-preview');
          const previewImg = document.getElementById('chat-preview-img');
          if (previewImg) previewImg.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>';
          if (previewBlock) previewBlock.style.display = 'block';
          UI.toast('PDF ready!', 'success');
        } catch(err) {
          UI.toast('Failed to read PDF', 'error');
        }
        return;
      }

      try {
        const b64 = await Utils.compressImage(file);
        e.target.dataset.b64 = b64;
        const previewBlock = document.getElementById('chat-img-preview');
        const previewImg = document.getElementById('chat-preview-img');
        if (previewImg) previewImg.src = `data:image/jpeg;base64,\${b64}`;
        if (previewBlock) previewBlock.style.display = 'block';
      } catch(err) {
        console.error(err);
        UI.toast('Image processing error', 'error');
      }
    }
  });

  document.addEventListener('paste', async (e) => {
    const items = (e.clipboardData || e.originalEvent?.clipboardData)?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        try {
          const b64 = await Utils.compressImage(file);
          const attachInp = document.getElementById('chat-attach');
          if (attachInp) attachInp.dataset.b64 = b64;
          const previewBlock = document.getElementById('chat-img-preview');
          const previewImg = document.getElementById('chat-preview-img');
          if (previewImg) previewImg.src = `data:image/jpeg;base64,\${b64}`;
          if (previewBlock) previewBlock.style.display = 'block';
          UI.toast('Pasted image attached!');
        } catch(err) {
          console.error(err);
        }
      }
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.id === 'chat-img-clear') {
      const fileInput = document.getElementById('chat-attach');
      if (fileInput) {
        fileInput.value = '';
        delete fileInput.dataset.b64;
        delete fileInput.dataset.pdfText;
      }
      const previewBlock = document.getElementById('chat-img-preview');
      if (previewBlock) previewBlock.style.display = 'none';
    }
  });

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const cur = DataManager.getSettings().theme || 'dark';
    DataManager.updateSettings({ theme: cur === 'dark' ? 'light' : 'dark' });
    applyTheme();
  });

  /* Boot */
  async function boot() {
    applyTheme();
    try {
      await DataManager.initSupabase();
    } catch (err) {
      console.error("Boot DB init Error:", err);
    }
    go('splash');
  }
  boot();
})();
